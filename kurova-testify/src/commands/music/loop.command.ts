import { defineCommand } from "@core/command";
import { LOOP_MODES, loopPlayer, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "loop",
	description: "Repeats the track, the queue, or nothing.",
	category: "music",
	aliases: ["repetir"],
	guildOnly: true,
	options: [
		{
			name: "mode",
			description: "What to repeat.",
			type: "string",
			required: true,
			choices: LOOP_MODES.map((mode) => ({ name: mode, value: mode })),
		},
	],

	async run(interaction) {
		const session = sessionForCommand(interaction);
		const mode = LOOP_MODES.find((one) => one === interaction.options.getString("mode", true)) ?? "off";

		await showPanel(interaction, session, loopPlayer(session, mode));
	},
});
