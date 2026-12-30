import { DiscordAPIError, type Guild, PermissionFlagsBits } from "discord.js";
import { MINUTE_MS } from "@config/constants";
import { type TestifyClient } from "@core/client";
import { toError, UserFacingError } from "@core/errors";
import {
	appealGuildIds,
	countOpenAppeals,
	createAppeal,
	decideAppeal,
	deleteAppeal,
	getAppealSettings,
	latestAppeal,
	reopenAppeal,
	saveAppealSettings,
	setAppealMessage,
	type StoredAppeal,
	userAppeals,
} from "@database/repositories/appealRepository";
import { takesAppeals } from "@lib/appeals/appealLink.util";
import { appealDecisionText, appealPost } from "@lib/appeals/appealPanel.util";
import { canPostIn } from "@lib/discord/channels.util";
import { containerPayload } from "@lib/discord/containers.util";
import { channelUrl } from "@lib/format/format.util";
import { TimedCache } from "@lib/infra/timedCache.util";
import { banOn } from "@lib/moderation/bans.util";
import { moderatorOf, unbanUser } from "@lib/moderation/sanctions.util";
import {
	appealAgainAt,
	type AppealableServer,
	type AppealDecision,
	type AppealRow,
	type AppealSettings,
	type AppealSettingsPatch,
	cooldownOf,
	type OwnAppeal,
	type OwnAppeals,
} from "@testify/shared";

/** Banned members appealing on the dashboard, and staff deciding from Discord or the dashboard. */

/** The post quotes what a banned person wrote, and that can mention anybody, so nothing it sends may ping. */
const SILENT = { allowedMentions: { parse: [] } };

export async function readAppealSettings(client: TestifyClient, guild: Guild): Promise<AppealSettings> {
	const [stored, open] = await Promise.all([getAppealSettings(guild.id), countOpenAppeals(guild.id)]);
	const channelId = stored?.channelId ?? null;

	return {
		enabled: stored?.enabled ?? false,
		channelId,
		canSend: channelId !== null && canPostIn(guild, channelId),
		cooldownDays: cooldownOf(stored?.cooldownDays),
		dashboard: takesAppeals(client),
		open,
	};
}

/** Appeals cannot be on with nowhere to show them, or with no dashboard to write them on. */
export async function applyAppealSettings(
	client: TestifyClient,
	guild: Guild,
	patch: AppealSettingsPatch,
	updatedBy: string | null,
): Promise<AppealSettings> {
	const current = await readAppealSettings(client, guild);
	const channelId = patch.channelId === undefined ? current.channelId : patch.channelId;
	const enabled = patch.enabled ?? current.enabled;

	if (patch.enabled === true && !current.dashboard) {
		throw new UserFacingError("As apelações são escritas no painel web, e este bot não tem um.");
	}
	if (patch.enabled === true && channelId === null) {
		throw new UserFacingError("Escolha um canal para as apelações antes de ativá-las.");
	}
	if (patch.channelId !== undefined && patch.channelId !== null && !canPostIn(guild, patch.channelId)) {
		throw new UserFacingError("Não consigo postar nesse canal. Escolha um onde eu possa enviar mensagens.");
	}

	await saveAppealSettings(
		guild.id,
		{
			enabled: channelId === null ? false : enabled,
			channelId,
			...(patch.cooldownDays === undefined ? {} : { cooldownDays: patch.cooldownDays }),
		},
		updatedBy,
	);
	return readAppealSettings(client, guild);
}

function ownAppeal(appeal: StoredAppeal): OwnAppeal {
	return {
		id: appeal.id,
		guildId: appeal.guildId,
		status: appeal.status,
		text: appeal.text,
		reason: appeal.reason,
		createdAt: appeal.createdAt.toISOString(),
		decidedAt: appeal.decidedAt?.toISOString() ?? null,
	};
}

function canLiftBans(guild: Guild): boolean {
	return guild.members.me?.permissions.has(PermissionFlagsBits.BanMembers) === true;
}

/** A ban the bot may not read is treated the same as none. */
async function isBanned(guild: Guild, userId: string): Promise<boolean> {
	return canLiftBans(guild) && (await banOn(guild, userId)) !== null;
}

/** The listing's answers, kept a minute so reloading it is not a request to Discord for every server each time. */
const listedBans = new TimedCache<boolean>(MINUTE_MS, 10_000);

export function clearListedBans(): void {
	listedBans.clear();
}

/** The appeal still waiting here, and when a refused one allows the next. */
async function appealBlock(
	guild: Guild,
	userId: string,
	cooldownDays: number,
): Promise<{ open: StoredAppeal | null; againAt: Date | null }> {
	const latest = await latestAppeal(guild.id, userId);
	const open = latest?.status === "open" ? latest : null;
	const refusedAt = latest?.status === "refused" ? latest.decidedAt : null;

	return { open, againAt: appealAgainAt(refusedAt, cooldownOf(cooldownDays)) };
}

/** Every server that has banned the reader and takes appeals, and every appeal they have sent. */
export async function readOwnAppeals(client: TestifyClient, userId: string): Promise<OwnAppeals> {
	const guildIds = await appealGuildIds();
	const guilds = guildIds.flatMap((id) => {
		const guild = client.guilds.cache.get(id);
		return guild === undefined ? [] : [guild];
	});

	const servers = await Promise.all(
		guilds.map(async (guild): Promise<AppealableServer | null> => {
			const banned = listedBans.get(`${guild.id}:${userId}`, () => isBanned(guild, userId));
			// One server Discord will not answer for leaves the rest of the list standing.
			if (!(await banned.catch(() => false))) return null;

			const settings = await getAppealSettings(guild.id);
			const { open, againAt } = await appealBlock(guild, userId, settings?.cooldownDays ?? 0);
			return {
				guildId: guild.id,
				name: guild.name,
				iconUrl: guild.iconURL({ size: 64 }),
				open: open === null ? null : ownAppeal(open),
				againAt: againAt?.toISOString() ?? null,
			};
		}),
	);

	const sent = await userAppeals(userId);
	return {
		servers: servers.filter((server) => server !== null),
		appeals: sent.map((appeal) => ({
			...ownAppeal(appeal),
			guildName: client.guilds.cache.get(appeal.guildId)?.name ?? null,
		})),
	};
}

