import type { Image, SKRSContext2D } from "@napi-rs/canvas";
import type { AttachmentBuilder } from "discord.js";
import { loadAvatar, toAttachment } from "@lib/canvas/canvas.util";
import { createCanvas, globalFonts, loadImage } from "@lib/canvas/native.util";
import { OLD_CARD_FONT_WOFF2_BASE64, OLD_KUROVA_MARK_PNG_BASE64 } from "@lib/economy/oldCanvasAssets.constants";

const FONT = '"Kurova Old", "DejaVu Sans", sans-serif';
const CINZA_TEXTO = "#a3a3a3";
const CINZA_ESCURO = "#737373";
const BRANCO = "#ffffff";
const FUNDO = "#000000";
const ACENTO = "#d4d4d4";

let fontRegistered = false;
let markPromise: Promise<Image | null> | null = null;

function ensureFont(): void {
	if (fontRegistered) return;
	fontRegistered = true;
	try {
		globalFonts().register(Buffer.from(OLD_CARD_FONT_WOFF2_BASE64, "base64"), "Kurova Old");
	} catch {
		// The host font named in FONT takes over.
	}
}

function loadMark(): Promise<Image | null> {
	markPromise ??= loadImage(Buffer.from(OLD_KUROVA_MARK_PNG_BASE64, "base64")).catch(() => null);
	return markPromise;
}

/** The old economy abbreviation: 1350 becomes 1.35K, 1934785 becomes 1.93M. */
export function formatOldCoins(value: number): string {
	if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(2)}B`;
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
	if (value >= 1000) return `${(value / 1000).toFixed(2)}K`;
	return String(value);
}

function formatOldValue(value: number): string {
	const formatted = formatOldCoins(value);
	return formatted === String(value) ? formatted : `${formatted} (${value})`;
}

function rr(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, r: number): void {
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

function fitText(
	ctx: SKRSContext2D,
	text: string,
	maxWidth: number,
	size: number,
	minimum = 12,
): { text: string; size: number } {
	let current = size;
	let fitted = String(text);
	ctx.font = `700 ${current}px ${FONT}`;
	while (current > minimum && ctx.measureText(fitted).width > maxWidth) {
		current -= 2;
		ctx.font = `700 ${current}px ${FONT}`;
	}
	if (ctx.measureText(fitted).width > maxWidth) {
		while (fitted.length > 0 && ctx.measureText(`${fitted}…`).width > maxWidth) {
			fitted = fitted.slice(0, -1);
		}
		fitted = `${fitted}…`;
	}
	ctx.font = `700 ${current}px ${FONT}`;
	return { text: fitted, size: current };
}

function drawAvatar(
	ctx: SKRSContext2D,
	image: Image | null,
	cx: number,
	cy: number,
	r: number,
	name: string,
	background = "#262626",
): void {
	ctx.save();
	ctx.beginPath();
	ctx.arc(cx, cy, r, 0, Math.PI * 2);
	ctx.clip();
	if (image !== null) {
		ctx.drawImage(image, cx - r, cy - r, r * 2, r * 2);
	} else {
		ctx.fillStyle = background;
		ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
		ctx.fillStyle = BRANCO;
		ctx.font = `700 ${Math.round(r)}px ${FONT}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "middle";
		ctx.fillText((name[0] ?? "?").toUpperCase(), cx, cy + Math.round(r * 0.04));
	}
	ctx.restore();
}

