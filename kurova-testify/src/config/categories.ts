/** One colour each, and no two the same: the stripe down an embed is how a reader tells them apart. */
export const CATEGORIES = {
	community: { label: "Comunidade", emoji: "👥", colour: "Green" },
	economy: { label: "Economia", emoji: "💰", colour: "Gold" },
	casino: { label: "Cassino", emoji: "🎰", colour: "DarkGreen" },
	fun: { label: "Diversão", emoji: "🎮", colour: "Yellow" },
	games: { label: "Jogos", emoji: "🎯", colour: "Orange" },
	info: { label: "Informações", emoji: "📚", colour: "Blurple" },
	levelling: { label: "Níveis", emoji: "📈", colour: "Fuchsia" },
	moderation: { label: "Moderação", emoji: "🛡️", colour: "DarkRed" },
	music: { label: "Música", emoji: "🎵", colour: "LuminousVividPink" },
	settings: { label: "Configurações", emoji: "⚙️", colour: "Blue" },
	tickets: { label: "Tickets", emoji: "🎫", colour: "DarkAqua" },
	giveaway: { label: "Sorteios", emoji: "🎁", colour: "Aqua" },
	developer: { label: "Feedback", emoji: "💬", colour: "Purple" },
	owner: { label: "Dono", emoji: "👑", colour: "DarkGrey" },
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
