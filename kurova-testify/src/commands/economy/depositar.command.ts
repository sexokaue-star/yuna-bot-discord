import { MessageFlags } from "discord.js";
import { defineCommand } from "@core/command";
import { deposit, getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { fmt, oldBankPanel } from "@lib/economy";

export default defineCommand({
	name: "depositar",
	description: "Guarde moedas no banco",
	category: "economy",
	guildOnly: true,
	options: [{ name: "valor", description: "Quanto guardar", type: "integer", required: true, min: 1 }],
	async run(interaction) {
		const valor = interaction.options.getInteger("valor", true);
		const account = await deposit(interaction.user.id, valor);
		if (!account) {
			const current = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, {
				content: `Você só tem **${fmt(current.wallet)} moedas** na carteira.`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}
		await replyAsBuilt(
			interaction,
			oldBankPanel({
				operacao: "deposito",
				valor,
				carteira: account.wallet,
				banco: account.bank,
				avatarUrl: interaction.user.displayAvatarURL({ size: 128 }),
			}),
		);
	},
});
