import { type AttachmentBuilder } from "discord.js";
import { drawAvatarOrInitial, roundedRect, toAttachment } from "@lib/canvas/canvas.util";
import { createCanvas } from "@lib/canvas/native.util";
import { DISPLAY, drawText } from "@lib/canvas/text.util";
import { embed } from "@lib/discord/embeds.util";

export const ECONOMY_COLOUR = 0x111111;

export function fmt(value: number): string {
	return Math.floor(value).toLocaleString("pt-BR");
}

export function coins(value: number): string {
	return `**${fmt(value)} coins**`;
}

export function economyEmbed(title: string, description: string, footer?: string) {
	return embed({
		colour: ECONOMY_COLOUR,
		title,
		description,
		...(footer === undefined ? {} : { footer }),
		timestamp: false,
	});
}

export function cooldownText(nextAt: Date): string {
	const seconds = Math.max(1, Math.ceil((nextAt.getTime() - Date.now()) / 1000));
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
	if (hours > 0) return `${hours}h ${minutes}min`;
	if (minutes > 0) return `${minutes}min`;
	return `${seconds}s`;
}

export function randomBetween(min: number, max: number): number {
	return Math.floor(min + Math.random() * (max - min + 1));
}

export const PROFESSIONS = [
	"Entregador",
	"Programador",
	"Médico",
	"Professor",
	"Designer",
	"Vendedor",
	"Mecânico",
	"Cozinheiro",
] as const;

export async function renderSaldoCard(data: {
	displayName: string;
	avatarUrl: string;
	wallet: number;
	bank: number;
}): Promise<AttachmentBuilder> {
	const width = 640;
	const height = 420;
	const canvas = createCanvas(width, height);
	const draw = canvas.getContext("2d");
	draw.fillStyle = "#f5f5f7";
	draw.fillRect(0, 0, width, height);
	draw.fillStyle = "#111114";
	roundedRect(draw, 0, 0, width, 132, 0);
	draw.fill();
	await drawAvatarOrInitial(draw, data.avatarUrl, 40, 28, 76, data.displayName, "#c0c4cc");
	drawText(draw, data.displayName, 140, 62, { family: DISPLAY, size: 34, weight: 700, colour: "#ffffff" });
	drawText(draw, "-# carteira da Kurova", 140, 96, { size: 18, colour: "#b5bac1" });
	const rows: [string, number][] = [
		["Carteira", data.wallet],
		["Banco", data.bank],
		["Total", data.wallet + data.bank],
	];
	let y = 190;
	for (const [label, value] of rows) {
		drawText(draw, label, 40, y, { size: 20, colour: "#6d6f78" });
		drawText(draw, fmt(value), 40, y + 42, { family: DISPLAY, size: 40, weight: 700, colour: "#141419" });
		y += 78;
	}
	return toAttachment(canvas, "saldo.png");
}

export async function renderTopCard(rows: { name: string; total: number }[]): Promise<AttachmentBuilder> {
	const width = 720;
	const height = 120 + rows.length * 52;
	const canvas = createCanvas(width, height);
	const draw = canvas.getContext("2d");
	draw.fillStyle = "#111114";
	draw.fillRect(0, 0, width, height);
	drawText(draw, "TOP COINS", 40, 62, { family: DISPLAY, size: 36, weight: 700, colour: "#ffffff" });
	let y = 122;
	rows.forEach((row, index) => {
		drawText(draw, `#${index + 1}`, 40, y, { size: 24, weight: 700, colour: "#c0c4cc" });
		drawText(draw, row.name, 110, y, { size: 24, colour: "#dbdee1" });
		const value = fmt(row.total);
		drawText(draw, value, width - 40, y, { size: 24, weight: 700, colour: "#ffffff", align: "right" });
		y += 52;
	});
	return toAttachment(canvas, "top.png");
}

export const SHOP_ITEMS = [
	{ id: "cadeado", name: "Cadeado", price: 25000, description: "Protege sua carteira de roubos." },
	{ id: "pe-de-cabra", name: "Pé de cabra", price: 50000, description: "Ajuda no /assalto." },
	{ id: "mapa", name: "Mapa do tesouro", price: 75000, description: "Melhora o /tesouro." },
	{ id: "racao", name: "Ração premium", price: 10000, description: "Alimenta seu /pet." },
	{ id: "amuleto", name: "Amuleto da sorte", price: 100000, description: "Sorte no /cassino e na /loteria." },
] as const;

export const PET_SPECIES = ["cachorro", "gato", "raposa", "coruja", "dragão"] as const;

export function inventoryQty(
	inventory: Map<string, number> | Record<string, number> | undefined,
	itemId: string,
): number {
	if (!inventory) return 0;
	if (inventory instanceof Map) return inventory.get(itemId) ?? 0;
	return inventory[itemId] ?? 0;
}
