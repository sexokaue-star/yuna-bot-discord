import { randomInt } from "node:crypto";
import { defineCommand, inTextChannel } from "@core/command";
import { containerPayload, embed, reply } from "@lib/discord";

const SENTENCES = [
	"A raposa marrom pula sobre o cachorro cansado perto do rio",
	"Digitar rapido e bem mais facil do que digitar certo sob pressao",
	"Um comando bem escrito vale mais que mil linhas de codigo esperto",
	"Cada bug que voce corrige hoje e um chamado que nunca chega",
	"Consistencia no projeto ganha de qualquer arquivo genial sozinho",
	"Ler o codigo com calma e o jeito mais rapido de escrever certo",
] as const;

/** Zero-width spaces stop a copy-paste from matching the prompt exactly. */
function obfuscate(sentence: string): string {
	return sentence.split("").join("\u200b");
}

export default defineCommand({
	name: "fast-type",
	description: "Race to type a sentence correctly.",
	category: "games",
	guildOnly: true,
	cooldown: 15_000,

	async run(interaction) {
		const channel = inTextChannel(interaction);
		const sentence = SENTENCES[randomInt(SENTENCES.length)] ?? SENTENCES[0];

		await reply(interaction, {
			embeds: [
				embed({
					category: "games",
					title: "Digitação rápida",
					description: `Digita esta frase exatamente assim. Você tem 60 segundos.\n\n> ${obfuscate(sentence)}`,
				}),
			],
		});

		const startedAt = Date.now();
		const collected = await channel
			.awaitMessages({
				filter: (message) => message.content.trim().toLowerCase() === sentence.toLowerCase(),
				max: 1,
				time: 60_000,
			})
			.catch(() => null);

		const winner = collected?.first();

		if (!winner) {
			await interaction.followUp(
				containerPayload({
					embeds: [embed({ category: "games", title: "O tempo acabou", description: "Ninguém conseguiu." })],
				}),
			);
			return;
		}

		const seconds = (Date.now() - startedAt) / 1_000;
		const wpm = Math.round((sentence.split(" ").length / seconds) * 60);

		await interaction.followUp(
			containerPayload({
				embeds: [
					embed({
						category: "games",
						title: "Temos um vencedor",
						description: `${winner.author} terminou em **${seconds.toFixed(2)}s** \u2014 umas **${wpm} PPM**.`,
					}),
				],
			}),
		);
	},
});
