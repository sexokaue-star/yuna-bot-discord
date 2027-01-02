import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { cometerCrime, crimePanel } from "@lib/economy";

export default defineCommand({
	name: "crime",
	description: "Tente um golpe no jogo e ganhe moedas",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const result = await cometerCrime(interaction.user.id);
		const panel = crimePanel(interaction.user.id, result);
		await replyAsBuilt(
			interaction,
			result.ok ? panel : { ...panel, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral },
		);
	},
});
