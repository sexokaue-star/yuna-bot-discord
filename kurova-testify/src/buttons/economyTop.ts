import { defineButton } from "@core/button";
import { buildTopMessage, ECONOMY_TOP_ID } from "@lib/economy";

export default defineButton({
	id: ECONOMY_TOP_ID,

	async run(interaction, context) {
		if (!interaction.isButton() || interaction.guild === null) return;
		const page = Number.parseInt(context.args[0] ?? "1", 10);
		await interaction.deferUpdate();
		const message = await buildTopMessage(interaction.guild, Number.isNaN(page) ? 1 : page);
		await interaction.editReply(message);
	},
});
