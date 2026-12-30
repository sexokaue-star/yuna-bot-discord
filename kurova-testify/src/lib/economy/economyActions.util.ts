import { ECONOMY, ECONOMY_COOLDOWN_FIELDS, ECONOMY_COOLDOWNS } from "@config/constants";
import { recordTransaction } from "@database/repositories/economyExtrasRepository";
import {
	claimCooldown,
	claimDailySlot,
	claimPeriodicSlot,
	findAccount,
	fitBankUpgrade,
	getOrCreateAccount,
} from "@database/repositories/economyRepository";
import { addXp } from "@database/repositories/levelRepository";
import { getTuning } from "@database/repositories/tuningRepository";
import { readyAt } from "@lib/economy/cooldowns.util";
import { BANK_UPGRADE_FITTED, findShopItem } from "@lib/economy/shop.util";
import { discordTime, formatNumber } from "@lib/format/format.util";
import { atRate } from "@testify/shared";

/** Economy actions that more than one surface performs. */

interface DailyResult {
	claimed: boolean;
	/** Ready-to-show sentence, whether it succeeded or not. */
	message: string;
	reward?: number;
	xp?: number;
	streak?: number;
}

const alreadyClaimed = (ready: number): DailyResult => ({
	claimed: false,
	message: `Você já coletou hoje. Volte ${discordTime(ready, "R")}.`,
});

/** XP rides along with a claim, Zany-style; the coins are already paid, so a failed XP write never unpays them. */
async function grantClaimXp(guildId: string, userId: string, xp: number): Promise<number> {
	try {
		await addXp(guildId, userId, xp);
		return xp;
	} catch {
		return 0;
	}
}

export async function claimDaily(guildId: string, userId: string, now = Date.now()): Promise<DailyResult> {
	const account = await getOrCreateAccount(guildId, userId);
	const ready = readyAt(account, "daily");
	if (now < ready) return alreadyClaimed(ready);

	const lastDaily = account.lastDaily ?? null;
	// A gap of more than two days breaks the streak.
	const continues = lastDaily !== null && now - lastDaily.getTime() < ECONOMY_COOLDOWNS.daily * 2;
	const streak = continues ? Math.min(account.dailyStreak + 1, ECONOMY.dailyStreakCap) : 1;
	const reward = atRate(ECONOMY.dailyBase + streak * ECONOMY.dailyStreakBonus, (await getTuning(guildId)).payRate);

	if (!(await claimDailySlot(guildId, userId, lastDaily, new Date(now), streak, reward))) {
		return alreadyClaimed(now + ECONOMY_COOLDOWNS.daily);
	}

	const xp = await grantClaimXp(guildId, userId, ECONOMY.dailyXp);
	await recordTransaction(guildId, userId, { kind: "daily", amount: reward });
	return {
		claimed: true,
		reward,
		xp,
		streak,
		message:
			`Você coletou **${formatNumber(reward)}** coins` +
			`${xp > 0 ? ` e **+${formatNumber(xp)} XP**` : ""} — dia **${streak}** da sua sequência.`,
	};
}

type PeriodicKind = "weekly" | "monthly";

const PERIODIC = {
	weekly: {
		field: "lastWeekly",
		reward: ECONOMY.weeklyReward,
		xp: ECONOMY.weeklyXp,
		label: "semanal",
		already: "Você já coletou o semanal.",
	},
	monthly: {
		field: "lastMonthly",
		reward: ECONOMY.monthlyReward,
		xp: ECONOMY.monthlyXp,
		label: "mensal",
		already: "Você já coletou o mensal.",
	},
} as const;

async function claimPeriodic(
	kind: PeriodicKind,
	guildId: string,
	userId: string,
	now = Date.now(),
): Promise<DailyResult> {
	const account = await getOrCreateAccount(guildId, userId);
	const ready = readyAt(account, kind);
	const { field, label, already } = PERIODIC[kind];
	if (now < ready) return { claimed: false, message: `${already} Volte ${discordTime(ready, "R")}.` };

	const reward = atRate(PERIODIC[kind].reward, (await getTuning(guildId)).payRate);
	const readAt = account[field] ?? null;
	if (!(await claimPeriodicSlot(guildId, userId, field, readAt, new Date(now), reward))) {
		return { claimed: false, message: `${already} Volte ${discordTime(now + ECONOMY_COOLDOWNS[kind], "R")}.` };
	}
	const xp = await grantClaimXp(guildId, userId, PERIODIC[kind].xp);
	await recordTransaction(guildId, userId, { kind, amount: reward });
	return {
		claimed: true,
		reward,
		xp,
		message:
			`Você coletou **${formatNumber(reward)}** coins da recompensa ${label}` +
			`${xp > 0 ? ` e **+${formatNumber(xp)} XP**` : ""}.`,
	};
}

export const claimWeekly = (guildId: string, userId: string, now = Date.now()): Promise<DailyResult> =>
	claimPeriodic("weekly", guildId, userId, now);

export const claimMonthly = (guildId: string, userId: string, now = Date.now()): Promise<DailyResult> =>
	claimPeriodic("monthly", guildId, userId, now);

interface UseResult {
	used: boolean;
	message: string;
	reward?: number;
}

/** Goes on a tool's trip, or fits a bank upgrade, for the Use button on each inventory row. */
export async function useItem(
	guildId: string,
	userId: string,
	itemId: string,
	roll: (min: number, max: number) => number,
	now = Date.now(),
): Promise<UseResult> {
	const definition = findShopItem(itemId);
	if (!definition) return { used: false, message: `Não existe item com o id \`${itemId}\`.` };
	if (!definition.usable) return { used: false, message: `${definition.name} não é algo que dá para usar.` };

	const { name, emoji, trip } = definition;
	const account = await findAccount(guildId, userId);
	if (!account?.inventory.some((item) => item.itemId === itemId && item.quantity > 0)) {
		return { used: false, message: `Você não tem ${name}.` };
	}

	if (trip === undefined) {
		return (await fitBankUpgrade(guildId, userId, itemId))
			? { used: true, message: `${emoji} ${BANK_UPGRADE_FITTED}` }
			: { used: false, message: `Seu banco já tem todos os ${String(ECONOMY.bankUpgradeMax)} upgrades.` };
	}

	const ready = readyAt(account, trip.cooldown);
	if (now < ready) {
		return { used: false, message: `Você pode usar ${name} de novo ${discordTime(ready, "R")}.` };
	}

	const last = account[ECONOMY_COOLDOWN_FIELDS[trip.cooldown]] ?? null;
	const reward = roll(trip.min, trip.max);
	if (!(await claimCooldown(guildId, userId, trip.cooldown, last, new Date(now), { wallet: reward }))) {
		return { used: false, message: `Você acabou de usar ${name}.` };
	}

	await recordTransaction(guildId, userId, { kind: "trip", amount: reward, note: name });
	return { used: true, reward, message: `${emoji} ${trip.verb} — **${formatNumber(reward)}**.` };
}
