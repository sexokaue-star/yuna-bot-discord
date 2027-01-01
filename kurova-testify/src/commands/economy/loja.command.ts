import { defineCommand } from "@core/command";
import { buyItem, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt, SHOP_ITEMS } from "@lib/economy";

export default defineCommand({
	name: "loja",
	description: "Abre a loja de itens da Kurova.",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "item",
			description: "Item para comprar.",
			type: "string",
			choices: SHOP_ITEMS.map((item) => ({
				name: `${item.name} — ${item.price.toLocaleString("pt-BR")}`,
				value: item.id,
			})),
		},
	],
	async run(interaction) {
		const itemId = interaction.options.getString("item");
		if (!itemId) {
			const lines = SHOP_ITEMS.map((item) => `**${item.name}** — ${fmt(item.price)} coins\n-# ${item.description}`);
			await replyAsBuilt(interaction, {
				embeds: [economyEmbed("Loja da Kurova", lines.join("\n"), "-# Compre com /loja item:")],
			});
			return;
		}
		const item = SHOP_ITEMS.find((candidate) => candidate.id === itemId);
		if (!item) return;
		const account = await buyItem(interaction.user.id, item.id, item.price);
		if (!account) {
			const current = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, {
				content: `-# Você precisa de ${fmt(item.price)} coins e só tem ${fmt(current.wallet)} na carteira.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Compra realizada",
					`Você comprou **${item.name}** por ${fmt(item.price)} coins.`,
					"-# Veja com /inventario",
				),
			],
		});
	},
});
