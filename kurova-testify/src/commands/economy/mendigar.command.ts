import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "mendigar",
	description: "Pede coins na rua.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const amount = randomBetween(500, 5000);
		const result = await claimReward(interaction.user.id, "lastBegAt", 30 * 60 * 1000, amount, "/mendigar");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Ninguém mais quer ajudar agora. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [economyEmbed("Mendigar", `Um estranho te deu ${coins(amount)}.`, "-# Volte em 30min")],
		});
	},
});
