import { type Guild, type GuildMember, type MessageCreateOptions, PermissionFlagsBits } from "discord.js";
import { MINUTE_MS } from "@config/constants";
import { type TestifyClient } from "@core/client";
import { toError, UserFacingError } from "@core/errors";
import { getRaidSettings, type RaidSettingsOnDisk, saveRaidSettings } from "@database/repositories/raidRepository";
import { recordAction } from "@lib/bot/shardlens.util";
import { canPostIn } from "@lib/discord/channels.util";
import { containerPayload } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { personText } from "@lib/discord/people.util";
import { discordTime, escapeMarkdown, formatDurationLong, profileLink } from "@lib/format/format.util";
import { holdUntil, joinWatch, type JoinWatch, type Spike, type WatchedJoin } from "@lib/raid/raid.util";
import { pingProblem } from "@lib/roles/roleReach.util";
import {
	accountAgeMinutes,
	DEFAULT_RAID,
	type RaidOverview,
	type RaidPatch,
	raidHasWork,
	type RaidSettings,
} from "@testify/shared";

/** A server's raid protection: its settings, the hold on a young account, and what staff are told. */

/** A record written before minutes keeps its age in days, which is read here and nowhere else. */
export function ageOnDisk(stored: RaidSettingsOnDisk | null): number {
	if (stored?.minAccountAgeMinutes !== undefined) return stored.minAccountAgeMinutes;
	if (stored?.minAccountAgeDays !== undefined) return stored.minAccountAgeDays * 1_440;
	return DEFAULT_RAID.minAccountAgeMinutes;
}

function normaliseRaid(stored: RaidSettingsOnDisk | null): RaidSettings {
	return {
		enabled: stored?.enabled ?? DEFAULT_RAID.enabled,
		alertChannelId: stored?.alertChannelId ?? null,
		pingRoleId: stored?.pingRoleId ?? null,
		minAccountAgeMinutes: ageOnDisk(stored),
		spikeJoins: stored?.spikeJoins ?? DEFAULT_RAID.spikeJoins,
		spikeMinutes: stored?.spikeMinutes ?? DEFAULT_RAID.spikeMinutes,
	};
}

export function overviewOf(guild: Guild, settings: RaidSettings): RaidOverview {
	const me = guild.members.me;
	const role = settings.pingRoleId === null ? null : guild.roles.cache.get(settings.pingRoleId);

	return {
		...settings,
		canSend: settings.alertChannelId !== null && canPostIn(guild, settings.alertChannelId),
		canHold: me?.permissions.has(PermissionFlagsBits.ModerateMembers) === true,
		canPing:
			settings.pingRoleId === null ||
			role?.mentionable === true ||
			me?.permissions.has(PermissionFlagsBits.MentionEveryone) === true,
	};
}

export async function readRaidOverview(guild: Guild): Promise<RaidOverview> {
	return overviewOf(guild, normaliseRaid(await getRaidSettings(guild.id)));
}

/** A channel and a role are checked as they are chosen; taking away the last thing to do turns it off. */
export async function applyRaidSettings(
	guild: Guild,
	patch: RaidPatch,
	updatedBy: string | null,
	mentionsEveryRole: boolean,
): Promise<RaidOverview> {
	const current = normaliseRaid(await getRaidSettings(guild.id));
	const next: RaidSettings = {
		enabled: patch.enabled ?? current.enabled,
		alertChannelId: patch.alertChannelId === undefined ? current.alertChannelId : patch.alertChannelId,
		pingRoleId: patch.pingRoleId === undefined ? current.pingRoleId : patch.pingRoleId,
		minAccountAgeMinutes: patch.minAccountAgeMinutes ?? current.minAccountAgeMinutes,
		spikeJoins: patch.spikeJoins ?? current.spikeJoins,
		spikeMinutes: patch.spikeMinutes ?? current.spikeMinutes,
	};

	if (patch.alertChannelId !== undefined && patch.alertChannelId !== null && !canPostIn(guild, patch.alertChannelId)) {
		throw new UserFacingError("Não consigo postar nesse canal. Escolha um onde eu possa enviar mensagens.");
	}
	if (patch.pingRoleId !== undefined && patch.pingRoleId !== null) {
		if (patch.pingRoleId === guild.id) throw new UserFacingError("Escolha um cargo da equipe em vez do @everyone.");
		const role = guild.roles.cache.get(patch.pingRoleId);
		if (role === undefined) throw new UserFacingError("Esse cargo não está neste servidor.");
		const problem = patch.pingRoleId === current.pingRoleId ? null : pingProblem(role, mentionsEveryRole);
		if (problem !== null) throw new UserFacingError(problem);
	}
	if (patch.enabled === true && !raidHasWork(next)) {
		throw new UserFacingError(
			"Defina uma idade mínima de conta ou um canal de alertas antes de ativar a proteção contra raid.",
		);
	}

	await saveRaidSettings(guild.id, { ...next, enabled: next.enabled && raidHasWork(next) }, updatedBy);
	return readRaidOverview(guild);
}