function drawCoin(ctx: SKRSContext2D, cx: number, cy: number, r: number): void {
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
	ctx.font = `700 ${Math.round(r * 0.95)}px ${FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText("K", cx, cy + r * 0.04);
	ctx.restore();
}

function spacedText(ctx: SKRSContext2D, text: string, x: number, y: number, spacing: number): number {
	let cx = x;
	for (const letter of text) {
		ctx.fillText(letter, cx, y);
		cx += ctx.measureText(letter).width + spacing;
	}
	return cx - x - spacing;
}

function spacedWidth(ctx: SKRSContext2D, text: string, spacing: number): number {
	let total = 0;
	for (const letter of text) total += ctx.measureText(letter).width + spacing;
	return total - spacing;
}

function drawChip(ctx: SKRSContext2D, x: number, y: number, w: number, h: number, colour: string): void {
	ctx.save();
	ctx.strokeStyle = colour;
	ctx.lineWidth = 3;
	rr(ctx, x, y, w, h, 14);
	ctx.stroke();
	const cw = w * 0.36;
	const ch = h * 0.52;
	rr(ctx, x + (w - cw) / 2, y + (h - ch) / 2, cw, ch, 10);
	ctx.stroke();
	ctx.beginPath();
	ctx.moveTo(x, y + h / 2);
	ctx.lineTo(x + (w - cw) / 2, y + h / 2);
	ctx.moveTo(x + (w + cw) / 2, y + h / 2);
	ctx.lineTo(x + w, y + h / 2);
	ctx.stroke();
	ctx.restore();
}

function drawContactless(ctx: SKRSContext2D, cx: number, cy: number, colour: string): void {
	ctx.save();
	ctx.strokeStyle = colour;
	ctx.lineCap = "round";
	for (const [r, lineWidth] of [
		[16, 5],
		[30, 5],
		[44, 5],
	] as const) {
		ctx.lineWidth = lineWidth;
		ctx.beginPath();
		ctx.arc(cx, cy, r, -Math.PI / 3.2, Math.PI / 3.2);
		ctx.stroke();
	}
	ctx.restore();
}

export interface OldSaldoCardData {
	username: string;
	avatarUrl: string;
	wallet: number;
	bank: number;
	now?: Date;
}

/** The old /saldo black bank card, 1000×680, in the default black theme. */
export async function renderSaldoCard(data: OldSaldoCardData): Promise<AttachmentBuilder> {
	ensureFont();
	const width = 1000;
	const height = 680;
	const total = data.wallet + data.bank;
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	ctx.fillStyle = "#000000";
	ctx.fillRect(0, 0, width, height);
	const cx0 = 40;
	const cy0 = 40;
	const cw = width - 80;
	const ch = height - 80;
	const radius = 44;

	const gradient = ctx.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch);
	gradient.addColorStop(0, "#161616");
	gradient.addColorStop(0.55, "#0a0a0a");
	gradient.addColorStop(1, "#000000");
	rr(ctx, cx0, cy0, cw, ch, radius);
	ctx.fillStyle = gradient;
	ctx.fill();

	const mark = await loadMark();
	ctx.save();
	rr(ctx, cx0, cy0, cw, ch, radius);
	ctx.clip();
	if (mark !== null) {
		ctx.globalCompositeOperation = "screen";
		ctx.globalAlpha = 0.1;
		const crop = mark.width * 0.12;
		ctx.drawImage(mark, crop, crop, mark.width - 2 * crop, mark.height - 2 * crop, cx0 + cw - 430, cy0 + 130, 470, 470);
		ctx.globalAlpha = 1;
		ctx.globalCompositeOperation = "source-over";
	}
	ctx.restore();

	ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
	ctx.lineWidth = 2;
	rr(ctx, cx0, cy0, cw, ch, radius);
	ctx.stroke();

	const px = cx0 + 56;
	const rightX = cx0 + cw - 56;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";

	ctx.fillStyle = BRANCO;
	ctx.font = `700 44px ${FONT}`;
	spacedText(ctx, "KUROVA", px, cy0 + 84, 14);
	ctx.fillStyle = CINZA_TEXTO;
	let subtitleSize = 26;
	ctx.font = `700 ${subtitleSize}px ${FONT}`;
	while (subtitleSize > 15 && spacedWidth(ctx, "SALDO", 10) > 520) {
		subtitleSize -= 2;
		ctx.font = `700 ${subtitleSize}px ${FONT}`;
	}
	spacedText(ctx, "SALDO", px, cy0 + 128, 10);

	if (mark !== null) {
		ctx.save();
		ctx.globalCompositeOperation = "screen";
		const crop = mark.width * 0.12;
		ctx.drawImage(mark, crop, crop, mark.width - 2 * crop, mark.height - 2 * crop, rightX - 104, cy0 + 34, 104, 104);
		ctx.restore();
	}
	ctx.fillStyle = CINZA_ESCURO;
	ctx.font = `700 17px ${FONT}`;
	ctx.textAlign = "right";
	ctx.fillText(
		new Intl.DateTimeFormat("pt-BR", {
			timeZone: "America/Recife",
			day: "2-digit",
			month: "2-digit",
			year: "numeric",
			hour: "2-digit",
			minute: "2-digit",
		}).format(data.now ?? new Date()),
		rightX,
		cy0 + 168,
	);
	ctx.textAlign = "left";

	drawChip(ctx, px, cy0 + 176, 118, 86, "rgba(255, 255, 255, 0.55)");
	drawContactless(ctx, px + 176, cy0 + 219, "rgba(255, 255, 255, 0.55)");

	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 26px ${FONT}`;
	spacedText(ctx, "SALDO TOTAL", px, cy0 + 348, 10);
	const totalFormatted = formatOldCoins(total);
	const raw = totalFormatted === String(total) ? "" : `(${total} moedas)`;
	let totalSize = 118;
	const available = rightX - px;
	for (;;) {
		ctx.font = `700 ${totalSize}px ${FONT}`;
		const totalWidth = ctx.measureText(totalFormatted).width;
		let rawWidth = 0;
		if (raw !== "") {
			ctx.font = `700 34px ${FONT}`;
			rawWidth = 22 + ctx.measureText(raw).width;
		}
		if (totalWidth + rawWidth <= available || totalSize <= 48) break;
		totalSize -= 6;
	}
	ctx.fillStyle = BRANCO;
	ctx.font = `700 ${totalSize}px ${FONT}`;
	ctx.fillText(totalFormatted, px, cy0 + 452);
	if (raw !== "") {
		const totalWidth = ctx.measureText(totalFormatted).width;
		ctx.fillStyle = CINZA_TEXTO;
		ctx.font = `700 34px ${FONT}`;
		ctx.fillText(raw, px + totalWidth + 22, cy0 + 452);
	}

	const dividerY = cy0 + 488;
	ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
	ctx.lineWidth = 2;
	ctx.beginPath();
	ctx.moveTo(px, dividerY);
	ctx.lineTo(rightX, dividerY);
	ctx.stroke();

	const columns = [
		{ label: "TITULAR", x: px, width: 300 },
		{ label: "CARTEIRA", x: px + 330, width: 250 },
		{ label: "BANCO", x: px + 610, width: rightX - (px + 610) },
	] as const;
	ctx.fillStyle = CINZA_TEXTO;
	ctx.font = `700 22px ${FONT}`;
	for (const column of columns) spacedText(ctx, column.label, column.x, dividerY + 44, 6);

	const valueY = dividerY + 92;
	const avatar = await loadAvatar(data.avatarUrl);
	drawAvatar(ctx, avatar, px + 20, valueY - 14, 20, data.username);
	const holder = fitText(ctx, data.username.toUpperCase(), columns[0].width - 54, 34, 16);
	ctx.fillStyle = BRANCO;
	ctx.font = `700 ${holder.size}px ${FONT}`;
	ctx.fillText(holder.text, px + 54, valueY);

	for (const [column, value] of [
		[columns[1], data.wallet],
		[columns[2], data.bank],
	] as const) {
		const fitted = fitText(ctx, formatOldValue(value), column.width, 34, 16);
		ctx.fillStyle = BRANCO;
		ctx.font = `700 ${fitted.size}px ${FONT}`;
		ctx.fillText(fitted.text, column.x, valueY);
	}

	return toAttachment(canvas, "saldo.png");
}

