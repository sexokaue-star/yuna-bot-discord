import { defineCommand } from "@core/command";
import { addCareerXp, claimReward, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed, randomBetween } from "@lib/economy";

const JOBS = [
	"entregou pedidos de bike",
	"fez um bico de mudança",
	"ajudou numa loja",
	"vendeu doces na rua",
	"fez freela de design",
];

export default defineCommand({
	name: "trabalhar",
	description: "Trabalha e ganha coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const amount = randomBetween(5000, 20000) * Math.max(1, account.careerLevel);
		const result = await claimReward(interaction.user.id, "lastWorkAt", 60 * 60 * 1000, amount, "/trabalhar");
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já trabalhou. Volte em ${cooldownText(result.nextAt)}.`,
			});
			return;
		}
		await addCareerXp(interaction.user.id, 35);
		const job = JOBS[Math.floor(Math.random() * JOBS.length)];
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed("Trabalho", `Você ${job} e ganhou ${coins(amount)}.`, "-# Volte em 1h para trabalhar de novo"),
			],
		});
	},
});
