import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { abrirCaixa, caixaResultPanel, ECONOMY_ACTIVITIES_ID } from "@lib/economy";

export default defineButton({
	id: ECONOMY_ACTIVITIES_ID,
	ownerOnly: true,

	async run(interaction, context) {
		if (context.action !== "caixa" || !interaction.isStringSelectMenu()) return;
		const nivel = interaction.values[0] ?? "";
		const result = await abrirCaixa(interaction.user.id, nivel, interaction.guildId);
		const panel = caixaResultPanel(interaction.user.id, result);
		if (!result.ok) {
			await interaction.reply({
				...panel,
				flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
			});
			return;
		}
		await interaction.update(panel);
	},
});
