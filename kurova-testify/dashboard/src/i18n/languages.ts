/** The website's languages, kept apart from the i18next setup so the build's pre-renderer can read them without it. */

export const LOCALES = ["pt", "en", "de", "es", "fr", "it", "ja", "nl", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

/** Portuguese (Brazil) is the site's default language and its fallback. */
export const DEFAULT_LOCALE: Locale = "pt";

export const LOCALE_NAMES: Record<Locale, string> = {
	pt: "Português (Brasil)",
	en: "English",
	de: "Deutsch",
	es: "Español",
	fr: "Français",
	it: "Italiano",
	ja: "日本語",
	nl: "Nederlands",
	ru: "Русский",
};

export function isLocale(value: unknown): value is Locale {
	return LOCALES.some((locale) => locale === value);
}

/** Where each language's home page is: Portuguese at the root, and every other language under its own code. */
export function homePath(locale: Locale): string {
	return locale === DEFAULT_LOCALE ? "/" : `/${locale}`;
}

/** The language a language home's address names, such as `fr` for `/fr`; null for the root and every other page. */
export function languageOfAddress(pathname: string): Locale | null {
	const code = /^\/([a-z]{2})\/?$/.exec(pathname)?.[1];
	return isLocale(code) && code !== DEFAULT_LOCALE ? code : null;
}
