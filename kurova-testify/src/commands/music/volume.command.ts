import { defineCommand } from "@core/command";
import { MAX_VOLUME, MIN_VOLUME, sessionForCommand, setPlayerVolume, showPanel } from "@lib/music";

export default defineCommand({
	name: "volume",
	description: "Sets how loud the player is.",
	category: "music",
	aliases: ["vol"],
	guildOnly: true,
	options: [
		{
			name: "percent",
			description: "0 to 200. 100 is the track's own level; the player starts at 50.",
			type: "integer",
			min: MIN_VOLUME,
			max: MAX_VOLUME,
		},
	],

	async run(interaction) {
		const session = sessionForCommand(interaction);
		const wanted = interaction.options.getInteger("percent");

		if (wanted === null) {
			await showPanel(interaction, session, `O volume está em **${String(session.volume)}%**.`);
			return;
		}

		await showPanel(interaction, session, setPlayerVolume(session, wanted));
	},
});