export interface OldTopRow {
	position: number;
	name: string;
	avatarUrl: string | null;
	wallet: number;
}

export interface OldTopCardData {
	guildName: string;
	rows: OldTopRow[];
	page: number;
	totalPages: number;
	total: number;
}

const MEDALS_MONO = [
	{ colour: "#f5f5f5", background: "rgba(255, 255, 255, 0.12)", border: "rgba(255, 255, 255, 0.45)" },
	{ colour: "#a3a3a3", background: "rgba(163, 163, 163, 0.10)", border: "rgba(163, 163, 163, 0.45)" },
	{ colour: "#737373", background: "rgba(115, 115, 115, 0.10)", border: "rgba(115, 115, 115, 0.40)" },
] as const;

/** The old /top image: podium for the first three, compact rows after, 1000 wide. */
export async function renderTopCard(data: OldTopCardData): Promise<AttachmentBuilder> {
	ensureFont();
	const width = 1000;
	const headerH = 132;
	const podiumH = 108;
	const rowH = 68;
	const footerH = 56;
	const n = data.rows.length;
	const nPodium = Math.min(n, 3);
	const nCompact = Math.max(0, n - 3);
	const height = n === 0 ? headerH + 140 + footerH : headerH + nPodium * podiumH + nCompact * rowH + footerH;

	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	ctx.fillStyle = FUNDO;
	ctx.fillRect(0, 0, width, height);
	ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
	ctx.lineWidth = 3;
	rr(ctx, 10, 10, width - 20, height - 20, 36);
	ctx.stroke();

	const mark = await loadMark();
	let titleX = 56;
	if (mark !== null) {
		drawAvatar(ctx, mark, 74, 66, 30, "K");
		titleX = 120;
	}
	ctx.fillStyle = BRANCO;
	ctx.font = `700 40px ${FONT}`;
	ctx.textAlign = "left";
	ctx.textBaseline = "alphabetic";
	ctx.fillText("TOP MAIS RICOS", titleX, 62);
	const subtitle = fitText(ctx, `${data.guildName}  •  Top 10 por moedas`, 620, 24, 14);
	ctx.fillStyle = CINZA_TEXTO;
	ctx.fillText(subtitle.text, titleX, 100);
	const pillLabel = "TOP 10";
	ctx.font = `700 28px ${FONT}`;
	const pillWidth = ctx.measureText(pillLabel).width + 44;
	ctx.fillStyle = "#1c1c1c";
	rr(ctx, width - 56 - pillWidth, 38, pillWidth, 56, 28);
	ctx.fill();
	ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
	ctx.lineWidth = 2;
	rr(ctx, width - 56 - pillWidth, 38, pillWidth, 56, 28);
	ctx.stroke();
	ctx.fillStyle = BRANCO;
	ctx.textAlign = "center";
	ctx.fillText(pillLabel, width - 56 - pillWidth / 2, 76);

	if (n === 0) {
		const empty = fitText(ctx, "Ninguém tem moedas ainda neste servidor.", 900, 30, 16);
		ctx.fillStyle = BRANCO;
		ctx.textAlign = "center";
		ctx.fillText(empty.text, width / 2, headerH + 64);
		ctx.fillStyle = CINZA_TEXTO;
		ctx.font = `700 24px ${FONT}`;
		ctx.fillText("Use o /diario para começar.", width / 2, headerH + 104);
	} else {
		const images = await Promise.all(data.rows.map((row) => loadAvatar(row.avatarUrl)));

		for (let i = 0; i < nPodium; i += 1) {
			const row = data.rows[i]!;
			const medal = MEDALS_MONO[row.position - 1] ?? MEDALS_MONO[2];
			const y = headerH + i * podiumH;
			ctx.fillStyle = medal.background;
			rr(ctx, 48, y + 8, 904, 92, 24);
			ctx.fill();
			ctx.strokeStyle = medal.border;
			ctx.lineWidth = 2;
			rr(ctx, 48, y + 8, 904, 92, 24);
			ctx.stroke();
			ctx.fillStyle = medal.colour;
			ctx.beginPath();
			ctx.arc(112, y + 54, 27, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = FUNDO;
			ctx.font = `700 30px ${FONT}`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(String(row.position), 112, y + 56);
			ctx.strokeStyle = medal.colour;
			ctx.lineWidth = 4;
			ctx.beginPath();
			ctx.arc(198, y + 54, 43, 0, Math.PI * 2);
			ctx.stroke();
			drawAvatar(ctx, images[i] ?? null, 198, y + 54, 38, row.name);
			const name = fitText(ctx, row.name, 430, 34, 16);
			ctx.fillStyle = BRANCO;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			ctx.fillText(name.text, 258, y + 48);
			ctx.fillStyle = CINZA_TEXTO;
			ctx.font = `700 24px ${FONT}`;
			ctx.fillText("Carteira", 258, y + 82);
			const label = fitText(ctx, "MOEDAS", 220, 18, 12);
			ctx.textAlign = "right";
			ctx.fillText(label.text, 928, y + 38);
			ctx.fillStyle = BRANCO;
			ctx.font = `700 32px ${FONT}`;
			ctx.fillText(formatOldCoins(row.wallet), 900, y + 76);
			drawCoin(ctx, 917, y + 65, 11);
		}

		for (let j = 0; j < nCompact; j += 1) {
			const row = data.rows[3 + j]!;
			const y = headerH + nPodium * podiumH + j * rowH;
			if (j > 0) {
				ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
				ctx.fillRect(48, y, 904, 1);
			}
			ctx.fillStyle = CINZA_TEXTO;
			ctx.font = `700 26px ${FONT}`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(`#${row.position}`, 76, y + 36);
			ctx.strokeStyle = ACENTO;
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.arc(140, y + 34, 27, 0, Math.PI * 2);
			ctx.stroke();
			drawAvatar(ctx, images[3 + j] ?? null, 140, y + 34, 24, row.name);
			ctx.font = `700 26px ${FONT}`;
			const valueWidth = ctx.measureText(formatOldCoins(row.wallet)).width;
			const name = fitText(ctx, row.name, 928 - valueWidth - 180 - 24, 26, 14);
			ctx.fillStyle = BRANCO;
			ctx.textAlign = "left";
			ctx.textBaseline = "alphabetic";
			ctx.fillText(name.text, 180, y + 43);
			ctx.font = `700 26px ${FONT}`;
			ctx.textAlign = "right";
			ctx.fillText(formatOldCoins(row.wallet), 928, y + 43);
			drawCoin(ctx, 943, y + 34, 9);
		}
	}

	const word = data.total === 1 ? "membro" : "membros";
	ctx.fillStyle = CINZA_ESCURO;
	ctx.font = `700 22px ${FONT}`;
	ctx.textAlign = "center";
	ctx.fillText(
		`Página ${data.page} de ${data.totalPages}  •  ${data.total} ${word} no ranking`,
		width / 2,
		height - 24,
	);

	return toAttachment(canvas, `top-p${data.page}.png`);
}
