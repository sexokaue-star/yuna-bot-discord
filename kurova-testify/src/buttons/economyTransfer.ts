import { MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { type ComponentInteraction, defineButton } from "@core/button";
import { credit, debitWallet, getAccount } from "@database/repositories/economyRepository";
import { container, containerMessage, text } from "@lib/discord";
import {
	buildTransferReceiptMessage,
	claimTransferDraft,
	completeTransfer,
	type CompletedTransfer,
	ECONOMY_TRANSFER_ID,
	findCompletedTransfer,
	fmt,
	renderTransferReceipt,
	TRANSFER_MAXIMO,
	TRANSFER_MINIMO,
	TRANSFER_TTL_MS,
} from "@lib/economy";

const note = (content: string) => containerMessage(container({ parts: [text(content)] }));

async function showReceipt(
	interaction: ComponentInteraction,
	transfer: CompletedTransfer,
	texto: string,
): Promise<void> {
	try {
		const guild = interaction.guild ?? (await interaction.client.guilds.fetch(transfer.guildId).catch(() => null));
		const [remetente, destinatario] = await Promise.all([
			interaction.client.users.fetch(transfer.remetenteId).catch(() => null),
			interaction.client.users.fetch(transfer.destinatarioId).catch(() => null),
		]);
		const receipt = await renderTransferReceipt({
			guildNome: guild?.name ?? transfer.guildId,
			botAvatarUrl: interaction.client.user.displayAvatarURL({ size: 128 }),
			remetente: {
				nome: remetente?.displayName ?? transfer.remetenteId,
				avatarUrl: remetente?.displayAvatarURL({ size: 128 }) ?? null,
			},
			destinatario: {
				nome: destinatario?.displayName ?? transfer.destinatarioId,
				avatarUrl: destinatario?.displayAvatarURL({ size: 128 }) ?? null,
			},
			valor: transfer.valor,
			descricao: transfer.descricao,
			data: transfer.data,
			id: transfer.id,
		});
		await interaction.editReply(buildTransferReceiptMessage(texto, receipt));
	} catch {
		await interaction
			.editReply(
				note(
					`${texto}\n-# ID da transação: ${transfer.id} • Valor: ${fmt(transfer.valor)} moedas para <@${transfer.destinatarioId}>`,
				),
			)
			.catch(() => null);
	}
}

async function notifyRecipient(interaction: ComponentInteraction, transfer: CompletedTransfer): Promise<void> {
	const texto = `${KV_EMOJIS.grafico} **Transferência:** <@${transfer.remetenteId}> te enviou **${fmt(transfer.valor)} moedas**! Seu saldo agora é **${fmt(transfer.saldoDestino)} moedas**.`;
	try {
		const user = await interaction.client.users.fetch(transfer.destinatarioId);
		await user.send(texto);
	} catch {
		if (interaction.channel?.isSendable()) {
			await interaction.channel
				.send(`<@${transfer.destinatarioId}> você recebeu uma transferência — veja no /extrato.`)
				.catch(() => null);
		}
	}
}

export default defineButton({
	id: ECONOMY_TRANSFER_ID,
	ownerOnly: true,
	async run(interaction, context) {
		if (!interaction.isButton()) return;
		const draftId = context.args[0] ?? "";

		if (context.action === "cancelar") {
			const draft = claimTransferDraft(draftId);
			if (draft === null) {
				const done = findCompletedTransfer(draftId);
				await interaction.reply({
					content:
						done === null
							? `${KV_EMOJIS.erro} Esta confirmação já expirou.`
							: `${KV_EMOJIS.erro} Esta transferência já foi concluída e não pode mais ser cancelada.`,
					flags: MessageFlags.Ephemeral,
				});
				return;
			}
			await interaction.update(note("Transferência cancelada."));
			return;
		}

		if (context.action !== "confirmar") return;
		const draft = claimTransferDraft(draftId);
		if (draft === null) {
			const done = findCompletedTransfer(draftId);
			if (done === null) {
				await interaction.reply({
					content: `${KV_EMOJIS.erro} Esta confirmação expirou. Faça a transferência novamente com o /transferir.`,
					flags: MessageFlags.Ephemeral,
				});
				return;
			}
			await interaction.deferUpdate().catch(() => null);
			await showReceipt(interaction, done, `${KV_EMOJIS.sucesso} Transferência já concluída!`);
			return;
		}
		await interaction.deferUpdate().catch(() => null);
		if (Date.now() - draft.criadoEm > TRANSFER_TTL_MS) {
			await interaction
				.editReply(note(`${KV_EMOJIS.erro} Essa confirmação expirou. Faz a transferência de novo com /transferir.`))
				.catch(() => null);
			return;
		}
		if (draft.valor < TRANSFER_MINIMO || draft.valor > TRANSFER_MAXIMO) {
			const limite = draft.valor < TRANSFER_MINIMO ? TRANSFER_MINIMO : TRANSFER_MAXIMO;
			const lado = draft.valor < TRANSFER_MINIMO ? "mínimo" : "máximo";
			await interaction
				.editReply(
					note(`${KV_EMOJIS.erro} O valor ${lado} por transferência neste servidor é **${fmt(limite)} moedas**.`),
				)
				.catch(() => null);
			return;
		}
		const debited = await debitWallet(draft.remetenteId, draft.valor, "/transferir");
		if (debited === null) {
			const atual = await getAccount(draft.remetenteId);
			await interaction
				.editReply(note(`${KV_EMOJIS.erro} Saldo insuficiente: você tem **${fmt(atual.wallet)} moedas**.`))
				.catch(() => null);
			return;
		}
		const credited = await credit(draft.destinatarioId, draft.valor, "/transferir");
		const transfer = completeTransfer(draft, credited.wallet);
		await showReceipt(interaction, transfer, `${KV_EMOJIS.sucesso} Transferência concluída!`);
		await notifyRecipient(interaction, transfer);
	},
});
