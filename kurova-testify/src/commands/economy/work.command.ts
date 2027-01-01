import { defineCommand } from "@core/command";
import { addCareerXp, claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "work",
	description: "Trabalha e ganha coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		if (!account.profession) {
			await replyAsBuilt(interaction, {
				content: "-# Você ainda não escolheu uma profissão. Use `/carreira` para escolher.",
			});
			return;
		}
		const amount = randomBetween(5000, 20000) * account.careerLevel;
		const result = await claimReward(interaction.user.id, "lastWorkAt", 60 * 60 * 1000, amount, "/work");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já trabalhou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		const career = await addCareerXp(interaction.user.id, 35);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Trabalho",
					`Você trabalhou como **${account.profession}**\ne ganhou ${coins(amount)}.`,
					`-# Carreira nível ${career.careerLevel}/30 · XP +35`,
				),
			],
		});
	},
});
