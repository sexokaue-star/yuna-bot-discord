import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { getAccount, withdraw } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { fmt, oldBankPanel } from "@lib/economy";

export default defineCommand({
	name: "sacar",
	description: "Tire moedas do banco para a carteira",
	category: "economy",
	guildOnly: true,
	options: [{ name: "valor", description: "Quanto sacar", type: "integer", required: true, min: 1 }],
	async run(interaction) {
		const valor = interaction.options.getInteger("valor", true);
		const account = await withdraw(interaction.user.id, valor);
		if (!account) {
			const current = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, {
				content: `Você só tem **${fmt(current.bank)} moedas** no banco.`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}
		await replyAsBuilt(
			interaction,
			oldBankPanel({
				operacao: "saque",
				valor,
				carteira: account.wallet,
				banco: account.bank,
				avatarUrl: interaction.user.displayAvatarURL({ size: 128 }),
			}),
		);
	},
});
