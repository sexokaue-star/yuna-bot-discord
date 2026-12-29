import { randomInt } from "node:crypto";
import { defineCommand } from "@core/command";
import { embed, reply } from "@lib/discord";

const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";

function fakeCode(length = 16): string {
	let code = "";
	for (let index = 0; index < length; index += 1) code += ALPHABET[randomInt(ALPHABET.length)];
	return code;
}

export default defineCommand({
	name: "nitro",
	description: "Generates a fake Nitro gift link.",
	category: "fun",
	cooldown: 10_000,

	async run(interaction) {
		await reply(interaction, {
			embeds: [
				embed({
					category: "fun",
					title: "Um presente selvagem apareceu",
					description: `\`\`\`\nhttps://discord.gift/${fakeCode()}\n\`\`\`\nNão é um presente de verdade — ninguém vai ganhar Nitro hoje.`,
				}),
			],
		});
	},
});
