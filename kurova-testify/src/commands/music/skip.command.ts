import { defineCommand } from "@core/command";
import { skipTrack, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "skip",
	description: "Skips the current track.",
	category: "music",
	aliases: ["s", "pular"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		await showPanel(interaction, session, skipTrack(session));
	},
});
