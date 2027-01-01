import { defineCommand } from "@core/command";
import { deposit, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "depositar",
	description: "Deposita coins da carteira no banco.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "quantia", description: "Quantos coins depositar.", type: "integer", required: true, min: 1 }],
	async run(interaction) {
		const amount = interaction.options.getInteger("quantia", true);
		const account = await deposit(interaction.user.id, amount);
		if (!account) {
			const current = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, {
				content: `-# Você só tem ${fmt(current.wallet)} coins na carteira.`,
			});
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Depósito realizado",
					`Você depositou ${coins(amount)} no banco.\nCarteira: ${fmt(account.wallet)} · Banco: ${fmt(account.bank)}`,
					`-# Saldo total: ${fmt(account.wallet + account.bank)} coins`,
				),
			],
		});
	},
});
