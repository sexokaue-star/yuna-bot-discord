import { defineCommand, inGuild } from "@core/command";
import { replyAsBuilt } from "@lib/discord";
import { buildTopMessage } from "@lib/economy";

export default defineCommand({
	name: "ranking",
	description: "Veja os membros com mais moedas.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const guild = inGuild(interaction);
		await interaction.deferReply();
		await replyAsBuilt(interaction, await buildTopMessage(guild, 1));
	},
});
