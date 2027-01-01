import { defineCommand } from "@core/command";
import { claimReward, credit, getAccount, updateAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

const DAY = 24 * 60 * 60 * 1000;

export default defineCommand({
	name: "diario",
	description: "Coleta a recompensa diária com sequência de dias.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const before = await getAccount(interaction.user.id);
		const base = randomBetween(100000, 300000);
		const result = await claimReward(interaction.user.id, "lastDailyAt", DAY, base, "/diario");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já coletou hoje. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		const last = before.lastDailyAt?.getTime() ?? 0;
		const streak = Date.now() - last < 2 * DAY && before.dailyStreak > 0 ? before.dailyStreak + 1 : 1;
		const bonus = Math.floor(base * Math.min(streak - 1, 10) * 0.1);
		if (bonus > 0) await credit(interaction.user.id, bonus, "/diario bônus");
		await updateAccount(interaction.user.id, { dailyStreak: streak });
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Recompensa diária",
					`Você coletou ${coins(base + bonus)}.${bonus > 0 ? `\nBônus de sequência: **${bonus.toLocaleString("pt-BR")} coins**` : ""}`,
					`-# Sequência: ${streak} dia(s) · volte amanhã para manter`,
				),
			],
		});
	},
});
