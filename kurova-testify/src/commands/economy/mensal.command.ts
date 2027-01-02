import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { oldEconomyPanel, oldRewardLine, oldWalletLine, randomBetween, tempoRestanteLongo } from "@lib/economy";

export default defineCommand({
	name: "mensal",
	description: "Resgate suas moedas do mês.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const before = await getAccount(interaction.user.id);
		const amount = randomBetween(2000000, 3000000);
		const result = await claimReward(interaction.user.id, "lastMonthlyAt", 30 * 24 * 60 * 60 * 1000, amount, "/mensal");
		if (!result.account) {
			const panel = oldEconomyPanel({
				titulo: "Mensal - Kurova",
				texto: `Você já coletou sua recompensa mensal! Volte em **${tempoRestanteLongo(result.nextAt.getTime() - Date.now())}**.`,
				rodape: "Enquanto isso, o /diario, o /semanal e o /trabalhar continuam rendendo.",
			});
			await replyAsBuilt(interaction, {
				...panel,
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		await replyAsBuilt(
			interaction,
			oldEconomyPanel({
				titulo: "Mensal - Kurova",
				texto: `Você coletou sua **recompensa mensal** com sucesso, <@${interaction.user.id}>!`,
				linhas: [oldRewardLine(amount), oldWalletLine(before.wallet, result.account.wallet)],
				rodape: "Próxima recompensa mensal em 30 dias • Guarde moedas comigo: use /depositar",
			}),
		);
	},
});
