import { type EmbedBuilder } from "discord.js";
import { AFK } from "@config/constants";
import { UserFacingError } from "@core/errors";
import { setAfk, type StoredAfk } from "@database/repositories/afkRepository";
import { embed } from "@lib/discord/embeds.util";
import { discordTime, escapeMarkdown, formatDurationLong } from "@lib/format/format.util";
import { sanitiseLine } from "@testify/shared";

/** Away notes: set with `/afk`, shown to whoever mentions their member, and cleared when that member next speaks. */

interface AwayMember {
	name: string;
	note: string;
	since: Date;
}

export async function goAway(guildId: string, userId: string, note: string | null): Promise<StoredAfk> {
	const cleaned = sanitiseLine(note ?? "");
	if (cleaned.length > AFK.maxNote) {
		throw new UserFacingError(`Mantenha seu recado com no máximo ${String(AFK.maxNote)} caracteres.`);
	}
	return setAfk(guildId, userId, cleaned);
}

export function awayConfirm(record: StoredAfk): EmbedBuilder {
	return embed({
		category: "community",
		title: "💤 Você está ausente",
		description: [
			record.note === ""
				? "Quem mencionar você aqui vai saber que você está ausente."
				: `Quem mencionar você aqui vai saber: ${record.note}`,
			"Ele sai na próxima vez que você enviar uma mensagem neste servidor.",
		].join("\n"),
	});
}

/** Each member once per line, with their note and when they went, in the order they were mentioned. */
export function awayNotice(members: readonly AwayMember[]): EmbedBuilder {
	return embed({
		category: "community",
		description: members
			.map((member) => {
				const note = member.note === "" ? "" : `: ${member.note}`;
				return `💤 **${escapeMarkdown(member.name)}** está ausente${note} · ${discordTime(member.since, "R")}`;
			})
			.join("\n"),
	});
}

export function welcomeBack(record: StoredAfk, now: number = Date.now()): EmbedBuilder {
	return embed({
		category: "community",
		description: `👋 Bem-vindo de volta. Seu recado de ausência foi removido — você ficou ausente por ${formatDurationLong(now - record.updatedAt.getTime())}.`,
	});
}

/** When each channel was last told that a member is away, so a busy conversation is not told on every message. */
const lastTold = new Map<string, number>();

export function shouldTell(guildId: string, channelId: string, userId: string, now: number = Date.now()): boolean {
	const key = `${guildId}:${channelId}:${userId}`;
	const last = lastTold.get(key);
	if (last !== undefined && now - last < AFK.noticeEveryMs) return false;

	if (lastTold.size > 1_000) {
		for (const [entry, at] of lastTold) if (now - at >= AFK.noticeEveryMs) lastTold.delete(entry);
	}
	lastTold.set(key, now);
	return true;
}
