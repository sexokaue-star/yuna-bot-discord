import { z } from "zod";
import { DAY_MS, MINUTE_MS } from "./durations";
import { type Problem, problem } from "./problems";
import { snowflake } from "./schemas";
import { plainLine } from "./text";

/** The duration crosses as milliseconds, so only the bot parses `3d`. */

export const GIVEAWAY_LIMITS = {
	maxPrize: 256,
	minWinners: 1,
	maxWinners: 20,
	minDurationMs: MINUTE_MS,
	maxDurationMs: 30 * DAY_MS,
} as const;

/** The same post worded for how many winners it draws, so one winner is never "1 winner(s)". */
export function giveawayPostMessages(winnerCount: number): { [Key in keyof typeof GIVEAWAY_POST]: string } {
	return winnerCount === 1
		? { ...GIVEAWAY_POST, embedFooter: "{this.winnerCount} vencedor", winners: "Vencedor" }
		: GIVEAWAY_POST;
}

/** A reroll draws the same number again, and its announcement says so in the same number. */
export function giveawayRerollMessages(winnerCount: number): { congrat: string; error: string } {
	return winnerCount === 1
		? {
				congrat: ":tada: Novo vencedor: {winners}! Parabéns, você ganhou **{this.prize}**!\n{this.messageURL}",
				error: "Nenhuma participação válida, nenhum novo vencedor pode ser escolhido!",
			}
		: {
				congrat: ":tada: Novos vencedores: {winners}! Parabéns, você ganhou **{this.prize}**!\n{this.messageURL}",
				error: "Nenhuma participação válida, nenhum novo vencedor pode ser escolhido!",
			};
}

/** The copy every giveaway is posted with; the dashboard's preview shows the same stock words in the site's language. */
export const GIVEAWAY_POST = {
	giveaway: "\u{1f389} **Sorteio** \u{1f389}",
	giveawayEnded: "\u{1f389} **Sorteio encerrado** \u{1f389}",
	inviteToParticipate: "Reaja com \u{1f389} para participar",
	winMessage: "Parabéns {winners}, você ganhou **{this.prize}**!",
	// Discord draws the relative timestamp as "in 3 hours", so the line must not say "in" itself.
	drawing: "Sorteio {timestamp}",
	dropMessage: "Seja a primeira pessoa a reagir para ganhar!",
	embedFooter: "{this.winnerCount} vencedores",
	noWinner: "Ninguém participou, então não há vencedor.",
	hostedBy: "Organizado por {this.hostedBy}",
	winners: "Vencedores",
	endedAt: "Encerrado em",
} as const;

/** The tag is null when Discord no longer knows the account; the id still identifies the entry. */
interface GiveawayWinner {
	id: string;
	tag: string | null;
}

export interface GiveawayRow {
	messageId: string;
	channelId: string;
	prize: string;
	winnerCount: number;
	startAt: string;
	endAt: string;
	ended: boolean;
	winners: GiveawayWinner[];
	hostedBy: string | null;
}

export interface GiveawayList {
	giveaways: GiveawayRow[];
}

export const giveawayStart = z.object({
	channelId: snowflake,
	prize: plainLine(1, GIVEAWAY_LIMITS.maxPrize),
	winnerCount: z.number().int().min(GIVEAWAY_LIMITS.minWinners).max(GIVEAWAY_LIMITS.maxWinners),
	durationMs: z.number().int().min(GIVEAWAY_LIMITS.minDurationMs).max(GIVEAWAY_LIMITS.maxDurationMs),
});

export type GiveawayStart = z.infer<typeof giveawayStart>;

/** A Discord message id, which is how `discord-giveaways` keys everything. */
export const giveawayParams = z.object({ messageId: snowflake });

export function giveawayProblem(draft: {
	channelId: string | null;
	prize: string;
	winnerCount: number;
	durationMs: number;
}): Problem | null {
	if (draft.channelId === null) return problem("giveaway.channel");
	if (draft.prize.trim() === "") return problem("giveaway.prize");
	if (draft.prize.length > GIVEAWAY_LIMITS.maxPrize) {
		return problem("giveaway.prizeLength", { max: GIVEAWAY_LIMITS.maxPrize });
	}
	if (!Number.isInteger(draft.winnerCount) || draft.winnerCount < GIVEAWAY_LIMITS.minWinners) {
		return problem("giveaway.winners");
	}
	if (draft.winnerCount > GIVEAWAY_LIMITS.maxWinners) {
		return problem("giveaway.maxWinners", { max: GIVEAWAY_LIMITS.maxWinners });
	}
	if (draft.durationMs < GIVEAWAY_LIMITS.minDurationMs) return problem("giveaway.tooShort");
	if (draft.durationMs > GIVEAWAY_LIMITS.maxDurationMs) return problem("giveaway.tooLong");

	return null;
}
