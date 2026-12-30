import { z } from "zod";

export const MEMBER_BOARDS = ["levels"] as const;

export type MemberBoard = (typeof MEMBER_BOARDS)[number];

export const BOARD_PAGE_SIZE = 25;

export interface BoardRow {
	userId: string;
	rank: number;
	displayName: string;
	avatarUrl: string | null;
	/** The number the board is sorted by, and the one beside it. */
	primary: number;
	secondary: number;
	/** False once somebody leaves, or on the bot-wide board for somebody who was never here. */
	inGuild: boolean;
}

export interface BoardPage {
	board: MemberBoard;
	page: number;
	pages: number;
	total: number;
	rows: BoardRow[];
	you: { rank: number; page: number } | null;
}

export const boardQuery = z.object({
	board: z.enum(MEMBER_BOARDS).default("levels"),
	page: z.coerce.number().int().min(1).default(1),
});

/** Total pages, never below one, so an empty board still has a page to render. */
export function boardPages(total: number): number {
	return Math.max(1, Math.ceil(total / BOARD_PAGE_SIZE));
}

/** Which page somebody at this rank is on, one-based to match the query. */
export function pageOfRank(rank: number): number {
	return Math.max(1, Math.ceil(rank / BOARD_PAGE_SIZE));
}
