import { defineCommand } from "@core/command";
import { stopPlayer, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "stop",
	description: "Stops playing and clears the queue.",
	category: "music",
	aliases: ["parar"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		await showPanel(interaction, session, stopPlayer(session));
	},
});
