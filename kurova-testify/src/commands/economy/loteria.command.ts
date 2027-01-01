import { defineCommand } from "@core/command";
import { buyTickets, credit, getAccount, spendTickets } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt, inventoryQty } from "@lib/economy";

const TICKET_PRICE = 10000;
const PRIZE = 1000000;

export default defineCommand({
	name: "loteria",
	description: "Compre bilhetes e tente a sorte na loteria.",
	category: "economy",
	guildOnly: true,
	subcommands: [
		{
			name: "comprar",
			description: "Compra bilhetes da loteria.",
			options: [
				{
					name: "quantia",
					description: "Quantos bilhetes comprar.",
					type: "integer",
					required: true,
					min: 1,
					max: 100,
				},
			],
			async run(interaction) {
				const count = interaction.options.getInteger("quantia", true);
				const account = await buyTickets(interaction.user.id, count, count * TICKET_PRICE);
				if (!account) {
					await replyAsBuilt(interaction, {
						content: `-# Cada bilhete custa ${fmt(TICKET_PRICE)} coins. Você não tem o suficiente na carteira.`,
					});
					return;
				}
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							"Loteria",
							`Você comprou **${count} bilhete(s)**.\nTotal guardado: ${account.lotteryTickets}`,
							"-# Sorteie com /loteria sortear",
						),
					],
				});
			},
		},
		{
			name: "sortear",
			description: "Sorteia seus bilhetes guardados.",
			async run(interaction) {
				const account = await getAccount(interaction.user.id);
				if (account.lotteryTickets < 1) {
					await replyAsBuilt(interaction, { content: "-# Você não tem bilhetes. Compre com `/loteria comprar`." });
					return;
				}
				const spent = await spendTickets(interaction.user.id, account.lotteryTickets);
				if (!spent) return;
				const hasAmulet = inventoryQty(account.inventory, "amuleto") > 0;
				const chancePerTicket = hasAmulet ? 0.015 : 0.01;
				let wins = 0;
				for (let index = 0; index < account.lotteryTickets; index += 1) {
					if (Math.random() < chancePerTicket) wins += 1;
				}
				if (wins === 0) {
					await replyAsBuilt(interaction, {
						embeds: [
							economyEmbed(
								"Loteria",
								`Nenhum dos ${account.lotteryTickets} bilhete(s) foi sorteado.`,
								"-# Tente de novo",
							),
						],
					});
					return;
				}
				await credit(interaction.user.id, wins * PRIZE, "/loteria");
				await replyAsBuilt(interaction, {
					embeds: [
						economyEmbed(
							"Loteria",
							`Você ganhou ${coins(wins * PRIZE)} com ${wins} bilhete(s) premiado(s)!`,
							"-# Parabéns",
						),
					],
				});
			},
		},
	],
});
