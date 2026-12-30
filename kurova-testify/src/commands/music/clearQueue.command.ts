import { defineCommand } from "@core/command";
import { clearUpcoming, sessionForCommand, showPanel, upcomingPage } from "@lib/music";

export default defineCommand({
	name: "clearqueue",
	description: "Clears everything after the current track.",
	category: "music",
	aliases: ["clear-queue"],
	guildOnly: true,

	async run(interaction) {
		const session = sessionForCommand(interaction);
		const removed = upcomingPage(session.queue, 0, Number.MAX_SAFE_INTEGER).entries.length;

		session.queue = clearUpcoming(session.queue);
		await showPanel(interaction, session, `Limpei **${String(removed)}** faixas da fila.`);
	},
});
