import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "semanal",
	description: "Coleta sua recompensa semanal de coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const amount = randomBetween(1000000, 2000000);
		const result = await claimReward(interaction.user.id, "lastWeeklyAt", 7 * 24 * 60 * 60 * 1000, amount, "/semanal");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já coletou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Recompensa semanal",
					`Você coletou ${coins(amount)}.\nVolte na próxima semana.`,
					`-# Próxima coleta em ${cooldownText(result.nextAt)}`,
				),
			],
		});
	},
});
