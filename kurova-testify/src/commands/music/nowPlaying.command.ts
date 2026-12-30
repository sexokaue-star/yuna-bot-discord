import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { currentTrack, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "nowplaying",
	description: "Shows the track that is playing.",
	category: "music",
	aliases: ["np", "tocando-agora", "tocando"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		if (currentTrack(session.queue) === null) throw new UserFacingError("Nada está tocando.");

		await showPanel(interaction, session);
	},
});
