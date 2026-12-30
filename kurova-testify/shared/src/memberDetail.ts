import { z } from "zod";
import { type InviteJoin } from "./invites";
import { type Problem, problem } from "./problems";
import { snowflake } from "./schemas";
import { plainLine } from "./text";
import { type WarnProblem, type WarnStep } from "./warnings";

export const WARNING_LIMITS = { minReason: 1, maxReason: 500 } as const;

export interface MemberWarning {
	id: string;
	reason: string;
	byId: string;
	byTag: string;
	at: string;
	/** True once the reason has been rewritten, so the page can say the record is not the original. */
	edited: boolean;
	/** What the warning did; null for a plain warning, including every one from before punishments existed. */
	step: WarnStep | null;
	/** Set when the step was due but could not be carried out. */
	stepProblem: WarnProblem | null;
	/** True once it is older than the server's window, so it no longer counts towards the punishments. */
	expired: boolean;
}

export interface MemberSoftban {
	reason: string;
	moderatorId: string;
	expiresAt: string;
}

export interface MemberDetail {
	userId: string;
	displayName: string;
	username: string;
	avatarUrl: string | null;
	/** False once somebody leaves; their warnings and XP outlive the membership. */
	inGuild: boolean;
	isBot: boolean;
	joinedAt: string | null;
	nickname: string | null;
	timedOutUntil: string | null;
	roles: { id: string; name: string; colour: string | null }[];
	levels: { level: number; xp: number; rank: number | null } | null;
	/** Null when the reader lacks Moderate Members, which `/warn list` asks. */
	warnings: MemberWarning[] | null;
	/** Null when there is none, or when the reader lacks Ban Members. */
	softban: MemberSoftban | null;
	/** How they last joined, when invite tracking was on then. */
	invite: InviteJoin | null;
	/** Why the person reading may not act on this member, in the words the page shows; null means they may. */
	moderationProblem: string | null;
}

export const memberParams = z.object({ guildId: snowflake, userId: snowflake });

/** `randomUUID().slice(0, 8)`, bounded so an unvalidated id cannot reach a Mongo filter. */
export const warningParams = memberParams.extend({
	warnId: z.string().regex(/^[a-f0-9-]{4,36}$/, "is not a warning ID"),
});

export const warningBody = z.object({
	reason: plainLine(WARNING_LIMITS.minReason, WARNING_LIMITS.maxReason),
});

export const MEMBER_LIMITS = {
	maxLevel: 500,
	maxXpGrant: 1_000_000,
} as const;

export const levelBody = z
	.object({
		level: z.coerce.number().int().min(0).max(MEMBER_LIMITS.maxLevel).optional(),
		xp: z.coerce.number().int().min(-MEMBER_LIMITS.maxXpGrant).max(MEMBER_LIMITS.maxXpGrant).optional(),
	})
	.refine((body) => body.level !== undefined || body.xp !== undefined, "give either a level or an XP change")
	.refine((body) => body.level === undefined || body.xp === undefined, "set a level or grant XP, not both");

export type LevelBody = z.infer<typeof levelBody>;

export function warningProblem(reason: string): Problem | null {
	const trimmed = reason.trim();

	if (trimmed.length < WARNING_LIMITS.minReason) return problem("warning.reason");
	if (trimmed.length > WARNING_LIMITS.maxReason) {
		return problem("warning.reasonLength", { max: WARNING_LIMITS.maxReason });
	}

	return null;
}
