import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward, credit, getAccount, updateAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import {
	formatOldCoins,
	oldEconomyPanel,
	oldRewardLine,
	oldWalletLine,
	randomBetween,
	tempoRestanteLongo,
} from "@lib/economy";

const DAY = 24 * 60 * 60 * 1000;

export default defineCommand({
	name: "diario",
	aliases: ["daily"],
	description: "Resgate suas moedas do dia.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const before = await getAccount(interaction.user.id);
		const base = randomBetween(100000, 300000);
		const result = await claimReward(interaction.user.id, "lastDailyAt", DAY, base, "/diario");
		if (!result.account) {
			const panel = oldEconomyPanel({
				titulo: "Diario - Kurova",
				texto: `Você já coletou sua recompensa diária! Volte em **${tempoRestanteLongo(result.nextAt.getTime() - Date.now())}**.`,
				rodape: "Enquanto isso, o /trabalhar continua rendendo.",
			});
			await replyAsBuilt(interaction, {
				...panel,
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		const last = before.lastDailyAt?.getTime() ?? 0;
		const streak = Date.now() - last < 2 * DAY && before.dailyStreak > 0 ? before.dailyStreak + 1 : 1;
		const bonus = Math.floor(base * Math.min(streak - 1, 10) * 0.1);
		let wallet = result.account.wallet;
		if (bonus > 0) wallet = (await credit(interaction.user.id, bonus, "/diario bônus")).wallet;
		await updateAccount(interaction.user.id, { dailyStreak: streak });
		const linhas = [oldRewardLine(base + bonus)];
		if (bonus > 0) linhas.push(`⭐ **Bônus de sequência:** +${formatOldCoins(bonus)} moedas`);
		linhas.push(oldWalletLine(before.wallet, wallet));
		await replyAsBuilt(
			interaction,
			oldEconomyPanel({
				titulo: "Diario - Kurova",
				texto: `Você coletou sua **recompensa diária** com sucesso, <@${interaction.user.id}>!`,
				linhas,
				rodape: `Sequência: ${streak} ${streak === 1 ? "dia" : "dias"} • Próxima recompensa diária em 1 dia • Guarde moedas comigo: use /depositar`,
			}),
		);
	},
});
