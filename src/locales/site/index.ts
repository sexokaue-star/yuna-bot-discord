// Idioma do SITE, escolhido pelo visitante (cookie kurova_lang).
// Separado do idioma do bot por servidor. Padrão pt-BR; chave faltando
// cai pra pt-BR.
import ptBR, { type SiteKey } from './pt-BR.js';
import enUS from './en-US.js';
import esES from './es-ES.js';
import { normalizeLocale, type Locale } from '../index.js';

export type { SiteKey, Locale };
export { normalizeLocale };

const TABLES: Record<Locale, Partial<Record<SiteKey, string>>> = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': esES,
};

/** Traduz `key` no idioma do site, trocando {nome} pelos valores. */
export function st(
  language: string | null | undefined,
  key: SiteKey,
  vars: Record<string, string | number> = {},
): string {
  const table = TABLES[normalizeLocale(language)];
  let text: string = table[key] ?? ptBR[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/** Idioma do visitante: ?lang= ganha do cookie; padrão pt-BR. */
export function resolveSiteLang(
  queryLang: string | null | undefined,
  cookieHeader: string | null | undefined,
): { lang: Locale; setCookie: boolean } {
  if (queryLang === 'pt-BR' || queryLang === 'en-US' || queryLang === 'es-ES') {
    return { lang: queryLang, setCookie: true };
  }
  const cookie = cookieHeader?.match(/(?:^|;\s*)kurova_lang=([^;]+)/)?.[1];
  if (cookie === 'pt-BR' || cookie === 'en-US' || cookie === 'es-ES') {
    return { lang: cookie, setCookie: false };
  }
  return { lang: 'pt-BR', setCookie: false };
}

export const siteLangCookie = (lang: Locale) =>
  `kurova_lang=${lang}; Secure; SameSite=Lax; Path=/; Max-Age=${365 * 86400}`;
