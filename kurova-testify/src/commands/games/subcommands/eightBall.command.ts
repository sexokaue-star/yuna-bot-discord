import { randomInt } from "node:crypto";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { embed, reply } from "@lib/discord";
import { truncate } from "@lib/format";

const ANSWERS = [
	"É certo.",
	"Sem dúvida nenhuma.",
	"Pode confiar.",
	"Muito provavelmente.",
	"Os sinais dizem que sim.",
	"Pergunta de novo mais tarde.",
	"Melhor eu não contar agora.",
	"Não dá para prever agora.",
	"Não conta com isso.",
	"Minha resposta é não.",
	"Muito improvável.",
	"De jeito nenhum.",
] as const;

export default defineCommand({
	name: "8ball",
	description: "Asks the magic eight ball.",
	category: "games",
	options: [{ name: "question", description: "What you want to know.", type: "string", required: true }],

	async run(interaction) {
		const question = interaction.options.getString("question", true).trim();
		if (question === "") throw new UserFacingError("Pergunta alguma coisa primeiro.");

		await reply(interaction, {
			embeds: [
				embed({
					category: "games",
					title: "\u{1f3b1} Bola 8 mágica",
					fields: [
						{ name: "Pergunta", value: truncate(question, 500) },
						{ name: "Resposta", value: ANSWERS[randomInt(ANSWERS.length)] ?? ANSWERS[0] },
					],
				}),
			],
		});
	},
});
