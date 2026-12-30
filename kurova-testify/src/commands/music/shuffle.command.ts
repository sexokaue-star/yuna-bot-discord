import { defineCommand } from "@core/command";
import { shufflePlayer, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "shuffle",
	description: "Shuffles what has not played yet.",
	category: "music",
	aliases: ["embaralhar"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		await showPanel(interaction, session, shufflePlayer(session));
	},
});
