import { defineCommand } from "@core/command";
import { claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween, inventoryQty } from "@lib/economy";

export default defineCommand({
	name: "tesouro",
	description: "Procura um tesouro escondido.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const hasMap = inventoryQty(account.inventory, "mapa") > 0;
		const amount = hasMap ? randomBetween(50000, 200000) : randomBetween(10000, 80000);
		const result = await claimReward(interaction.user.id, "lastTreasureAt", 6 * 60 * 60 * 1000, amount, "/tesouro");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já procurou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Tesouro encontrado",
					`Você desenterrou ${coins(amount)}.${hasMap ? "\nO mapa ajudou." : ""}`,
					"-# Volte em 6h",
				),
			],
		});
	},
});
