import { type SKRSContext2D } from "@napi-rs/canvas";
import { type AttachmentBuilder } from "discord.js";
import { drawAvatarImage, loadAvatar, roundedRect, toAttachment } from "@lib/canvas/canvas.util";
import { createCanvas } from "@lib/canvas/native.util";
import { DISPLAY, drawText, measureText } from "@lib/canvas/text.util";
import { formatNumber } from "@lib/format/format.util";

/** Kurova black, white and silver, with gold kept for the money itself. */

const INK = {
	backdropTop: "#050505",
	backdropBottom: "#141414",
	panel: "rgba(255, 255, 255, 0.05)",
	edge: "rgba(192, 192, 192, 0.35)",
	text: "#ffffff",
	silver: "#c0c0c0",
	muted: "#8a8a8a",
	gold: "#f5c542",
	goldDeep: "#b8860b",
	onGold: "#1c1305",
} as const;

function backdrop(draw: SKRSContext2D, width: number, height: number): void {
	roundedRect(draw, 0, 0, width, height, 28);
	draw.clip();

	const base = draw.createLinearGradient(0, 0, width, height);
	base.addColorStop(0, INK.backdropTop);
	base.addColorStop(1, INK.backdropBottom);
	draw.fillStyle = base;
	draw.fillRect(0, 0, width, height);

	// Low-poly facets in silver, heavier at the corners so the middle stays readable.
	const facets: [number, number, number, number, number, number, string][] = [
		[0, 0, width * 0.34, 0, 0, height * 0.55, "rgba(192, 192, 192, 0.10)"],
		[width * 0.34, 0, width * 0.52, 0, 0, height * 0.55, "rgba(192, 192, 192, 0.05)"],
		[width, height, width * 0.62, height, width, height * 0.4, "rgba(245, 197, 66, 0.10)"],
		[width * 0.62, height, width * 0.45, height, width, height * 0.4, "rgba(192, 192, 192, 0.05)"],
		[width, 0, width * 0.8, 0, width, height * 0.3, "rgba(192, 192, 192, 0.07)"],
	];
	for (const [x1, y1, x2, y2, x3, y3, fill] of facets) {
		draw.beginPath();
		draw.moveTo(x1, y1);
		draw.lineTo(x2, y2);
		draw.lineTo(x3, y3);
		draw.closePath();
		draw.fillStyle = fill;
		draw.fill();
	}

	draw.lineWidth = 2;
	draw.strokeStyle = INK.edge;
	roundedRect(draw, 1, 1, width - 2, height - 2, 28);
	draw.stroke();
}

function coin(draw: SKRSContext2D, x: number, y: number, radius: number): void {
	const fill = draw.createLinearGradient(x, y - radius, x, y + radius);
	fill.addColorStop(0, "#ffe08a");
	fill.addColorStop(1, INK.goldDeep);
	draw.fillStyle = fill;
	draw.beginPath();
	draw.arc(x, y, radius, 0, Math.PI * 2);
	draw.fill();
	draw.lineWidth = 3;
	draw.strokeStyle = "rgba(255, 224, 138, 0.8)";
	draw.beginPath();
	draw.arc(x, y, radius - 6, 0, Math.PI * 2);
	draw.stroke();
	drawText(draw, "$", x, y + 2, {
		size: Math.round(radius * 1.05),
		weight: 700,
		family: DISPLAY,
		colour: INK.onGold,
		align: "center",
	});
}

