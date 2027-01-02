import { randomBytes } from "node:crypto";
import { type AttachmentBuilder, ButtonStyle, MessageFlags } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { fmt } from "@lib/economy/economy.util";

export const ECONOMY_TRANSFER_ID = "economy-transfer";

/**
 * The old yunapay limits (limites.js defaults) at the current scale: minimum 1,
 * maximum 100.000 × 1.000, no fee and no daily cap. The old per-server config has
 * no schema in this base, so the defaults are the limits everywhere.
 */
export const TRANSFER_MINIMO = 1;
export const TRANSFER_MAXIMO = 100_000_000;
export const TRANSFER_TTL_MS = 5 * 60 * 1000;

export interface TransferDraft {
	id: string;
	guildId: string;
	remetenteId: string;
	destinatarioId: string;
	valor: number;
	descricao: string;
	criadoEm: number;
}

export interface CompletedTransfer extends TransferDraft {
	data: number;
	saldoDestino: number;
}

/**
 * Confirmation drafts live in memory exactly as the old rascunhos did: the
 * description does not fit a custom ID, a restart expires every open card, and
 * claiming a draft deletes it before any await so a double click cannot pay
 * twice. Completed transfers are kept for the same window so a second click
 * re-shows the receipt instead of paying again.
 */
const drafts = new Map<string, TransferDraft>();
const completed = new Map<string, CompletedTransfer>();

function pruneTransfers(now: number): void {
	for (const [id, draft] of drafts) {
		if (now - draft.criadoEm > TRANSFER_TTL_MS) drafts.delete(id);
	}
	for (const [id, transfer] of completed) {
		if (now - transfer.data > TRANSFER_TTL_MS) completed.delete(id);
	}
}

export function createTransferDraft(options: Omit<TransferDraft, "id" | "criadoEm">): TransferDraft {
	const now = Date.now();
	pruneTransfers(now);
	let id: string;
	do {
		id = `YP-${now.toString(36).toUpperCase()}-${randomBytes(3).toString("hex").toUpperCase()}`;
	} while (drafts.has(id) || completed.has(id));
	const draft: TransferDraft = { ...options, id, criadoEm: now };
	drafts.set(id, draft);
	return draft;
}

/** Takes the draft out of the map; whoever claims it is the only one who can act on it. */
export function claimTransferDraft(id: string): TransferDraft | null {
	const draft = drafts.get(id) ?? null;
	if (draft !== null) drafts.delete(id);
	return draft;
}

export function completeTransfer(draft: TransferDraft, saldoDestino: number): CompletedTransfer {
	const transfer: CompletedTransfer = { ...draft, data: Date.now(), saldoDestino };
	completed.set(draft.id, transfer);
	return transfer;
}

export function findCompletedTransfer(id: string): CompletedTransfer | null {
	pruneTransfers(Date.now());
	return completed.get(id) ?? null;
}

/** The old BANCO text panel from /depositar and /sacar, the PNG card's fallback. */
export function oldBankPanel(options: {
	operacao: "deposito" | "saque";
	valor: number;
	carteira: number;
	banco: number;
	avatarUrl: string;
}): ContainerMessage {
	const deposito = options.operacao === "deposito";
	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${KV_EMOJIS.cadeado} BANCO\n${KV_EMOJIS.sucesso} ${deposito ? "Depósito" : "Saque"} concluído`,
			options.avatarUrl,
		),
		divider(),
		text(`## 🪙 +${fmt(options.valor)} moedas`),
		text(deposito ? "Depósito realizado com sucesso!" : "Saque realizado com sucesso!"),
		divider(),
		text(
			`${KV_EMOJIS.trabalho} **${fmt(options.carteira)} moedas** Carteira\n${KV_EMOJIS.cadeado} **${fmt(options.banco)} moedas** Banco`,
		),
	];
	return containerMessage(container({ parts }));
}

/** The old bank proof: the PNG alone in a media gallery, no buttons. */
export function buildBankCardMessage(card: AttachmentBuilder) {
	return {
		files: [card],
		components: [gallery(`attachment://${card.name ?? "kurova-bank.png"}`)],
		flags: MessageFlags.IsComponentsV2 as const,
	};
}

function transferButtons(draftId: string, remetenteId: string) {
	return row(
		button({
			id: customId(ECONOMY_TRANSFER_ID, "confirmar", draftId, remetenteId),
			label: "Confirmar transferência",
			emoji: KV_EMOJIS.sucesso,
			style: ButtonStyle.Success,
		}),
		button({
			id: customId(ECONOMY_TRANSFER_ID, "cancelar", draftId, remetenteId),
			label: "Cancelar",
			emoji: KV_EMOJIS.erro,
			style: ButtonStyle.Danger,
		}),
	);
}

/** The old /transferir confirmation: the PNG card with Confirmar/Cancelar under it. */
export function buildTransferConfirmMessage(card: AttachmentBuilder, draft: TransferDraft) {
	return {
		files: [card],
		components: [gallery(`attachment://${card.name ?? "cartao.png"}`), transferButtons(draft.id, draft.remetenteId)],
		flags: MessageFlags.IsComponentsV2 as const,
	};
}

/** The confirmation as a container, only when the PNG card cannot be drawn. */
export function oldTransferPanel(options: {
	draft: TransferDraft;
	saldoAntes: number;
	avatarUrl: string;
}): ContainerMessage {
	const { draft } = options;
	const parts: ContainerPart[] = [
		sectionWithThumbnail(`# ${KV_EMOJIS.carta} Transferência\nConfirme o envio de moedas`, options.avatarUrl),
		divider(),
		text(
			[
				`**De:** <@${draft.remetenteId}>`,
				`**Para:** <@${draft.destinatarioId}>`,
				`**Valor:** ${fmt(draft.valor)} moedas 🪙`,
				...(draft.descricao === "" ? [] : [`**Descrição:** ${draft.descricao}`]),
				`**Saldo:** ${fmt(options.saldoAntes)} → **${fmt(options.saldoAntes - draft.valor)}** moedas`,
			].join("\n"),
		),
		divider(),
		text("-# Só você pode confirmar ou cancelar • O cartão expira em 5 minutos."),
		transferButtons(draft.id, draft.remetenteId),
	];
	return containerMessage(container({ parts }));
}

/** The old receipt message: one line of text over the receipt PNG, in a container. */
export function buildTransferReceiptMessage(texto: string, receipt: AttachmentBuilder) {
	return {
		files: [receipt],
		components: [container({ parts: [text(texto), gallery(`attachment://${receipt.name ?? "recibo.png"}`)] })],
		flags: MessageFlags.IsComponentsV2 as const,
	};
}
