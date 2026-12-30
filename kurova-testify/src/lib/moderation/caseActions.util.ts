import { type EmbedBuilder, type Guild, PermissionFlagsBits } from "discord.js";
import { theme } from "@config/theme";
import { type TestifyClient } from "@core/client";
import { toError, UserFacingError } from "@core/errors";
import { type WarnRecord } from "@database/models/moderation.schema";
import {
	createCase,
	findCase,
	getCaseSettings,
	listCases,
	nextCaseNumber,
	saveCaseSettings,
	type StoredCase,
} from "@database/repositories/caseRepository";
import { getWarnings, listGuildWarnings } from "@database/repositories/moderationRepository";
import { canPostIn, canPostNow } from "@lib/discord/channels.util";
import { containerPayload } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { discordTime, escapeMarkdown, formatDurationLong, profileLink, truncate } from "@lib/format/format.util";
import {
	CASE_LIMITS,
	type CaseAction,
	type CasePage,
	type CaseSettings,
	idFromQuery,
	type ModCase,
} from "@testify/shared";

/** Numbered moderation cases: recorded wherever an action is taken, and read back with the warnings from before them. */

export const CASE_ACTION_LABELS: Record<CaseAction, string> = {
	warn: "Aviso",
	timeout: "Silenciamento",
	untimeout: "Silenciamento removido",
	kick: "Expulsão",
	ban: "Banimento",
	softban: "Softban",
	unban: "Desbanimento",
};

export interface CaseInput {
	action: CaseAction;
	user: { id: string; username: string };
	moderator: { id: string; name: string };
	reason: string;
	durationMs?: number | null;
}

function toModCase(stored: StoredCase): ModCase {
	return {
		number: stored.number,
		action: stored.action,
		userId: stored.userId,
		username: stored.username,
		moderatorId: stored.moderatorId,
		moderatorName: stored.moderatorName,
		reason: stored.reason,
		durationMs: stored.durationMs ?? null,
		at: new Date(stored.createdAt).toISOString(),
	};
}

export function caseEmbed(modCase: ModCase): EmbedBuilder {
	return embed({
		category: "moderation",
		title: `${theme.emoji.moderation} ${modCase.number === null ? "Aviso anterior" : `Caso ${String(modCase.number)}`} · ${CASE_ACTION_LABELS[modCase.action]}`,
		fields: [
			{
				name: "Membro",
				value: `${profileLink(modCase.userId, modCase.username)}\n\`${modCase.userId}\``,
				inline: false,
			},
			{
				name: "Moderador",
				value: profileLink(modCase.moderatorId, modCase.moderatorName),
				inline: true,
			},
			...(modCase.durationMs === null
				? []
				: [{ name: "Duração", value: formatDurationLong(modCase.durationMs), inline: true }]),
			{ name: "Quando", value: discordTime(new Date(modCase.at), "f"), inline: true },
			{ name: "Motivo", value: modCase.reason, inline: false },
		],
	});
}

export function caseListEmbed(page: CasePage, username: string | null): EmbedBuilder {
	const lines = page.items.map((modCase) =>
		[
			`**${modCase.number === null ? "—" : `#${String(modCase.number)}`}**`,
			CASE_ACTION_LABELS[modCase.action],
			...(username === null ? [profileLink(modCase.userId, modCase.username)] : []),
			truncate(modCase.reason, 60),
			discordTime(new Date(modCase.at), "R"),
		].join(" · "),
	);

	return embed({
		category: "moderation",
		title: username === null ? "Casos recentes" : `Casos de ${escapeMarkdown(username)}`,
		description: lines.length === 0 ? "Nenhum caso ainda." : lines.join("\n"),
		...(page.total > page.items.length
			? {
					footer: `Os ${String(page.items.length)} mais recentes de ${String(page.total)}. O painel lista todos.`,
				}
			: {}),
	});
}

/** False when the server has no case log, or the bot cannot post in it now. */
export async function postToCaseLog(guild: Guild, notice: EmbedBuilder): Promise<boolean> {
	const channelId = (await getCaseSettings(guild.id))?.logChannelId ?? null;
	if (channelId === null) return false;

	const channel = await guild.channels.fetch(channelId).catch(() => null);
	if (channel?.isSendable() !== true || !canPostNow(channel, [PermissionFlagsBits.EmbedLinks])) return false;

	// The reason is whatever the moderator typed, and the mentions are there to be read, not to ping.
	await channel.send(containerPayload({ embeds: [notice], allowedMentions: { parse: [] } }));
	return true;
}

