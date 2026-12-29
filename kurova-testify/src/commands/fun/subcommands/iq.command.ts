import { randomInt } from "node:crypto";
import { defineCommand } from "@core/command";
import { embed, reply } from "@lib/discord";

export default defineCommand({
	name: "iq",
	description: "Measures someone's totally scientific IQ.",
	category: "fun",
	cooldown: 3_000,
	options: [{ name: "user", description: "Whose IQ to measure. Defaults to you.", type: "user" }],

	async run(interaction) {
		const target = interaction.options.getUser("user") ?? interaction.user;
		const iq = randomInt(2, 201);
		const verdict =
			iq >= 120 ? "Um gênio. 🧠" : iq <= 50 ? "Continua aprendendo e evoluindo. 📚" : "Na média, tranquilo.";

		await reply(interaction, {
			embeds: [
				embed({
					category: "fun",
					title: "Teste de QI",
					description: `O QI de ${target} é **${iq}**.\n${verdict}`,
					thumbnail: target.displayAvatarURL(),
					footer: `Pedido por ${interaction.user.username}`,
				}),
			],
		});
	},
});
