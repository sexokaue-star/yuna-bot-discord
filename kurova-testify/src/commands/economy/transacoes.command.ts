import { defineCommand, inGuild } from "@core/command";
import { listTransactions } from "@database/repositories/economyExtrasRepository";
import { replyAsBuilt } from "@lib/discord";
import { transactionsPanel } from "@lib/economy";

export default defineCommand({
	name: "transacoes",
	description: "Shows your coin history, page by page.",
	category: "economy",
	private: true,
	guildOnly: true,
	options: [{ name: "page", description: "Which page of the history to show.", type: "integer", min: 1 }],

	async run(interaction) {
		const guild = inGuild(interaction);
		const page = interaction.options.getInteger("page") ?? 1;
		const { rows, total, pages } = await listTransactions(guild.id, interaction.user.id, page);

		await replyAsBuilt(interaction, transactionsPanel(interaction.user, rows, Math.min(page, pages), pages, total));
	},
});
