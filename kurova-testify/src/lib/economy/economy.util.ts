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