/** Label and value on one line inside the pill, both measured so a long balance shrinks instead of spilling. */
function pill(
	draw: SKRSContext2D,
	x: number,
	y: number,
	width: number,
	label: string,
	value: string,
	accent: boolean,
): void {
	const height = 64;
	draw.fillStyle = accent ? "rgba(245, 197, 66, 0.14)" : INK.panel;
	roundedRect(draw, x, y, width, height, 18);
	draw.fill();
	draw.lineWidth = accent ? 2 : 1;
	draw.strokeStyle = accent ? INK.gold : INK.edge;
	roundedRect(draw, x + 0.5, y + 0.5, width - 1, height - 1, 18);
	draw.stroke();

	const labelWidth = measureText(draw, label, { size: 19, weight: 600, colour: INK.silver });
	drawText(draw, label, x + 22, y + height / 2, { size: 19, weight: 600, colour: INK.silver });
	drawText(draw, value, x + width - 22, y + height / 2, {
		size: 30,
		weight: 700,
		family: DISPLAY,
		colour: accent ? INK.gold : INK.text,
		align: "right",
		maxWidth: width - labelWidth - 64,
		minSize: 19,
	});
}

export interface BalanceCard {
	username: string;
	avatarUrl: string;
	wallet: number;
	bank: number;
	note?: string;
}

/** The `/saldo` card: who it is, then Carteira, Banco and Total as three pills. */
export async function renderBalanceCard(card: BalanceCard): Promise<AttachmentBuilder> {
	const width = 1000;
	const height = card.note === undefined ? 400 : 452;
	const canvas = createCanvas(width, height);
	const draw = canvas.getContext("2d");
	const avatar = await loadAvatar(card.avatarUrl);

	backdrop(draw, width, height);

	const size = 104;
	drawAvatarImage(draw, avatar, 44, 40, size, card.username, "#2a2a2a");
	draw.lineWidth = 3;
	draw.strokeStyle = INK.silver;
	draw.beginPath();
	draw.arc(44 + size / 2, 40 + size / 2, size / 2 + 2, 0, Math.PI * 2);
	draw.stroke();

	drawText(draw, "SALDO", 176, 72, { size: 20, weight: 700, colour: INK.gold });
	drawText(draw, card.username, 176, 116, {
		size: 44,
		weight: 700,
		family: DISPLAY,
		colour: INK.text,
		maxWidth: width - 176 - 150,
		minSize: 28,
	});
	coin(draw, width - 84, 92, 40);

	const pillWidth = (width - 88 - 24) / 2;
	pill(draw, 44, 176, pillWidth, "Carteira", formatNumber(card.wallet), false);
	pill(draw, 44 + pillWidth + 24, 176, pillWidth, "Banco", formatNumber(card.bank), false);
	pill(draw, 44, 260, width - 88, "Total", `${formatNumber(card.wallet + card.bank)} coins`, true);

	if (card.note !== undefined) {
		drawText(draw, card.note, 44, 392, { size: 22, weight: 600, colour: INK.silver, maxWidth: width - 88 });
	}

	return toAttachment(
		canvas,
		"saldo.png",
		`Saldo de ${card.username}: carteira ${formatNumber(card.wallet)}, banco ${formatNumber(card.bank)}, total ${formatNumber(card.wallet + card.bank)} coins.`,
	);
}

export interface ShopHeader {
	wallet: number;
	sectionLabel?: string;
}

/** The `/shop` header, drawn once per opening; the catalogue itself stays the button screen under it. */
export function renderShopHeader(header: ShopHeader): AttachmentBuilder {
	const width = 1000;
	const height = 300;
	const canvas = createCanvas(width, height);
	const draw = canvas.getContext("2d");

	backdrop(draw, width, height);
	coin(draw, 110, 108, 56);

	drawText(draw, "SHOP", 200, 96, { size: 64, weight: 700, family: DISPLAY, colour: INK.text });
	drawText(draw, header.sectionLabel ?? "Itens, casas, negócios, empregos, pets e cargos", 202, 142, {
		size: 23,
		colour: INK.silver,
		maxWidth: width - 250,
	});

	pill(draw, 44, 196, width - 88, "Carteira", `${formatNumber(header.wallet)} coins`, true);

	return toAttachment(canvas, "shop.png", `Loja. Sua carteira tem ${formatNumber(header.wallet)} coins.`);
}
