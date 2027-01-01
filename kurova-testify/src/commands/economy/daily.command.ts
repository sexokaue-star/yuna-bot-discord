import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "daily",
	description: "Coleta sua recompensa diária de coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const amount = randomBetween(100000, 300000);
		const result = await claimReward(interaction.user.id, "lastDailyAt", 24 * 60 * 60 * 1000, amount, "/daily");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já coletou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Recompensa diária",
					`Você coletou ${coins(amount)}.\nVolte amanhã para coletar de novo.`,
					`-# Próxima coleta em ${cooldownText(result.nextAt)}`,
				),
			],
		});
	},
});
