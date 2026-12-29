import { defineCommand } from "@core/command";
import { containerPayload, embed, reply } from "@lib/discord";

export default defineCommand({
	name: "ping",
	description: "Checks the bot's latency.",
	category: "info",
	private: true,
	aliases: ["latency"],

	async run(interaction, client) {
		const sentAt = Date.now();
		await reply(interaction, { embeds: [embed({ category: "info", description: "Medindo o ping…" })] });
		const roundTrip = Date.now() - sentAt;

		await interaction.editReply(
			containerPayload({
				embeds: [
					embed({
						category: "info",
						title: "🏓 Pong",
						fields: [
							{ name: "Gateway", value: `${Math.max(0, Math.round(client.ws.ping))}ms`, inline: true },
							{ name: "Ida e volta", value: `${String(roundTrip)}ms`, inline: true },
						],
					}),
				],
			}),
		);
	},
});
