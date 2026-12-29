import { createHash } from "node:crypto";
import { defineCommand } from "@core/command";
import { UserFacingError } from "@core/errors";
import { embed, reply } from "@lib/discord";
import { escapeMarkdown, progressBar } from "@lib/format";

function compatibility(firstId: string, secondId: string): number {
	const key = [firstId, secondId].sort().join(":");
	const digest = createHash("sha256").update(key).digest();
	return digest.readUInt8(0) % 101;
}

function verdict(score: number): string {
	if (score >= 90) return "Combinação perfeita. 💞";
	if (score >= 70) return "Tem potencial de verdade aqui. 💖";
	if (score >= 50) return "Pode dar certo com um pouco de esforço. 💗";
	if (score >= 30) return "Seria complicado. 💔";
	return "Melhor ficar só na amizade. 🙃";
}

export default defineCommand({
	name: "relationship",
	description: "Checks the compatibility between two people.",
	category: "fun",
	guildOnly: true,
	cooldown: 5_000,
	options: [
		{ name: "first", description: "The first person.", type: "user", required: true },
		{ name: "second", description: "The second person. Defaults to you.", type: "user" },
	],

	async run(interaction) {
		const first = interaction.options.getUser("first", true);
		const second = interaction.options.getUser("second") ?? interaction.user;

		if (first.id === second.id) throw new UserFacingError("Escolhe duas pessoas diferentes.");

		const score = compatibility(first.id, second.id);

		await reply(interaction, {
			embeds: [
				embed({
					category: "fun",
					title: "💘 Teste de compatibilidade",
					description: [
						`**${escapeMarkdown(first.displayName)}** 💞 **${escapeMarkdown(second.displayName)}**`,
						"",
						`${progressBar(score, 100)} **${score}%**`,
						"",
						verdict(score),
					].join("\n"),
					thumbnail: first.displayAvatarURL(),
				}),
			],
		});
	},
});
