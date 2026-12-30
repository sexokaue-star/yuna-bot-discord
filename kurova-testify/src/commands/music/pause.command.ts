import { defineCommand } from "@core/command";
import { pausePlayer, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "pause",
	description: "Pauses playback.",
	category: "music",
	aliases: ["pausar"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		await showPanel(interaction, session, pausePlayer(session));
	},
});
