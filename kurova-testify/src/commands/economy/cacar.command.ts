import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { coletar, gatherPanel } from "@lib/economy";

export default defineCommand({
	name: "caçar",
	description: "Cace um animal e venda por moedas",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const result = await coletar("cacar", interaction.user.id);
		const panel = gatherPanel("cacar", interaction.user.id, result);
		await replyAsBuilt(
			interaction,
			result.ok ? panel : { ...panel, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral },
		);
	},
});
