import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "roubos",
	description: "Mostra suas estatísticas de roubo.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Seus roubos",
					`Tentativas: **${fmt(account.robAttempts)}** · Sucessos: **${fmt(account.robSuccesses)}**\nTotal roubado: **${fmt(account.robbedTotal)} coins**`,
					account.lastRobAt
						? `-# Último roubo <t:${Math.floor(account.lastRobAt.getTime() / 1000)}:R>`
						: "-# Nenhum roubo ainda",
				),
			],
		});
	},
});