export async function submitAppeal(
	client: TestifyClient,
	guildId: string,
	user: { id: string; username: string },
	text: string,
): Promise<OwnAppeal> {
	const guild = client.guilds.cache.get(guildId);
	const settings = guild === undefined ? null : await getAppealSettings(guild.id);
	if (guild === undefined || settings?.enabled !== true || settings.channelId === null || !takesAppeals(client)) {
		throw new UserFacingError("Esse servidor não aceita apelações.");
	}
	if (!(await isBanned(guild, user.id))) throw new UserFacingError("Você não está banido desse servidor.");

	const { open, againAt } = await appealBlock(guild, user.id, settings.cooldownDays);
	if (open !== null) throw new UserFacingError("Sua apelação para esse servidor ainda aguarda uma decisão.");
	if (againAt !== null) {
		throw new UserFacingError(
			"Sua última apelação foi recusada. Você poderá apelar de novo quando o prazo de espera do servidor acabar.",
		);
	}

	const channel = await guild.channels.fetch(settings.channelId).catch(() => null);
	if (channel?.isSendable() !== true) {
		throw new UserFacingError("Esse servidor não pode receber apelações agora. Tente mais tarde.");
	}

	const appeal = await createAppeal({ guildId: guild.id, userId: user.id, username: user.username, text });
	if (appeal === null) throw new UserFacingError("Sua apelação para esse servidor ainda aguarda uma decisão.");

	try {
		const sent = await channel.send({ ...appealPost(appeal), ...SILENT });
		await setAppealMessage(guild.id, appeal.id, { channelId: channel.id, messageId: sent.id });
		return ownAppeal(appeal);
	} catch (error) {
		// An appeal staff cannot see would wait for ever, so the record goes with the post that failed.
		await deleteAppeal(guild.id, appeal.id);
		throw error;
	}
}

async function refreshAppealPost(guild: Guild, appeal: StoredAppeal): Promise<void> {
	if (appeal.channelId === null || appeal.messageId === null) return;

	const channel = await guild.channels.fetch(appeal.channelId).catch(() => null);
	if (channel?.isTextBased() !== true) return;

	const message = await channel.messages.fetch(appeal.messageId).catch(() => null);
	await message?.edit({ ...appealPost(appeal), ...SILENT });
}

/**
 * The decision is claimed before the unban, so two staff pressing at once cannot both act; an unban Discord refuses
 * hands the appeal back, and a ban lifted some other way meanwhile still counts as accepted.
 */
export async function decideOnAppeal(
	client: TestifyClient,
	guild: Guild,
	appealId: string,
	decision: AppealDecision,
	by: { id: string; username: string },
): Promise<StoredAppeal> {
	if (decision.status === "accepted" && !canLiftBans(guild)) {
		throw new UserFacingError("Preciso da permissão Banir membros para remover o banimento.");
	}

	const decided = await decideAppeal(guild.id, appealId, {
		...decision,
		by: by.id,
		byName: by.username,
		at: new Date(),
	});
	if (decided === null) throw new UserFacingError("Essa apelação já foi decidida.");

	if (decided.status === "accepted") {
		try {
			if (await isBanned(guild, decided.userId)) {
				await unbanUser(guild, decided.userId, moderatorOf(by), decision.reason || "Apelação aceita");
			}
		} catch (error) {
			await reopenAppeal(guild.id, appealId);
			throw new UserFacingError(
				error instanceof UserFacingError
					? error.message
					: error instanceof DiscordAPIError
						? "O Discord recusou o desbanimento. Confira se eu tenho a permissão Banir membros."
						: "O Discord não está respondendo, então a apelação continua aguardando. Tente de novo em instantes.",
			);
		}
	}

	// The decision and the unban have happened, so a post that cannot be edited is noted rather than failing them.
	await refreshAppealPost(guild, decided).catch((error: unknown) => {
		client.logger.warn(
			{ err: toError(error), guildId: guild.id },
			"[APPEALS] Não deu para atualizar a publicação do recurso com a decisão. Confira se a Kurova ainda pode editar mensagens lá.",
		);
	});
	await client.users
		.fetch(decided.userId)
		.then((user) => user.send(containerPayload({ content: appealDecisionText(decided, guild.name), ...SILENT })))
		.catch(() => {
			client.logger.debug({ guildId: guild.id }, "[APPEALS] Não deu para avisar a pessoa sobre a decisão.");
		});

	return decided;
}

function appealPostUrl(appeal: Pick<StoredAppeal, "guildId" | "channelId" | "messageId">): string | null {
	return appeal.channelId === null || appeal.messageId === null
		? null
		: channelUrl(appeal.guildId, appeal.channelId, appeal.messageId);
}

export function toAppealRow(appeal: StoredAppeal): AppealRow {
	return {
		id: appeal.id,
		userId: appeal.userId,
		username: appeal.username,
		text: appeal.text,
		status: appeal.status,
		reason: appeal.reason,
		decidedByName: appeal.decidedByName,
		decidedAt: appeal.decidedAt?.toISOString() ?? null,
		createdAt: appeal.createdAt.toISOString(),
		messageUrl: appealPostUrl(appeal),
	};
}
