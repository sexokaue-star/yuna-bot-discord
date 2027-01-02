import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { caixaCooldownPanel, caixaEscolhaPanel, faltaCaixa } from "@lib/economy";

export default defineCommand({
	name: "caixa",
	description: "Compre e abra uma caixa de prêmios",
	category: "economy",
	async run(interaction) {
		const faltaMs = await faltaCaixa(interaction.user.id);
		if (faltaMs > 0) {
			await replyAsBuilt(interaction, {
				...caixaCooldownPanel(faltaMs, interaction.user.id),
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		await replyAsBuilt(interaction, await caixaEscolhaPanel(interaction.user.id));
	},
});
