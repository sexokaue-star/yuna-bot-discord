import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { oldEconomyPanel, oldRewardLine, oldWalletLine, randomBetween, tempoRestanteLongo } from "@lib/economy";

export default defineCommand({
	name: "semanal",
	description: "Resgate suas moedas da semana.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const before = await getAccount(interaction.user.id);
		const amount = randomBetween(1000000, 2000000);
		const result = await claimReward(interaction.user.id, "lastWeeklyAt", 7 * 24 * 60 * 60 * 1000, amount, "/semanal");
		if (!result.account) {
			const panel = oldEconomyPanel({
				titulo: "Semanal - Kurova",
				texto: `Você já coletou sua recompensa semanal! Volte em **${tempoRestanteLongo(result.nextAt.getTime() - Date.now())}**.`,
				rodape: "Enquanto isso, o /diario e o /trabalhar continuam rendendo.",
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
				titulo: "Semanal - Kurova",
				texto: `Você coletou sua **recompensa semanal** com sucesso, <@${interaction.user.id}>!`,
				linhas: [oldRewardLine(amount), oldWalletLine(before.wallet, result.account.wallet)],
				rodape: "Próxima recompensa semanal em 7 dias • Guarde moedas comigo: use /depositar",
			}),
		);
	},
});
