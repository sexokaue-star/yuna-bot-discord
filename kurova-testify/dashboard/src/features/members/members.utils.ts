import { type BoardPage, type BotFeature, MEMBER_BOARDS, type MemberBoard } from "@testify/shared";
import { type TFunction } from "i18next";
import { type TranslationKey } from "@/i18n";
import { oneOf } from "@/lib/oneOf";

export function boardsOn(featuresOff: ReadonlySet<BotFeature>): MemberBoard[] {
	return MEMBER_BOARDS.filter(() => !featuresOff.has("levelling"));
}

export function boardFrom(value: string | null, boards: readonly MemberBoard[] = MEMBER_BOARDS): MemberBoard {
	return oneOf(boards, value, boards[0] ?? "levels");
}

export const BOARD_NAMES: Record<MemberBoard, TranslationKey> = {
	levels: "members.boardLevels",
};

interface Columns {
	heading: TranslationKey;
	primary: TranslationKey;
	secondary: TranslationKey;
}

const LEVEL_COLUMNS: Columns = { heading: "members.boardLevels", primary: "members.level", secondary: "members.xp" };

export function columnsFor(_page: Pick<BoardPage, "board">): Columns {
	return LEVEL_COLUMNS;
}

export function opensMember(_page: Pick<BoardPage, "board">, row: { inGuild: boolean }): boolean {
	return row.inGuild;
}

export function jumpTarget(page: BoardPage): number | null {
	return page.you === null || page.you.page === page.page ? null : page.you.page;
}

export function emptyMessage(_board: MemberBoard, t: TFunction): string {
	return t("members.noXp");
}

export function summarise(page: BoardPage, t: TFunction): string {
	if (page.total === 0) return emptyMessage(page.board, t);

	return t("members.rankedMembers", { count: page.total });
}
