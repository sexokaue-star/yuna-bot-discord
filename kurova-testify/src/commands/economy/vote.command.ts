import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { defineCommand } from "@core/command";
import { claimReward } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, cooldownText, economyEmbed } from "@lib/economy";

export default defineCommand({
	name: "vote",
	description: "Vote na Kurova e receba coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction, client) {
		const amount = 50000;
		const result = await claimReward(interaction.user.id, "lastVoteAt", 12 * 60 * 60 * 1000, amount, "/vote");
		const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
			new ButtonBuilder()
				.setLabel("Votar agora")
				.setStyle(ButtonStyle.Link)
				.setURL(`https://top.gg/bot/${client.user?.id ?? ""}/vote`),
		);
		if (!result.account) {
			await replyAsBuilt(interaction, {
				content: `-# Você já votou. Volte em ${cooldownText(result.nextAt)}.`,
				components: [row],
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Vote na Kurova",
					`Você recebeu ${coins(amount)}.\nObrigado pelo voto!`,
					`-# Pode votar a cada 12h · próxima em ${cooldownText(result.nextAt)}`,
				),
			],
			components: [row],
		});
	},
});
