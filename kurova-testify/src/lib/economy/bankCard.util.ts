import type { Image, SKRSContext2D } from "@napi-rs/canvas";
import type { AttachmentBuilder } from "discord.js";
import { loadAvatar, toAttachment } from "@lib/canvas/canvas.util";
import { createCanvas, globalFonts, loadImage } from "@lib/canvas/native.util";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";
import { OLD_CARD_FONT_WOFF2_BASE64, OLD_KUROVA_MARK_PNG_BASE64 } from "@lib/economy/oldCanvasAssets.constants";

/**
 * The old BANCO card (cartaoBanco.js) and the shared receipt renderer it borrowed
 * from yunapay/recibo.js: 1000×680, black theme, header with the Kurova mark, a
 * state pill, the amount with a drawn coin and the wallet/bank box side by side.
 * Same font and mark assets as the old /saldo card in oldCanvas.util.ts. The old
 * shop themes are not in this base, so every card is the default black one: white
 * pill, grey coin and icons, no colour.
 */

export const OLD_CARD_FONT = '"Kurova Old", "DejaVu Sans", sans-serif';
export const OLD_CARD_W = 1000;
export const OLD_CARD_H = 680;
export const OLD_CARD_HEADER_H = 130;
export const CINZA_TEXTO = "#a3a3a3";
export const CINZA_ESCURO = "#737373";
export const BRANCO = "#ffffff";
const ACENTO = "#d4d4d4";

let fontRegistered = false;
let markPromise: Promise<Image | null> | null = null;

export function ensureOldCardFont(): void {
	if (fontRegistered) return;
	fontRegistered = true;
	try {
		globalFonts().register(Buffer.from(OLD_CARD_FONT_WOFF2_BASE64, "base64"), "Kurova Old");
	} catch {
		// The host font named in OLD_CARD_FONT takes over.
	}
}

export function loadOldMark(): Promise<Image | null> {
	markPromise ??= loadImage(Buffer.from(OLD_KUROVA_MARK_PNG_BASE64, "base64")).catch(() => null);
	return markPromise;
}

export function rr(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number): void {
	ctx.beginPath();
	ctx.moveTo(x + r, y);
	ctx.lineTo(x + w - r, y);
	ctx.arcTo(x + w, y, x + w, y + r, r);
	ctx.lineTo(x + w, y + h - r);
	ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
	ctx.lineTo(x + r, y + h);
	ctx.arcTo(x, y + h, x, y + h - r, r);
	ctx.lineTo(x, y + r);
	ctx.arcTo(x, y, x + r, y, r);
	ctx.closePath();
}

/** The old caberTexto: shrink the font, then truncate with an ellipsis, never wider than maxWidth. */
export function fitOldText(
	ctx: SKRSContext2D,
	text: string,
	maxWidth: number,
	size: number,
	minimum = 12,
): { text: string; size: number } {
	let current = size;
	let fitted = String(text);
	ctx.font = `700 ${current}px ${OLD_CARD_FONT}`;
	while (current > minimum && ctx.measureText(fitted).width > maxWidth) {
		current -= 2;
		ctx.font = `700 ${current}px ${OLD_CARD_FONT}`;
	}
	if (ctx.measureText(fitted).width > maxWidth) {
		while (fitted.length > 0 && ctx.measureText(`${fitted}…`).width > maxWidth) {
			fitted = fitted.slice(0, -1);
		}
		fitted = `${fitted}…`;
	}
	ctx.font = `700 ${current}px ${OLD_CARD_FONT}`;
	return { text: fitted, size: current };
}

