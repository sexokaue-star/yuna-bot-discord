import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { container, containerMessage, divider, reply, text } from "@lib/discord";
import { cooldownText, fmt, randomBetween } from "@lib/economy";

export default defineCommand({
	name: "daily",
	description: "Coleta sua recompensa diária de coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const amount = randomBetween(100000, 300000);
		const result = await claimReward(interaction.user.id, "lastDailyAt", 24 * 60 * 60 * 1000, amount, "/daily");
		if (!result.account) {
			await reply(interaction, {
				content: `-# Você já coletou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await reply(
			interaction,
			containerMessage(
				container({
					parts: [
						text(`-# Kurova · recompensa diária\n## ${fmt(amount)} coins coletados`),
						divider(),
						text(
							`Carteira: ${fmt(result.account.wallet)} coins\nVolte amanhã para coletar de novo.\n-# Próxima coleta em ${cooldownText(result.nextAt)}`,
						),
					],
				}),
			),
		);
	},
});
