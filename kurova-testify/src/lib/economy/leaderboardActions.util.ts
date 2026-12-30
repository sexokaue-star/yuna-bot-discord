import {
	type ActionRowBuilder,
	type AttachmentBuilder,
	ButtonStyle,
	type Guild,
	type MessageActionRowComponentBuilder,
} from "discord.js";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { renderBoardImage } from "@lib/canvas/boardCard.util";
import { type BoardRow } from "@lib/canvas/canvas.types";
import { button, row } from "@lib/discord/components.util";
import { MAX_ALT_TEXT } from "@lib/discord/containers.util";
import { type EconomyEmbedMessage } from "@lib/economy/balancePanel.util";
import {
	type BoardEntry,
	boardEntries,
	type BoardView,
	decorateRows,
	SERVER_TOTALS,
	standingOnBoard,
} from "@lib/economy/boards.util";
import { LEADERBOARD_ID } from "@lib/economy/economy.constants";
import { type BoardKind } from "@lib/economy/economy.types";
import { economyEmbed } from "@lib/economy/economyEmbed.util";
import { formatNumber, truncate } from "@lib/format/format.util";
import { BOARD_SCOPES, type BoardScope, MONEY_SORTS, type MoneySort } from "@testify/shared";

/** The leaderboards as one picture: the top ten, the reader's own place, and buttons to change what is ranked. */

export const BOARD_SIZE = 10;

/** Which board, and for money, ranked by what and over which servers. */
export interface BoardState {
	kind: BoardKind;
	sort: MoneySort;
	scope: BoardScope;
}

function boardTitle(state: BoardState): string {
	if (state.kind === "levels") return "Maiores níveis";
	return { total: "Membros mais ricos", wallet: "Maiores carteiras", bank: "Maiores bancos" }[state.sort];
}

export function boardSubtitle(state: BoardState, guildName: string): string {
	if (state.kind === "levels") return `${guildName} · Ranking por nível`;

	const where = state.scope === "global" ? "Todos os servidores" : guildName;
	return `${where} · Ranking por ${{ total: "carteira e banco juntos", wallet: "carteira", bank: "banco" }[state.sort]}`;
}

function emptyMessage(kind: BoardKind, scope: BoardScope = "server"): string {
	if (kind === "levels") return "Ninguém ganhou XP aqui ainda.";
	return scope === "global" ? "Ninguém tem conta em lugar nenhum ainda." : "Ninguém tem conta aqui ainda.";
}

function unrankedMessage(kind: BoardKind): string {
	return kind === "levels"
		? "Você ainda não está neste ranking. Converse aqui para ganhar XP."
		: "Você ainda não está neste ranking. Abra uma conta com /economy create.";
}

function footerText(kind: BoardKind, scope: BoardScope, total: number): string {
	if (kind === "levels") return `${formatNumber(total)} ${total === 1 ? "membro" : "membros"} no ranking`;
	if (scope === "global")
		return `${formatNumber(total)} ${total === 1 ? "pessoa" : "pessoas"} no ranking de todos os servidores`;
	return `${formatNumber(total)} ${total === 1 ? "conta" : "contas"} no ranking`;
}

function describe(kind: BoardKind, entry: BoardEntry, sort: MoneySort): Pick<BoardRow, "primary" | "secondary"> {
	if (kind === "levels") {
		return { primary: `Nível ${formatNumber(entry.primary)}`, secondary: `${formatNumber(entry.secondary)} XP` };
	}

	return {
		primary: formatNumber(entry.primary),
		secondary: `${formatNumber(entry.secondary)} ${sort === "bank" ? "na carteira" : "no banco"}`,
	};
}

const SCOPE_BUTTONS: Record<BoardScope, { label: string; emoji: string }> = {
	server: { label: "Este servidor", emoji: "🏠" },
	global: { label: "Todos os servidores", emoji: "🌍" },
};

const SORT_BUTTONS: Record<MoneySort, { label: string; emoji: string }> = {
	total: { label: "Total", emoji: theme.emoji.coin },
	wallet: { label: "Carteira", emoji: theme.emoji.wallet },
	bank: { label: "Banco", emoji: theme.emoji.bank },
};

