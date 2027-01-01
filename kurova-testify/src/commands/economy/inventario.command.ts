import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, SHOP_ITEMS, inventoryQty } from "@lib/economy";

export default defineCommand({
	name: "inventario",
	description: "Mostra seus itens.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const lines = SHOP_ITEMS.filter((item) => inventoryQty(account.inventory, item.id) > 0).map(
			(item) => `**${item.name}** × ${inventoryQty(account.inventory, item.id)}`,
		);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Inventário",
					lines.length > 0 ? lines.join("\n") : "Seu inventário está vazio.",
					"-# Compre itens com /loja",
				),
			],
		});
	},
});