type HoldOutcome =
	{ held: true; until: number } | { held: false; reason: "permission" | "outranked" | "refused" } | null;

/** A length of whole minutes, in words: "12 hours", "1 day, 6 hours", "30 minutes". */
export function ageWords(minutes: number): string {
	return minutes < 1 ? "menos de um minuto" : formatDurationLong(minutes * MINUTE_MS);
}

/** The note a held member is sent, since a timeout on its own does not say why. */
function heldNotice(guildName: string, minAccountAgeMinutes: number, until: number): string {
	return [
		`**${escapeMarkdown(guildName)}** segura contas mais novas que ${ageWords(minAccountAgeMinutes)}, então você pode ler lá, mas não falar até ${discordTime(until)} (${discordTime(until, "R")}).`,
		"Ele sai sozinho e nada mais é preciso. Um moderador pode remover antes.",
	].join("\n");
}

/** Times out an account younger than the server's minimum until it is old enough; null when nothing applies. */
export async function holdNewAccount(
	member: GuildMember,
	settings: Pick<RaidSettings, "minAccountAgeMinutes">,
	now: number = Date.now(),
): Promise<HoldOutcome> {
	if (member.user.bot) return null;

	const until = holdUntil(member.user.createdTimestamp, settings.minAccountAgeMinutes, now);
	// A timeout outlasts leaving, and a longer one must stay.
	if (until === null || (member.communicationDisabledUntilTimestamp ?? 0) >= until) return null;

	if (member.guild.members.me?.permissions.has(PermissionFlagsBits.ModerateMembers) !== true) {
		return { held: false, reason: "permission" };
	}
	if (!member.moderatable) return { held: false, reason: "outranked" };

	const age = accountAgeMinutes(member.user.createdTimestamp, now);
	const reason = `Proteção contra raid: a conta tem ${ageWords(age)} e este servidor pede ${ageWords(settings.minAccountAgeMinutes)}.`;
	const held = await member.timeout(until - now, reason).then(
		() => true,
		() => false,
	);
	if (!held) return { held: false, reason: "refused" };

	await member
		.send(containerPayload({ content: heldNotice(member.guild.name, settings.minAccountAgeMinutes, until) }))
		.catch(() => undefined);
	return { held: true, until };
}

const WHY_NOT: Record<Exclude<HoldOutcome, null | { held: true }>["reason"], string> = {
	permission: "Preciso da permissão Moderar membros para segurar alguém.",
	outranked: "O maior cargo da pessoa está no meu nível ou acima, então não consigo silenciá-la.",
	refused: "O Discord recusou o silenciamento.",
};

function joinLine(join: WatchedJoin, now: number): string {
	const mark = join.held === true ? " · **segurado**" : join.held === false ? " · novo demais, não segurado" : "";
	return `${profileLink(join.userId, join.username)} · conta de ${ageWords(accountAgeMinutes(join.createdAt, now))}${mark}`;
}

