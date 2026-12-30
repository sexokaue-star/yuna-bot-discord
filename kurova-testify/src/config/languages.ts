/** The languages the bot speaks besides Portuguese (its default), and the Discord locales each one answers. */

export const BOT_LANGUAGES = ["pt", "en", "de", "es", "fr", "it", "ru", "nl", "ja"] as const;

export type BotLanguage = (typeof BOT_LANGUAGES)[number];

/** Every language with translated strings filed separately; Portuguese is the source language, like English was. */
export type TranslatedLanguage = Exclude<BotLanguage, "en">;

/** Spanish is offered to Spain and to Latin America alike, since Discord keeps the two apart. */
export const DISCORD_LOCALES = {
	pt: ["pt-BR"],
	de: ["de"],
	es: ["es-ES", "es-419"],
	fr: ["fr"],
	it: ["it"],
	ru: ["ru"],
	nl: ["nl"],
	ja: ["ja"],
} as const satisfies Record<TranslatedLanguage, readonly string[]>;