/** The money board's switches, each carrying the whole state it leads to; the levels board has none. */
export function boardControls(state: BoardState, userId: string): ActionRowBuilder<MessageActionRowComponentBuilder>[] {
	if (state.kind === "levels") return [];

	// One action per row, since the current scope and sort both lead here and Discord refuses a repeated id.
	const choice = (
		action: "scope" | "sort",
		sort: MoneySort,
		scope: BoardScope,
		current: boolean,
		look: { label: string; emoji: string },
	) =>
		button({
			id: customId(LEADERBOARD_ID, action, sort, scope, userId),
			label: look.label,
			emoji: look.emoji,
			// The board already showing is marked by being the one that cannot be pressed.
			style: current ? ButtonStyle.Primary : ButtonStyle.Secondary,
			disabled: current,
		});

	return [
		row(
			...BOARD_SCOPES.map((scope) => choice("scope", state.sort, scope, scope === state.scope, SCOPE_BUTTONS[scope])),
		),
		row(...MONEY_SORTS.map((sort) => choice("sort", sort, state.scope, sort === state.sort, SORT_BUTTONS[sort]))),
	];
}

type BoardMessage = EconomyEmbedMessage & { files: AttachmentBuilder[]; attachments: [] };

/** The picture's alt text, which is also everything a screen reader gets. */
export function boardDescription(
	state: BoardState,
	guildName: string,
	rows: readonly BoardRow[],
	rank: number | null,
	total: number,
): string {
	const where = rank === null ? "Você ainda não está nele." : `Você está em ${rank}º de ${formatNumber(total)}.`;
	const people = rows.map((row) => `${row.rank}º: ${row.displayName}, ${row.primary}, ${row.secondary}.`);
	return truncate(
		[`${boardTitle(state)}, ${boardSubtitle(state, guildName)}. ${where}`, ...people].join(" "),
		MAX_ALT_TEXT,
	);
}

/** One board; the bot-wide board adds up the servers in `guildIds`, which come from the client and never a request. */
export async function boardMessage(
	guild: Guild,
	state: BoardState,
	viewerId: string,
	guildIds: readonly string[],
): Promise<BoardMessage> {
	const view: BoardView = state.kind === "economy" ? { sort: state.sort, scope: state.scope, guildIds } : SERVER_TOTALS;
	const scope = view.scope;
	const [{ entries, total }, standing] = await Promise.all([
		boardEntries(guild.id, state.kind, { limit: BOARD_SIZE, skip: 0 }, view),
		standingOnBoard(guild.id, state.kind, viewerId, view),
	]);

	const decorated = await decorateRows(guild, entries, 1, scope);
	const rows: BoardRow[] = decorated.map((person, index) => ({
		rank: person.rank,
		displayName: person.displayName,
		avatarUrl: person.avatarUrl ?? "",
		...describe(state.kind, entries[index]!, state.sort),
		you: person.userId === viewerId,
	}));

	const onBoard = rows.some((entry) => entry.you === true);
	let viewer: BoardRow | null = null;
	if (standing !== null && !onBoard) {
		const [person] = await decorateRows(guild, [standing.entry], standing.rank, scope);
		if (person !== undefined) {
			viewer = {
				rank: standing.rank,
				displayName: person.displayName,
				avatarUrl: person.avatarUrl ?? "",
				...describe(state.kind, standing.entry, state.sort),
				you: true,
			};
		}
	}

	const image = await renderBoardImage({
		theme: state.kind === "levels" ? "levels" : "money",
		title: boardTitle(state),
		subtitle: boardSubtitle(state, guild.name),
		rows,
		viewer,
		// An empty board already says nobody is on it, so it does not say it twice.
		unranked: standing === null && rows.length > 0 ? unrankedMessage(state.kind) : null,
		empty: emptyMessage(state.kind, scope),
		footer: footerText(state.kind, scope, total),
	});
	const description = boardDescription(state, guild.name, rows, standing?.rank ?? null, total);
	image.setDescription(description);

	// The picture sits in a gold embed, Zany-style, with its switches in plain rows under it.
	return {
		embeds: [
			economyEmbed({
				title: `🏆 ${boardTitle(state)}`,
				description: boardSubtitle(state, guild.name),
				subtext: [
					standing === null ? "Você ainda não está neste ranking." : `Você está em **${standing.rank}º**.`,
					footerText(state.kind, scope, total),
				],
				image: "attachment://leaderboard.png",
				footer: "Kurova • Top",
			}),
		],
		components: boardControls(state, viewerId),
		files: [image],
		attachments: [],
	};
}
