import type { SKRSContext2D } from "@napi-rs/canvas";
import type { AttachmentBuilder } from "discord.js";
import { loadAvatar, toAttachment } from "@lib/canvas/canvas.util";
import { createCanvas } from "@lib/canvas/native.util";
import {
	BRANCO,
	CINZA_ESCURO,
	CINZA_TEXTO,
	drawOldAvatar,
	drawOldCoin,
	drawOldDetailsBox,
	drawOldHeader,
	ensureOldCardFont,
	fitOldText,
	formatOldDateTime,
	loadOldMark,
	OLD_CARD_FONT,
	OLD_CARD_H,
	OLD_CARD_HEADER_H,
	OLD_CARD_W,
	paintOldBackground,
} from "@lib/economy/bankCard.util";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";

/**
 * The old yunapay/recibo.js cards: the pre-payment confirmation card (grey
 * "AGUARDANDO CONFIRMAÇÃO" pill in the default black theme, balances box) and the
 * post-payment receipt (white "✓ CONCLUÍDA" pill, transaction details box), both
 * 1000×680 with the De → Para block and the amount on the right.
 */

export interface OldTransferParty {
	nome: string;
	avatarUrl: string | null;
}

function drawFromTo(
	ctx: SKRSContext2D,
	senderImage: Awaited<ReturnType<typeof loadAvatar>>,
	senderName: string,
	recipientImage: Awaited<ReturnType<typeof loadAvatar>>,
	recipientName: string,
): void {
	let y = OLD_CARD_HEADER_H;
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillText("DE", 56, y + 22);
	ctx.strokeStyle = "#d4d4d4";
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
	ctx.stroke();
	drawOldAvatar(ctx, senderImage, 96, y + 64, 30, senderName);
	const sender = fitOldText(ctx, senderName, 500, 32, 16);
	ctx.fillStyle = BRANCO;
	ctx.fillText(sender.text, 148, y + 75);

	y += 118;
	ctx.fillStyle = "#d4d4d4";
	ctx.font = `700 34px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.fillText("↓", 96, y + 26);

	y += 44;
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "left";
	ctx.fillText("PARA", 56, y + 22);
	ctx.strokeStyle = "#d4d4d4";
	ctx.lineWidth = 3;
	ctx.beginPath();
	ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
	ctx.stroke();
	drawOldAvatar(ctx, recipientImage, 96, y + 64, 30, recipientName);
	const recipient = fitOldText(ctx, recipientName, 780, 32, 16);
	ctx.fillStyle = BRANCO;
	ctx.fillText(recipient.text, 148, y + 75);
}

function drawAmountRight(ctx: SKRSContext2D, label: string, valor: number): void {
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "right";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(label, 944, OLD_CARD_HEADER_H + 44);
	ctx.fillStyle = BRANCO;
	ctx.font = `700 44px ${OLD_CARD_FONT}`;
	ctx.fillText(formatOldCoins(valor), 944 - 44, OLD_CARD_HEADER_H + 96);
	drawOldCoin(ctx, 944 - 16, OLD_CARD_HEADER_H + 96 - 16, 16);
	const name = fitOldText(ctx, "moedas", 420, 24, 14);
	ctx.fillStyle = CINZA_TEXTO;
	ctx.textAlign = "right";
	ctx.fillText(name.text, 944, OLD_CARD_HEADER_H + 132);
}

export interface OldTransferConfirmCardData {
	botAvatarUrl: string | null;
	remetente: OldTransferParty;
	destinatario: OldTransferParty;
	valor: number;
	saldoAntes: number;
	saldoDepois: number;
	id: string;
	expiraMinutos?: number;
}

/** The old gerarCartaoConfirmacao: shown before anything is debited. */
export async function renderTransferConfirmCard(data: OldTransferConfirmCardData): Promise<AttachmentBuilder> {
	ensureOldCardFont();
	const canvas = createCanvas(OLD_CARD_W, OLD_CARD_H);
	const ctx = canvas.getContext("2d");
	paintOldBackground(ctx);

	const mark = (await loadAvatar(data.botAvatarUrl)) ?? (await loadOldMark());
	drawOldHeader(ctx, {
		mark,
		title: "TRANSFERÊNCIA",
		subtitle: "Confirme a transferência",
		pillText: "AGUARDANDO CONFIRMAÇÃO",
		pillColour: "#d4d4d4",
	});

	const [senderImage, recipientImage] = await Promise.all([
		loadAvatar(data.remetente.avatarUrl),
		loadAvatar(data.destinatario.avatarUrl),
	]);
	drawFromTo(ctx, senderImage, data.remetente.nome, recipientImage, data.destinatario.nome);
	drawAmountRight(ctx, "VALOR", data.valor);

	drawOldDetailsBox(ctx, OLD_CARD_HEADER_H + 300, [
		["Saldo anterior", `${formatOldCoins(data.saldoAntes)} moedas`],
		["Saldo após o envio", `${formatOldCoins(data.saldoDepois)} moedas`],
	]);

	ctx.fillStyle = CINZA_ESCURO;
	ctx.font = `700 22px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.fillText(
		`Só você pode confirmar ou cancelar  •  Expira em ${String(data.expiraMinutos ?? 5)} minutos`,
		OLD_CARD_W / 2,
		OLD_CARD_H - 54,
	);
	ctx.fillText(`ID  •  ${data.id}`, OLD_CARD_W / 2, OLD_CARD_H - 24);

	return toAttachment(canvas, `cartao-${data.id}.png`);
}

export interface OldTransferReceiptData {
	guildNome: string;
	botAvatarUrl: string | null;
	remetente: OldTransferParty;
	destinatario: OldTransferParty;
	valor: number;
	descricao?: string;
	data: number;
	id: string;
}

/** The old gerarRecibo: the proof shown after the payment lands. */
export async function renderTransferReceipt(data: OldTransferReceiptData): Promise<AttachmentBuilder> {
	ensureOldCardFont();
	const canvas = createCanvas(OLD_CARD_W, OLD_CARD_H);
	const ctx = canvas.getContext("2d");
	paintOldBackground(ctx);

	const mark = (await loadAvatar(data.botAvatarUrl)) ?? (await loadOldMark());
	drawOldHeader(ctx, {
		mark,
		title: "TRANSFERÊNCIA",
		subtitle: "Comprovante de transferência",
		pillText: "✓ CONCLUÍDA",
		pillColour: "#f5f5f5",
	});

	const [senderImage, recipientImage] = await Promise.all([
		loadAvatar(data.remetente.avatarUrl),
		loadAvatar(data.destinatario.avatarUrl),
	]);
	drawFromTo(ctx, senderImage, data.remetente.nome, recipientImage, data.destinatario.nome);
	drawAmountRight(ctx, "VALOR ENVIADO", data.valor);

	const details: [string, string][] = [
		["ID da transação", data.id],
		["Data e hora", formatOldDateTime(data.data)],
		["Servidor", data.guildNome],
	];
	if (data.descricao !== undefined && data.descricao !== "") details.push(["Descrição", data.descricao]);
	drawOldDetailsBox(ctx, OLD_CARD_HEADER_H + 300, details);

	ctx.fillStyle = CINZA_ESCURO;
	ctx.font = `700 22px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.fillText(`Comprovante  •  ${data.id}`, OLD_CARD_W / 2, OLD_CARD_H - 26);

	return toAttachment(canvas, `recibo-${data.id}.png`);
}
