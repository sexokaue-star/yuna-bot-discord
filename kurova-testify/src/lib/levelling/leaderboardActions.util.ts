import { type AttachmentBuilder, type Guild } from "discord.js";
import { renderBoardImage } from "@lib/canvas/boardCard.util";
import { type BoardRow } from "@lib/canvas/canvas.types";
import { MAX_ALT_TEXT } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { formatNumber, truncate } from "@lib/format/format.util";
import { type BoardEntry, boardEntries, decorateRows, standingOnBoard } from "@lib/levelling/boards.util";

/** The levels leaderboard as one picture: the top ten and the reader's own place under them. */

export const BOARD_SIZE = 10;

const TITLE = "Maiores níveis";

const subtitle = (guildName: string): string => `${guildName} · Ranking por nível`;

const footerText = (total: number): string => `${formatNumber(total)} ${total === 1 ? "membro" : "membros"} no ranking`;

function describe(entry: BoardEntry): Pick<BoardRow, "primary" | "secondary"> {
	return { primary: `Nível ${formatNumber(entry.primary)}`, secondary: `${formatNumber(entry.secondary)} XP` };
}

interface BoardMessage {
	embeds: ReturnType<typeof embed>[];
	components: [];
	files: AttachmentBuilder[];
	attachments: [];
}

/** The picture's alt text, which is also everything a screen reader gets. */
export function boardDescription(
	guildName: string,
	rows: readonly BoardRow[],
	rank: number | null,
	total: number,
): string {
	const where = rank === null ? "Você ainda não está nele." : `Você está em ${rank}º de ${formatNumber(total)}.`;
	const people = rows.map((row) => `${row.rank}º: ${row.displayName}, ${row.primary}, ${row.secondary}.`);
	return truncate([`${TITLE}, ${subtitle(guildName)}. ${where}`, ...people].join(" "), MAX_ALT_TEXT);
}

export async function boardMessage(guild: Guild, viewerId: string): Promise<BoardMessage> {
	const [{ entries, total }, standing] = await Promise.all([
		boardEntries(guild.id, { limit: BOARD_SIZE, skip: 0 }),
		standingOnBoard(guild.id, viewerId),
	]);

	const decorated = await decorateRows(guild, entries, 1);
	const rows: BoardRow[] = decorated.map((person, index) => ({
		rank: person.rank,
		displayName: person.displayName,
		avatarUrl: person.avatarUrl ?? "",
		...describe(entries[index]!),
		you: person.userId === viewerId,
	}));

	const onBoard = rows.some((entry) => entry.you === true);
	let viewer: BoardRow | null = null;
	if (standing !== null && !onBoard) {
		const [person] = await decorateRows(guild, [standing.entry], standing.rank);
		if (person !== undefined) {
			viewer = {
				rank: standing.rank,
				displayName: person.displayName,
				avatarUrl: person.avatarUrl ?? "",
				...describe(standing.entry),
				you: true,
			};
		}
	}

	const image = await renderBoardImage({
		theme: "levels",
		title: TITLE,
		subtitle: subtitle(guild.name),
		rows,
		viewer,
		// An empty board already says nobody is on it, so it does not say it twice.
		unranked:
			standing === null && rows.length > 0 ? "Você ainda não está neste ranking. Converse aqui para ganhar XP." : null,
		empty: "Ninguém ganhou XP aqui ainda.",
		footer: footerText(total),
	});
	image.setDescription(boardDescription(guild.name, rows, standing?.rank ?? null, total));

	return {
		embeds: [
			embed({
				category: "levelling",
				title: `🏆 ${TITLE}`,
				description: [
					subtitle(guild.name),
					`-# ${standing === null ? "Você ainda não está neste ranking." : `Você está em **${standing.rank}º**.`}`,
					`-# ${footerText(total)}`,
				].join("\n"),
				image: "attachment://leaderboard.png",
				footer: "Kurova • Top",
			}),
		],
		components: [],
		files: [image],
		attachments: [],
	};
}
