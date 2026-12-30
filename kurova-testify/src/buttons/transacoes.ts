import { defineButton } from "@core/button";
import { listTransactions } from "@database/repositories/economyExtrasRepository";
import { TRANSACTIONS_ID, transactionsPanel } from "@lib/economy";

export default defineButton({
	id: TRANSACTIONS_ID,
	ownerOnly: true,

	async run(interaction, context) {
		if (interaction.guild === null) return;
		if (!interaction.isButton() || context.action !== "page") return;

		const page = Number.parseInt(context.args[0] ?? "1", 10) || 1;
		const { rows, total, pages } = await listTransactions(interaction.guild.id, interaction.user.id, page);

		await interaction.update({
			...transactionsPanel(interaction.user, rows, Math.min(Math.max(1, page), pages), pages, total),
			attachments: [],
		});
	},
});
