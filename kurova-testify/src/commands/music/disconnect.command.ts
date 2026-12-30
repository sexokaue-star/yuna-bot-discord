import { defineCommand } from "@core/command";
import { successEmbed, reply } from "@lib/discord";
import { sessionForCommand } from "@lib/music";

export default defineCommand({
	name: "disconnect",
	description: "Stops and leaves the voice channel.",
	category: "music",
	aliases: ["leave", "dc", "sair"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		session.destroy();

		await reply(interaction, { embeds: [successEmbed("Saí do canal de voz e limpei a fila.")] });
	},
});
