import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { escapeMarkdown } from "@lib/format";
import { removeAt, sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "remove",
	description: "Removes one track from the queue.",
	category: "music",
	guildOnly: true,
	options: [{ name: "position", description: "Its number in the queue.", type: "integer", required: true, min: 1 }],

	async run(interaction) {
		const session = sessionForCommand(interaction);
		const offset = interaction.options.getInteger("position", true);
		const at = session.queue.index + offset;
		const track = session.queue.tracks[at];

		if (track === undefined) throw new UserFacingError("Não há nenhuma faixa nessa posição.");

		session.queue = removeAt(session.queue, at);
		await showPanel(interaction, session, `Removi **${escapeMarkdown(track.title)}**.`);
	},
});
