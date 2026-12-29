import { KV_EMOJIS } from "@config/emojis";

/** One colour each, and no two the same: the stripe down an embed is how a reader tells them apart. */
export const CATEGORIES = {
	community: { label: "Comunidade", emoji: KV_EMOJIS.clan, colour: "Green" },
	economy: { label: "Economia", emoji: KV_EMOJIS.moedas, colour: "Gold" },
	casino: { label: "Cassino", emoji: KV_EMOJIS.dado, colour: "DarkGreen" },
	fun: { label: "Diversão", emoji: KV_EMOJIS.controle, colour: "Yellow" },
	games: { label: "Jogos", emoji: KV_EMOJIS.missao, colour: "Orange" },
	info: { label: "Informações", emoji: KV_EMOJIS.livro, colour: "Blurple" },
	levelling: { label: "Níveis", emoji: KV_EMOJIS.nivel, colour: "Fuchsia" },
	moderation: { label: "Moderação", emoji: KV_EMOJIS.moderacao, colour: "DarkRed" },
	music: { label: "Música", emoji: KV_EMOJIS.musica, colour: "LuminousVividPink" },
	settings: { label: "Configurações", emoji: KV_EMOJIS.engrenagem, colour: "Blue" },
	tickets: { label: "Tickets", emoji: KV_EMOJIS.ticket, colour: "DarkAqua" },
	giveaway: { label: "Sorteios", emoji: KV_EMOJIS.sorteio, colour: "Aqua" },
	developer: { label: "Feedback", emoji: KV_EMOJIS.sugestao, colour: "Purple" },
	owner: { label: "Dono", emoji: KV_EMOJIS.coroa, colour: "DarkGrey" },
} as const;

export type Category = keyof typeof CATEGORIES;

export const ALL_CATEGORIES = Object.keys(CATEGORIES) as Category[];

export const HIDDEN_CATEGORIES: Category[] = ["owner"];

export function isCategory(value: string): value is Category {
	return Object.hasOwn(CATEGORIES, value);
}

export function categoryLabel(category: Category): string {
	return CATEGORIES[category].label;
}

export function categoryEmoji(category: Category): string {
	return CATEGORIES[category].emoji;
}
