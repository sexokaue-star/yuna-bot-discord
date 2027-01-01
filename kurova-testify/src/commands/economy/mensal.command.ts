import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "mensal",
	description: "Coleta sua recompensa mensal de coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const amount = randomBetween(2000000, 3000000);
		const result = await claimReward(interaction.user.id, "lastMonthlyAt", 30 * 24 * 60 * 60 * 1000, amount, "/mensal");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já coletou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Recompensa mensal",
					`Você coletou ${coins(amount)}.\nVolte no próximo mês.`,
					`-# Próxima coleta em ${cooldownText(result.nextAt)}`,
				),
			],
		});
	},
});
