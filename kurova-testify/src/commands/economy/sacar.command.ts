import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand } from "@core/command";
import { getAccount, withdraw } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import { buildBankCardMessage, fmt, oldBankPanel, renderBankCard } from "@lib/economy";

export default defineCommand({
	name: "sacar",
	description: "Tire moedas do banco para a carteira",
	category: "economy",
	guildOnly: true,
	options: [{ name: "valor", description: "Quanto sacar", type: "integer", required: true, min: 1 }],
	async run(interaction) {
		const valor = interaction.options.getInteger("valor", true);
		const current = await getAccount(interaction.user.id);
		if (current.bank < valor) {
			await replyAsBuilt(interaction, {
				content: `${KV_EMOJIS.erro} Você só tem **${fmt(current.bank)} moedas** no banco.`,
				flags: MessageFlags.Ephemeral,
			});
			return;
		}
		await interaction.deferReply();
		const account = await withdraw(interaction.user.id, valor);
		if (!account) {
			const now = await getAccount(interaction.user.id);
			await replyAsBuilt(interaction, {
				content: `${KV_EMOJIS.erro} Você só tem **${fmt(now.bank)} moedas** no banco.`,
			});
			return;
		}
		try {
			const card = await renderBankCard({
				operacao: "saque",
				valor,
				carteira: account.wallet,
				banco: account.bank,
				botAvatarUrl: interaction.client.user?.displayAvatarURL({ size: 128 }) ?? null,
				usuarioNome: interaction.user.displayName,
			});
			await replyAsBuilt(interaction, buildBankCardMessage(card));
		} catch {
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
		}
	},
});
