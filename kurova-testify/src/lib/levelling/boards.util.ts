import { type Guild } from "discord.js";
import { countRanked, getLevelLeaderboard, getLevelStanding, getRank } from "@database/repositories/levelRepository";
import { BOARD_PAGE_SIZE, type BoardPage, boardPages, type BoardRow, pageOfRank } from "@testify/shared";

/** The levels leaderboard as numbers: a slice of it, somebody's own place on it, and the names and faces beside each row. */

export interface BoardEntry {
	userId: string;
	primary: number;
	secondary: number;
}

/** One slice of the board as plain numbers, shared by the canvas leaderboard and the dashboard table. */
export async function boardEntries(
	guildId: string,
	window: { limit: number; skip: number },
): Promise<{ entries: BoardEntry[]; total: number }> {
	const [rows, total] = await Promise.all([
		getLevelLeaderboard(guildId, window.limit, window.skip),
		countRanked(guildId),
	]);

	return { total, entries: rows.map((row) => ({ userId: row.userId, primary: row.level, secondary: row.xp })) };
}

/** Somebody's own row on the board, with the rank that goes beside it; null when they are not on it. */
export async function standingOnBoard(
	guildId: string,
	userId: string,
): Promise<{ rank: number; entry: BoardEntry } | null> {
	const standing = await getLevelStanding(guildId, userId);
	return standing === null
		? null
		: { rank: standing.rank, entry: { userId, primary: standing.level, secondary: standing.xp } };
}

/** Names and avatars come from one bulk member fetch, and somebody who left keeps the place their XP earned. */
export async function decorateRows(guild: Guild, entries: BoardEntry[], firstRank: number): Promise<BoardRow[]> {
	const missing = entries.map((entry) => entry.userId).filter((id) => !guild.members.cache.has(id));
	if (missing.length > 0) await guild.members.fetch({ user: missing }).catch(() => null);

	return entries.map((entry, index) => {
		const member = guild.members.cache.get(entry.userId) ?? null;

		return {
			userId: entry.userId,
			rank: firstRank + index,
			displayName: member?.displayName ?? "Saiu do servidor",
			avatarUrl: member?.displayAvatarURL({ extension: "png", size: 64 }) ?? null,
			primary: entry.primary,
			secondary: entry.secondary,
			inGuild: member !== null,
		};
	});
}

export async function readBoard(guild: Guild, page: number, viewerId: string): Promise<BoardPage> {
	const skip = (page - 1) * BOARD_PAGE_SIZE;
	const [{ entries, total }, rank] = await Promise.all([
		boardEntries(guild.id, { limit: BOARD_PAGE_SIZE, skip }),
		getRank(guild.id, viewerId),
	]);

	return {
		board: "levels",
		page,
		pages: boardPages(total),
		total,
		rows: await decorateRows(guild, entries, skip + 1),
		you: rank === null ? null : { rank, page: pageOfRank(rank) },
	};
}