/** Never throws: the action it records has already happened, so a failure here is logged rather than reported as one. */
export async function recordCase(guild: Guild, input: CaseInput): Promise<ModCase | null> {
	try {
		const number = await nextCaseNumber(guild.id);
		const modCase = toModCase(
			await createCase(guild.id, number, {
				action: input.action,
				userId: input.user.id,
				username: input.user.username,
				moderatorId: input.moderator.id,
				moderatorName: input.moderator.name,
				reason: input.reason,
				durationMs: input.durationMs ?? null,
			}),
		);
		await postToCaseLog(guild, caseEmbed(modCase)).catch((error: unknown) => {
			(guild.client as TestifyClient).logger.warn(
				{ err: toError(error), guildId: guild.id },
				"[CASES] Um caso não pôde ser publicado no canal de registros. Confira se a Kurova ainda pode enviar mensagens lá.",
			);
		});
		return modCase;
	} catch (error) {
		(guild.client as TestifyClient).logger.error(
			{ err: toError(error), guildId: guild.id },
			"[CASES] Um caso de moderação não pôde ser registrado. A ação em si foi feita.",
		);
		return null;
	}
}

/** A case number, an id or mention, or part of a name or reason. */
function caseMatches(modCase: ModCase, query: string): boolean {
	const trimmed = query.trim();
	if (trimmed === "") return true;

	const number = /^#?(\d{1,9})$/.exec(trimmed)?.[1];
	if (number !== undefined && modCase.number === Number(number)) return true;

	const id = idFromQuery(trimmed);
	if (id !== null) return modCase.userId === id || modCase.moderatorId === id;

	const lower = trimmed.toLowerCase();
	return (
		modCase.username.toLowerCase().includes(lower) ||
		modCase.moderatorName.toLowerCase().includes(lower) ||
		modCase.reason.toLowerCase().includes(lower)
	);
}

async function warningRecords(guildId: string, userId?: string): Promise<WarnRecord[]> {
	if (userId === undefined) return listGuildWarnings(guildId);

	const theirs = await getWarnings(guildId, userId);
	return theirs === null ? [] : [theirs];
}

/** Warnings stored before cases were numbered still belong in the list, so they are read as unnumbered cases. */
async function earlierWarnings(guildId: string, userId?: string): Promise<ModCase[]> {
	return (await warningRecords(guildId, userId)).flatMap((record) =>
		record.warnings
			.filter((warning) => warning.caseNumber === undefined || warning.caseNumber === null)
			.map((warning): ModCase => ({
				number: null,
				action: "warn",
				userId: record.userId,
				username: record.userTag,
				moderatorId: warning.executorId,
				moderatorName: warning.executorTag,
				reason: warning.reason,
				durationMs: null,
				at: new Date(warning.timestamp).toISOString(),
			})),
	);
}

export async function readCases(
	guildId: string,
	options: { page?: number; query?: string; action?: CaseAction; userId?: string; perPage?: number } = {},
): Promise<CasePage> {
	const [cases, earlier] = await Promise.all([
		listCases(guildId, options.userId),
		earlierWarnings(guildId, options.userId),
	]);

	const all = [...cases.map(toModCase), ...earlier]
		.filter((modCase) => options.action === undefined || modCase.action === options.action)
		.filter((modCase) => caseMatches(modCase, options.query ?? ""))
		.sort((a, b) => b.at.localeCompare(a.at) || (b.number ?? 0) - (a.number ?? 0));

	const perPage = options.perPage ?? CASE_LIMITS.perPage;
	const pages = Math.max(1, Math.ceil(all.length / perPage));
	const page = Math.min(Math.max(1, options.page ?? 1), pages);

	return { items: all.slice((page - 1) * perPage, page * perPage), total: all.length, page, perPage };
}

export async function readCase(guildId: string, number: number): Promise<ModCase> {
	const stored = await findCase(guildId, number);
	if (stored === null) throw new UserFacingError(`Não há caso ${String(number)} neste servidor.`);
	return toModCase(stored);
}

export async function readCaseSettings(guild: Guild): Promise<CaseSettings> {
	const logChannelId = (await getCaseSettings(guild.id))?.logChannelId ?? null;
	return { logChannelId, canSend: logChannelId !== null && canPostIn(guild, logChannelId) };
}

export async function applyCaseSettings(
	guild: Guild,
	logChannelId: string | null,
	updatedBy: string | null,
): Promise<CaseSettings> {
	if (logChannelId !== null && !canPostIn(guild, logChannelId)) {
		throw new UserFacingError("Não consigo postar nesse canal. Escolha um onde eu possa enviar mensagens.");
	}
	await saveCaseSettings(guild.id, logChannelId, updatedBy);
	return readCaseSettings(guild);
}
