import { defineCommand } from "@core/command";
import { sessionForCommand, showPanel } from "@lib/music";

export default defineCommand({
	name: "queue",
	description: "Shows what is playing and what is next.",
	category: "music",
	aliases: ["q", "fila"],
	guildOnly: true,
	options: [{ name: "page", description: "Which page of the queue.", type: "integer", min: 1 }],

	async run(interaction) {
		const session = sessionForCommand(interaction);
		const page = (interaction.options.getInteger("page") ?? 1) - 1;

		await showPanel(interaction, session, undefined, page);
	},
});
