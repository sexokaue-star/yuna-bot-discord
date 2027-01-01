import { defineCommand } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed } from "@lib/economy";

export default defineCommand({
	name: "resgatar",
	description: "Resgata um código VIP.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "codigo", description: "O código VIP.", type: "string", required: true }],
	async run(interaction) {
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Resgatar VIP",
					"Esse código não é válido ou já foi usado.",
					"-# Confira o código e tente de novo",
				),
			],
		});
	},
});