export function drawOldAvatar(
	ctx: SKRSContext2D,
	image: Image | null,
	cx: number,
	cy: number,
	r: number,
	name: string,
): void {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.clip();
	if (image !== null) {
		ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
	} else {
		ctx.fillStyle = "#262626";
		ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
		ctx.fillStyle = BRANCO;
		ctx.font = `700 ${Math.round(r)}px ${OLD_CARD_FONT}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText((name[0] ?? "?").toUpperCase(), cx, cy + Math.round(r * 0.04));
	}
	ctx.restore();
}

/** The drawn grey coin: the card font has no coin glyph, so it is never fillText. */
export function drawOldCoin(ctx: SKRSContext2D, cx: number, cy: number, r: number): void {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.fillStyle = "#d4d4d4";
	ctx.fill();
	ctx.lineWidth = Math.max(2, r * 0.12);
	ctx.strokeStyle = "#737373";
	ctx.stroke();
	ctx.beginPath();
	ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
	ctx.strokeStyle = "rgba(115, 115, 115, 0.7)";
	ctx.lineWidth = Math.max(1.5, r * 0.08);
	ctx.stroke();
	ctx.fillStyle = "#404040";
	ctx.font = `700 ${Math.round(r * 0.95)}px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("K", cx, cy + r * 0.04);
	ctx.restore();
}

export function formatOldDateTime(ts: number): string {
	return new Intl.DateTimeFormat("pt-BR", {
		timeZone: "America/Recife",
		day: "2-digit",
		month: "2-digit",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).format(new Date(ts));
}

/** The old pintarFundo in the default theme: flat black, thin neutral frame. */
export function paintOldBackground(ctx: SKRSContext2D, w = OLD_CARD_W, h = OLD_CARD_H): void {
	ctx.fillStyle = "#000000";
	ctx.fillRect(0, 0, w, h);
	ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
	ctx.lineWidth = 3;
	rr(ctx, 10, 10, w - 20, h - 20, 36);
	ctx.stroke();
}

/** The old desenharCabecalho: mark, title, subtitle and the state pill on the right. */
export function drawOldHeader(
	ctx: SKRSContext2D,
	options: { mark: Image | null; title: string; subtitle: string; pillText: string; pillColour: string },
): void {
	let titleX = 56;
	if (options.mark !== null) {
		drawOldAvatar(ctx, options.mark, 74, 64, 30, "K");
		titleX = 120;
	}
	ctx.font = `700 26px ${OLD_CARD_FONT}`;
	const pillWidth = ctx.measureText(options.pillText).width + 44;
	const title = fitOldText(ctx, options.title, OLD_CARD_W - 56 - pillWidth - titleX - 20, 40, 24);
	ctx.fillStyle = BRANCO;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(title.text, titleX, 60);
	const subtitle = fitOldText(ctx, options.subtitle, OLD_CARD_W - 56 - pillWidth - titleX - 20, 24, 14);
	ctx.fillStyle = CINZA_TEXTO;
	ctx.textAlign = "left";
	ctx.fillText(subtitle.text, titleX, 98);
	ctx.fillStyle = options.pillColour;
	rr(ctx, OLD_CARD_W - 56 - pillWidth, 36, pillWidth, 54, 27);
	ctx.fill();
	ctx.fillStyle = "#000000";
	ctx.font = `700 26px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.fillText(options.pillText, OLD_CARD_W - 56 - pillWidth / 2, 73);
}

/** The old desenharCaixaDetalhes: label left, value right, one row per detail. */
export function drawOldDetailsBox(
	ctx: SKRSContext2D,
	boxY: number,
	details: readonly (readonly [string, string])[],
): void {
	ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
	rr(ctx, 48, boxY, 904, 150, 24);
	ctx.fill();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
	ctx.lineWidth = 2;
	rr(ctx, 48, boxY, 904, 150, 24);
	ctx.stroke();
	details.forEach(([label, value], i) => {
		const ly = boxY + 36 + i * 34;
		ctx.fillStyle = CINZA_TEXTO;
		ctx.font = `700 22px ${OLD_CARD_FONT}`;
		ctx.textAlign = "left";
		ctx.textBaseline = "alphabetic";
		ctx.fillText(label, 76, ly);
		const labelWidth = ctx.measureText(label).width;
		const fitted = fitOldText(ctx, value, 924 - 76 - labelWidth - 28, 22, 13);
		ctx.fillStyle = BRANCO;
		ctx.textAlign = "right";
		ctx.fillText(fitted.text, 924, ly);
	});
}

function drawWalletIcon(ctx: SKRSContext2D, cx: number, cy: number, s: number): void {
	const w = s;
	const h = s * 0.68;
	const x = cx - w / 2;
	const y = cy - h / 2;
	ctx.save();
	ctx.fillStyle = ACENTO;
	rr(ctx, x, y, w, h, Math.round(s * 0.12));
	ctx.fill();
	ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
	ctx.lineWidth = 2;
	rr(ctx, x, y, w, h, Math.round(s * 0.12));
	ctx.stroke();
	ctx.fillStyle = "#404040";
	rr(ctx, x + 3, y + 3, w - 6, h * 0.3, Math.round(s * 0.06));
	ctx.fill();
	ctx.fillStyle = "#d4d4d4";
	rr(ctx, x + w * 0.5, y + h * 0.22, w * 0.44, h * 0.52, Math.round(s * 0.07));
	ctx.fill();
	ctx.beginPath();
	ctx.arc(x + w * 0.72, y + h * 0.48, Math.max(4, s * 0.08), 0, Math.PI * 2);
	ctx.fillStyle = "#d4d4d4";
	ctx.fill();
	ctx.strokeStyle = "#737373";
	ctx.lineWidth = 1.5;
	ctx.stroke();
	ctx.restore();
}

function drawBankIcon(ctx: SKRSContext2D, cx: number, cy: number, s: number): void {
	const w = s;
	const top = cy - s * 0.5;
	const base = cy + s * 0.42;
	ctx.save();
	ctx.fillStyle = ACENTO;
	ctx.beginPath();
	ctx.moveTo(cx - w / 2, top + s * 0.22);
	ctx.lineTo(cx, top);
	ctx.lineTo(cx + w / 2, top + s * 0.22);
	ctx.closePath();
	ctx.fill();
	const colW = Math.max(4, s * 0.11);
	const colH = s * 0.34;
	const colY = top + s * 0.26;
	for (const k of [-1, 0, 1]) {
		ctx.fillRect(cx + k * s * 0.32 - colW / 2, colY, colW, colH);
	}
	ctx.fillRect(cx - w / 2, base - s * 0.08, w, s * 0.08);
	ctx.beginPath();
	ctx.arc(cx, top + s * 0.13, Math.max(3, s * 0.06), 0, Math.PI * 2);
	ctx.fillStyle = "#d4d4d4";
	ctx.fill();
	ctx.restore();
}

function drawBalanceColumn(
	ctx: SKRSContext2D,
	cx: number,
	icon: "carteira" | "banco",
	label: string,
	value: number,
	topY: number,
): void {
	if (icon === "carteira") drawWalletIcon(ctx, cx, topY + 26, 52);
	else drawBankIcon(ctx, cx, topY + 26, 52);
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(label, cx, topY + 92);
	const fitted = fitOldText(ctx, `${formatOldCoins(value)} moedas`, 380, 36, 16);
	ctx.fillStyle = BRANCO;
	ctx.fillText(fitted.text, cx, topY + 140);
}

const OPERATIONS = {
	saque: { subtitle: "Saque concluído", amountLabel: "VALOR SACADO", success: "Saque realizado com sucesso!" },
	deposito: {
		subtitle: "Depósito concluído",
		amountLabel: "VALOR DEPOSITADO",
		success: "Depósito realizado com sucesso!",
	},
} as const;

export interface OldBankCardData {
	operacao: "saque" | "deposito";
	valor: number;
	carteira: number;
	banco: number;
	/** The bot's avatar, as the old header art; the bundled mark is the fallback. */
	botAvatarUrl: string | null;
	usuarioNome: string;
	data?: number;
}

/** The old gerarCartaoBanco: the /depositar and /sacar proof card, 1000×680. */
export async function renderBankCard(data: OldBankCardData): Promise<AttachmentBuilder> {
	ensureOldCardFont();
	const op = OPERATIONS[data.operacao];
	const canvas = createCanvas(OLD_CARD_W, OLD_CARD_H);
	const ctx = canvas.getContext("2d");
	paintOldBackground(ctx);

	const mark = (await loadAvatar(data.botAvatarUrl)) ?? (await loadOldMark());
	drawOldHeader(ctx, {
		mark,
		title: "BANCO",
		subtitle: op.subtitle,
		pillText: "✓ CONCLUÍDO",
		pillColour: "#f5f5f5",
	});

	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(op.amountLabel, OLD_CARD_W / 2, 186);

	const amountText = `+${formatOldCoins(data.valor)}`;
	const amount = fitOldText(ctx, amountText, 560, 72, 28);
	ctx.font = `700 ${amount.size}px ${OLD_CARD_FONT}`;
	const numberWidth = ctx.measureText(amountText).width;
	const nameSize = Math.round(amount.size * 0.55);
	const name = fitOldText(ctx, " moedas", 340, nameSize, 16);
	ctx.font = `700 ${name.size}px ${OLD_CARD_FONT}`;
	const nameWidth = ctx.measureText(name.text).width;
	const totalWidth = 52 + 14 + numberWidth + nameWidth;
	let x = OLD_CARD_W / 2 - totalWidth / 2;
	drawOldCoin(ctx, x + 26, 252, 26);
	x += 52 + 14;
	ctx.fillStyle = BRANCO;
	ctx.font = `700 ${amount.size}px ${OLD_CARD_FONT}`;
	ctx.textAlign = "left";
	ctx.fillText(amountText, x, 274);
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 ${name.size}px ${OLD_CARD_FONT}`;
	ctx.fillText(name.text, x + numberWidth, 274);

	ctx.fillStyle = BRANCO;
	ctx.font = `700 26px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	ctx.fillText(op.success, OLD_CARD_W / 2, 330);

	const boxY = 378;
	const boxH = 178;
	ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
	rr(ctx, 48, boxY, 904, boxH, 24);
	ctx.fill();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
	ctx.lineWidth = 2;
	rr(ctx, 48, boxY, 904, boxH, 24);
	ctx.stroke();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(OLD_CARD_W / 2, boxY + 22);
	ctx.lineTo(OLD_CARD_W / 2, boxY + boxH - 22);
	ctx.stroke();
	drawBalanceColumn(ctx, 48 + 904 / 4, "carteira", "CARTEIRA", data.carteira, boxY + 14);
	drawBalanceColumn(ctx, 48 + (904 * 3) / 4, "banco", "BANCO", data.banco, boxY + 14);

	ctx.fillStyle = CINZA_ESCURO;
	ctx.font = `700 20px ${OLD_CARD_FONT}`;
	ctx.textAlign = "center";
	const footer = fitOldText(ctx, `${data.usuarioNome}  •  ${formatOldDateTime(data.data ?? Date.now())}`, 880, 20, 13);
	ctx.fillText(footer.text, OLD_CARD_W / 2, OLD_CARD_H - 26);

	return toAttachment(canvas, `kurova-bank-${data.operacao}.png`);
}
