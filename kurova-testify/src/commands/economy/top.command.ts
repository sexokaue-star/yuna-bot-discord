import { defineCommand } from "@core/command";
import { topAccounts } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { renderTopCard } from "@lib/economy";

export default defineCommand({
	name: "top",
	description: "Mostra o ranking de coins.",
	category: "economy",
	guildOnly: true,
	options: [
		{
			name: "tipo",
			description: "O tipo de ranking.",
			type: "string",
			choices: [{ name: "coins", value: "coins" }],
		},
	],
	async run(interaction, client) {
		await interaction.deferReply();
		const accounts = await topAccounts(10);
		const rows = await Promise.all(
			accounts.map(async (account) => {
				const user = await client.users.fetch(account.userId).catch(() => null);
				return { name: user?.username ?? account.userId, total: account.wallet + account.bank };
			}),
		);
		const card = await renderTopCard(rows.length > 0 ? rows : [{ name: "ninguém ainda", total: 0 }]);
		await replyAsBuilt(interaction, { files: [card] });
	},
});
