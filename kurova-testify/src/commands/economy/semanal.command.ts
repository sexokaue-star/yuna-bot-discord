import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { oldEconomyPanel, oldRewardLine, oldWalletLine, tempoRestanteLongo } from "@lib/economy";

/** The old /semanal: fixed 700 moedas (700.000 at the current scale) every 7 days. */
const VALOR = 700_000;
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

export default defineCommand({
	name: "semanal",
	description: "Resgate suas moedas da semana",
	category: "economy",
	async run(interaction) {
		const userId = interaction.user.id;
		const before = await getAccount(userId);
		const result = await claimReward(userId, "lastWeeklyAt", COOLDOWN_MS, VALOR, "Recompensa semanal");
		if (!result.account) {
			const faltaMs = result.nextAt.getTime() - Date.now();
			const panel = oldEconomyPanel({
				titulo: "Semanal - Kurova",
				texto: `Você já coletou sua recompensa semanal! Volte em **${tempoRestanteLongo(faltaMs)}**.`,
				rodape: "Enquanto isso, o /daily e o /trabalhar continuam rendendo.",
				lembrete: { comando: "semanal", ownerId: userId, liberaEmMs: result.nextAt.getTime() },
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
				texto: `Você coletou sua **recompensa semanal** com sucesso, <@${userId}>!`,
				linhas: [oldRewardLine(VALOR), oldWalletLine(before.wallet, result.account.wallet)],
				rodape: `Próxima recompensa semanal em ${tempoRestanteLongo(COOLDOWN_MS)} • Guarde moedas comigo: use /depositar`,
				lembrete: { comando: "semanal", ownerId: userId, liberaEmMs: Date.now() + COOLDOWN_MS },
			}),
		);
	},
});
