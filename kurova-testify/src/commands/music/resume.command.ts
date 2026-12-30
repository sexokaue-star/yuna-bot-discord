import { defineCommand } from "@core/command";
import { resumePlayer, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "resume",
	description: "Resumes playback.",
	category: "music",
	aliases: ["continuar", "retomar"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		await showPanel(interaction, session, resumePlayer(session));
	},
});
