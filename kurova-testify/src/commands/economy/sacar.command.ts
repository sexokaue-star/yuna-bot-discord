import { defineCommand } from "@core/command";
import { getAccount, withdraw } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { coins, economyEmbed, fmt } from "@lib/economy";

export default defineCommand({
	name: "sacar",
	description: "Saca coins do banco para a carteira.",
	category: "economy",
	guildOnly: true,
	options: [{ name: "quantia", description: "Quantos coins sacar.", type: "integer", required: true, min: 1 }],
	async run(interaction) {
		const amount = interaction.options.getInteger("quantia", true);
		const account = await withdraw(interaction.user.id, amount);
		if (!account) {
			const current = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, { content: `-# Você só tem ${fmt(current.bank)} coins no banco.` });
			return;
		}
		await replyAsBuilt(interaction, {
			embeds: [
				economyEmbed(
					"Saque realizado",
					`Você sacou ${coins(amount)} do banco.\nCarteira: ${fmt(account.wallet)} · Banco: ${fmt(account.bank)}`,
					`-# Saldo total: ${fmt(account.wallet + account.bank)} coins`,
				),
			],
		});
	},
});