/** One young account, told to staff when no spike is already being reported. */
function holdPost(member: GuildMember, outcome: Exclude<HoldOutcome, null>, now: number): MessageCreateOptions {
	const age = ageWords(accountAgeMinutes(member.user.createdTimestamp, now));

	return {
		embeds: [
			embed({
				category: "moderation",
				title: outcome.held ? "🛡️ Conta nova segurada" : "⚠️ Uma conta nova não foi segurada",
				description: outcome.held
					? `${personText(member.user)} (\`${member.id}\`) entrou com uma conta de ${age}, então não pode falar até ${discordTime(outcome.until)} (${discordTime(outcome.until, "R")}). Remova antes com \`/unmute\`.`
					: `${personText(member.user)} (\`${member.id}\`) entrou com uma conta de ${age}. ${WHY_NOT[outcome.reason]}`,
				thumbnail: member.user.displayAvatarURL(),
			}),
		],
		allowedMentions: { parse: [] },
	};
}

/** The only post that pings anybody, and only the role a manager chose for it. */
export function spikePost(spike: Spike, settings: Pick<RaidSettings, "pingRoleId">, now: number): MessageCreateOptions {
	const lines = spike.newest.map((join) => joinLine(join, now));
	const more = spike.joins - spike.newest.length;
	if (more > 0) lines.push(`…e mais ${String(more)}.`);

	const minutes = spike.minutes === 1 ? "minute" : `${String(spike.minutes)} minutos`;
	const held =
		spike.held === 0
			? ""
			: `\n${String(spike.held)} ${spike.held === 1 ? "foi segurado" : "foram segurados"} como contas novas.`;

	return {
		...(settings.pingRoleId === null ? {} : { content: `<@&${settings.pingRoleId}>` }),
		embeds: [
			embed({
				category: "moderation",
				title: "🚨 As entradas dispararam",
				description: `**${String(spike.joins)}** membros entraram nos últimos ${minutes}.${held}\n\n${lines.join("\n")}`,
				fields: [
					{
						name: "Se isto for um raid",
						value:
							"Pause os convites ou aumente o nível de verificação em **Configurações do servidor → Configuração de segurança**, ou defina uma idade mínima de conta no painel, em **Proteção contra raid** (`/painel`). Ninguém foi expulso ou banido.",
					},
				],
			}),
		],
		allowedMentions: settings.pingRoleId === null ? { parse: [] } : { roles: [settings.pingRoleId] },
	};
}

async function postAlert(client: TestifyClient, guild: Guild, channelId: string, message: MessageCreateOptions) {
	const channel = await guild.channels.fetch(channelId).catch(() => null);
	if (channel?.isSendable() !== true) return;

	await channel.send(containerPayload(message)).catch((error: unknown) => {
		client.logger.warn({ err: toError(error), guildId: guild.id }, "[RAID] Não deu para publicar um alerta de raid");
	});
}

/** A join under raid protection: hold a young account, then tell staff about the hold or about a spike. */
export async function guardJoin(
	client: TestifyClient,
	member: GuildMember,
	watch: JoinWatch = joinWatch,
	now: number = Date.now(),
): Promise<void> {
	if (member.user.bot) return;

	try {
		const settings = normaliseRaid(await getRaidSettings(member.guild.id));
		if (!settings.enabled) return;

		const outcome = await holdNewAccount(member, settings, now);
		if (outcome?.held === true) recordAction(client, "raid_hold", member.guild.id);
		const spike = watch.record(
			member.guild.id,
			{
				userId: member.id,
				username: member.user.username,
				createdAt: member.user.createdTimestamp,
				at: now,
				...(outcome === null ? {} : { held: outcome.held }),
			},
			settings,
		);

		if (settings.alertChannelId === null) return;
		const message =
			spike !== null
				? spikePost(spike, settings, now)
				: outcome !== null && !watch.alerting(member.guild.id, now)
					? holdPost(member, outcome, now)
					: null;

		if (message !== null) await postAlert(client, member.guild, settings.alertChannelId, message);
	} catch (error) {
		client.logger.warn({ err: toError(error), guildId: member.guild.id }, "[RAID] Não deu para verificar uma entrada");
	}
}
