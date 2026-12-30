import { type InsightWindow, type MemberMove, type VerificationLevel } from "@testify/shared";
import { type TFunction } from "i18next";
import { type TranslationKey } from "@/i18n";

export const VERIFICATION_LABELS: Record<VerificationLevel, TranslationKey> = {
	none: "insights.verificationNone",
	low: "insights.verificationLow",
	medium: "insights.verificationMedium",
	high: "insights.verificationHigh",
	highest: "insights.verificationHighest",
};

export const INSIGHT_WINDOW_LABELS: Record<InsightWindow, TranslationKey> = {
	7: "insights.window7",
	30: "insights.window30",
};

/** No locale: the hours are UTC and say so beside them. */
export function hourLabel(hour: number): string {
	return `${String(hour).padStart(2, "0")}:00`;
}

export function barHeight(count: number, max: number): number {
	if (count <= 0 || max <= 0) return 0;
	return Math.max(4, Math.round((count / max) * 100));
}

/** One row per person, their most recent move, however many times the server recorded them. */
export function dedupeMoves(moves: readonly MemberMove[]): MemberMove[] {
	const seen = new Set<string>();
	return [...moves]
		.sort((a, b) => b.at.localeCompare(a.at))
		.filter((move) => {
			if (seen.has(move.userId)) return false;
			seen.add(move.userId);
			return true;
		});
}

/** A name to show for somebody, never their raw ID. */
export function memberName(name: string | null, userId: string, t: TFunction): string {
	return name === null || name === "" || name === userId || /^\d{17,20}$/.test(name)
		? t("insights.formerMember")
		: name;
}
