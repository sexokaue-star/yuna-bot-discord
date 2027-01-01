import { defineCommand } from "@core/command";
import { topAccounts } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "ranking",
	description: "Ranking dos mais ricos da Kurova.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const accounts = await topAccounts(10);
		const lines = accounts.map(
			(account, index) => `**#${index + 1}** <@${account.userId}> — ${fmt(account.wallet + account.bank)} coins`,
		);
		await replyAsBuilt(interaction, {
			embeds: [economyEmbed("Ranking de coins", lines.join("\n") || "Ninguém tem coins ainda.", "-# Carteira + banco")],
		});
	},
});
