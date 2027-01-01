import { defineCommand } from "@core/command";
import { credit, debitWallet, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

async function bet(userId: string, amount: number): Promise<boolean> {
	const debited = await debitWallet(userId, amount, "/cassino");
	return debited !== null;
}

export default defineCommand({
	name: "cassino",
	description: "Aposte seus coins no cassino.",
	category: "economy",
	guildOnly: true,
	subcommands: [
		{
			name: "roleta",
			description: "Aposta na roleta: vermelho, preto ou verde.",
			options: [
				{ name: "quantia", description: "Quantos coins apostar.", type: "integer", required: true, min: 100 },
				{
					name: "cor",
					description: "A cor da aposta.",
					type: "string",
					required: true,
					choices: [
						{ name: "vermelho (2x)", value: "vermelho" },
						{ name: "preto (2x)", value: "preto" },
						{ name: "verde (14x)", value: "verde" },
					],
				},
			],
			async run(interaction) {
				const amount = interaction.options.getInteger("quantia", true);
				const colour = interaction.options.getString("cor", true);
				if (!(await bet(interaction.user.id, amount))) {
					await replyAsBuilt(interaction, { content: "-# Você não tem coins suficientes na carteira." });
					return;
				}
				const roll = Math.floor(Math.random() * 15);
				const landed = roll === 0 ? "verde" : roll <= 7 ? "vermelho" : "preto";
				if (landed !== colour) {
					await replyAsBuilt(interaction, {
						embeds: [
							economyEmbed("Roleta", `Caiu **${landed}**. Você perdeu ${coins(amount)}.`, "-# Cassino da Kurova"),
						],
					});
					return;
				}
				const prize = amount * (colour === "verde" ? 14 : 2);
				await credit(interaction.user.id, prize, "/cassino roleta");
				await replyAsBuilt(interaction, {
					embeds: [economyEmbed("Roleta", `Caiu **${landed}**! Você ganhou ${coins(prize)}.`, "-# Cassino da Kurova")],
				});
			},
		},
		{
			name: "cara-ou-coroa",
			description: "Aposta em cara ou coroa.",
			options: [
				{ name: "quantia", description: "Quantos coins apostar.", type: "integer", required: true, min: 100 },
				{
					name: "lado",
					description: "Cara ou coroa.",
					type: "string",
					required: true,
					choices: [
						{ name: "cara", value: "cara" },
						{ name: "coroa", value: "coroa" },
					],
				},
			],
			async run(interaction) {
				const amount = interaction.options.getInteger("quantia", true);
				const side = interaction.options.getString("lado", true);
				if (!(await bet(interaction.user.id, amount))) {
					await replyAsBuilt(interaction, { content: "-# Você não tem coins suficientes na carteira." });
					return;
				}
				const landed = Math.random() < 0.5 ? "cara" : "coroa";
				if (landed !== side) {
					await replyAsBuilt(interaction, {
						embeds: [
							economyEmbed("Cara ou coroa", `Deu **${landed}**. Você perdeu ${coins(amount)}.`, "-# Cassino da Kurova"),
						],
					});
					return;
				}
				await credit(interaction.user.id, amount * 2, "/cassino cara ou coroa");
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							"Cara ou coroa",
							`Deu **${landed}**! Você ganhou ${coins(amount * 2)}.`,
							"-# Cassino da Kurova",
						),
					],
				});
			},
		},
		{
			name: "caca-niquel",
			description: "Gira o caça-níquel.",
			options: [{ name: "quantia", description: "Quantos coins apostar.", type: "integer", required: true, min: 100 }],
			async run(interaction) {
				const amount = interaction.options.getInteger("quantia", true);
				if (!(await bet(interaction.user.id, amount))) {
					await replyAsBuilt(interaction, { content: "-# Você não tem coins suficientes na carteira." });
					return;
				}
				const symbols = ["◆", "●", "▲", "■", "★"];
				const reels = [0, 1, 2].map(() => symbols[Math.floor(Math.random() * symbols.length)]);
				const line = reels.join(" · ");
				if (reels[0] === reels[1] && reels[1] === reels[2]) {
					await credit(interaction.user.id, amount * 10, "/cassino caça-níquel");
					await replyAsBuilt(interaction, {
						embeds: [
							economyEmbed(
								"Caça-níquel",
								`${line}\nTrês iguais! Você ganhou ${coins(amount * 10)}.`,
								"-# Cassino da Kurova",
							),
						],
					});
					return;
				}
				if (reels[0] === reels[1] || reels[1] === reels[2] || reels[0] === reels[2]) {
					await credit(interaction.user.id, amount * 2, "/cassino caça-níquel");
					await replyAsBuilt(interaction, {
						embeds: [
							economyEmbed(
								"Caça-níquel",
								`${line}\nDois iguais! Você ganhou ${coins(amount * 2)}.`,
								"-# Cassino da Kurova",
							),
						],
					});
					return;
				}
				const account = await getAccount(interaction.user.id);
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							"Caça-níquel",
							`${line}\nVocê perdeu ${coins(amount)}.`,
							`-# Carteira: ${fmt(account.wallet)}`,
						),
					],
				});
			},
		},
	],
});
