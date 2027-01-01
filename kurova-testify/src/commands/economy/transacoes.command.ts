import { defineCommand } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "transações",
	description: "Mostra suas últimas transações de coins.",
	category: "economy",
	guildOnly: true,
	async run(interaction) {
		const account = await getAccount(interaction.user.id);
		const lines = [...account.transactions]
			.reverse()
			.slice(0, 10)
			.map(
				(tx) =>
					`${tx.amount >= 0 ? "+" : "-"}${fmt(Math.abs(tx.amount))} · ${tx.label} · <t:${Math.floor(new Date(tx.at).getTime() / 1000)}:R>`,
			);
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Suas transações",
					lines.length > 0 ? lines.join("\n") : "Nenhuma transação ainda.",
					"-# Página 1/1",
				),
			],
		});
	},
});
