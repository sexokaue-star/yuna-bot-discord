import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { defineCommand, inGuild } from "@core/command";
import { getAccount } from "@database/repositories/economyRepository";
import { replyAsBuilt } from "@lib/discord";
import {
	buildTransferConfirmMessage,
	createTransferDraft,
	fmt,
	oldTransferPanel,
	renderTransferConfirmCard,
	TRANSFER_MAXIMO,
	TRANSFER_MINIMO,
	TRANSFER_TTL_MS,
} from "@lib/economy";

export default defineCommand({
	name: "transferir",
	description: "Envie moedas para outro usuário",
	category: "economy",
	guildOnly: true,
	options: [
		{ name: "usuario", description: "Para quem enviar", type: "user", required: true },
		{ name: "valor", description: "Quanto enviar", type: "integer", required: true, min: 1 },
		{ name: "descricao", description: "Descrição da transferência (opcional)", type: "string", maxLength: 200 },
	],
	async run(interaction) {
		const guild = inGuild(interaction);
		const destino = interaction.options.getUser("usuario", true);
		const valor = interaction.options.getInteger("valor", true);
		const descricao = interaction.options.getString("descricao") ?? "";
		const aviso = async (content: string) =>
			replyAsBuilt(interaction, { content: `${KV_EMOJIS.erro} ${content}`, flags: MessageFlags.Ephemeral });
		if (destino.id === interaction.user.id) return aviso("Você não pode transferir para você mesmo.");
		if (destino.bot) return aviso("Não é possível transferir para um bot.");
		const membro = await guild.members.fetch(destino.id).catch(() => null);
		if (!membro) return aviso("Essa pessoa não está neste servidor.");
		if (valor < TRANSFER_MINIMO) {
			return aviso(`O valor mínimo por transferência neste servidor é **${fmt(TRANSFER_MINIMO)} moedas**.`);
		}
		if (valor > TRANSFER_MAXIMO) {
			return aviso(`O valor máximo por transferência neste servidor é **${fmt(TRANSFER_MAXIMO)} moedas**.`);
		}
		const account = await getAccount(interaction.user.id);
		if (account.wallet < valor) {
			return aviso(`Saldo insuficiente: você tem **${fmt(account.wallet)} moedas**.`);
		}
		const draft = createTransferDraft({
			guildId: guild.id,
			remetenteId: interaction.user.id,
			destinatarioId: destino.id,
			valor,
			descricao,
		});
		await interaction.deferReply({ flags: MessageFlags.Ephemeral });
		try {
			const card = await renderTransferConfirmCard({
				botAvatarUrl: interaction.client.user?.displayAvatarURL({ size: 128 }) ?? null,
				remetente: {
					nome: interaction.user.displayName,
					avatarUrl: interaction.user.displayAvatarURL({ size: 128 }),
				},
				destinatario: { nome: membro.displayName, avatarUrl: destino.displayAvatarURL({ size: 128 }) },
				valor,
				saldoAntes: account.wallet,
				saldoDepois: account.wallet - valor,
				id: draft.id,
				expiraMinutos: Math.round(TRANSFER_TTL_MS / 60000),
			});
			await replyAsBuilt(interaction, buildTransferConfirmMessage(card, draft));
		} catch {
			const panel = oldTransferPanel({
				draft,
				saldoAntes: account.wallet,
				avatarUrl: interaction.user.displayAvatarURL({ size: 128 }),
			});
			await replyAsBuilt(interaction, { ...panel, flags: panel.flags | MessageFlags.Ephemeral });
		}
	},
});
