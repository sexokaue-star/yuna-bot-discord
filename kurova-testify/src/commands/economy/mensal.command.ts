import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { oldEconomyPanel, oldRewardLine, oldWalletLine, tempoRestanteLongo } from "@lib/economy";

/** The old /mensal: fixed 3.000 moedas (3.000.000 at the current scale) every 30 days. */
const VALOR = 3_000_000;
const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export default defineCommand({
	name: "mensal",
	description: "Resgate suas moedas do mês",
	category: "economy",
	async run(interaction) {
		const userId = interaction.user.id;
		const before = await getAccount(userId);
		const result = await claimReward(userId, "lastMonthlyAt", COOLDOWN_MS, VALOR, "Recompensa mensal");
		if (!result.account) {
			const faltaMs = result.nextAt.getTime() - Date.now();
			const panel = oldEconomyPanel({
				titulo: "Mensal - Kurova",
				texto: `Você já coletou sua recompensa mensal! Volte em **${tempoRestanteLongo(faltaMs)}**.`,
				rodape: "Enquanto isso, o /daily, o /semanal e o /trabalhar continuam rendendo.",
				lembrete: { comando: "mensal", ownerId: userId, liberaEmMs: result.nextAt.getTime() },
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
				texto: `Você coletou sua **recompensa mensal** com sucesso, <@${userId}>!`,
				linhas: [oldRewardLine(VALOR), oldWalletLine(before.wallet, result.account.wallet)],
				rodape: `Próxima recompensa mensal em ${tempoRestanteLongo(COOLDOWN_MS)} • Guarde moedas comigo: use /depositar`,
				lembrete: { comando: "mensal", ownerId: userId, liberaEmMs: Date.now() + COOLDOWN_MS },
			}),
		);
	},
});
