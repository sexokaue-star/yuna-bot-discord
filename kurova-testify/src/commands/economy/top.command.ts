import { defineCommand, inGuild } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { buildTopMessage } from "@lib/economy";

export default defineCommand({
	name: "top",
	description: "Veja os membros com mais moedas.",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "tipo",
			description: "O tipo de ranking.",
			type: "string",
			choices: [{ name: "coins", value: "coins" }],
		},
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		await interaction.deferReply();
		await replyAsBuilt(interaction, await buildTopMessage(guild, 1));
	},
});
