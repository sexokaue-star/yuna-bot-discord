import { z } from "zod";

/** Percentages a server may set its XP to; 100 is the bot's own rate. */
export const TUNING_RATES = [25, 50, 75, 100, 125, 150, 200, 300] as const;

/** Seconds between two messages that each earn XP. */
export const XP_COOLDOWN_SECONDS = [15, 30, 60, 120, 300] as const;

export type TuningRate = (typeof TUNING_RATES)[number];

type XpCooldown = (typeof XP_COOLDOWN_SECONDS)[number];

/** How a server's levelling differs from the bot's own numbers. */
export interface ServerTuning {
	xpRate: TuningRate;
	xpCooldownSeconds: XpCooldown;
}

/** The bot's own numbers, which a server with no record plays by. */
export const DEFAULT_TUNING: ServerTuning = {
	xpRate: 100,
	xpCooldownSeconds: 60,
};

const rate = z.union(TUNING_RATES.map((value) => z.literal(value)));
const cooldown = z.union(XP_COOLDOWN_SECONDS.map((value) => z.literal(value)));

export const tuningPatch = z
	.object({
		xpRate: rate.optional(),
		xpCooldownSeconds: cooldown.optional(),
	})
	.refine((patch) => Object.values(patch).some((value) => value !== undefined), "nothing to change");

export type TuningPatch = z.infer<typeof tuningPatch>;

/** Reads a stored record back, so a value no list offers, or one from a hand-edited record, becomes the default. */
export function tuningOf(stored: Partial<Record<keyof ServerTuning, unknown>> | null): ServerTuning {
	const pick = <T extends number>(list: readonly T[], value: unknown, fallback: T): T =>
		list.find((choice) => choice === value) ?? fallback;

	return {
		xpRate: pick(TUNING_RATES, stored?.xpRate, DEFAULT_TUNING.xpRate),
		xpCooldownSeconds: pick(XP_COOLDOWN_SECONDS, stored?.xpCooldownSeconds, DEFAULT_TUNING.xpCooldownSeconds),
	};
}

/** An amount at a server's rate, never less than one when there was anything to scale. */
export function atRate(amount: number, rate: number): number {
	if (amount <= 0) return amount;
	return Math.max(1, Math.round((amount * rate) / 100));
}
