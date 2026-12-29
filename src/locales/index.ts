// Idioma do bot por servidor. Padrão pt-BR; chave faltando cai pra pt-BR.
import ptBR, { type LocaleKey } from './pt-BR.js';
import enUS from './en-US.js';
import esES from './es-ES.js';

export type { LocaleKey };
export const LOCALES = ['pt-BR', 'en-US', 'es-ES'] as const;
export type Locale = typeof LOCALES[number];

const TABLES: Record<Locale, Partial<Record<LocaleKey, string>>> = {
  'pt-BR': ptBR,
  'en-US': enUS,
  'es-ES': esES,
};

export function normalizeLocale(v: unknown): Locale {
  return v === 'en-US' || v === 'es-ES' ? v : 'pt-BR';
}

/** Traduz `key` no idioma do servidor, trocando {nome} pelos valores. */
export function t(
  language: string | null | undefined,
  key: LocaleKey,
  vars: Record<string, string | number> = {},
): string {
  const table = TABLES[normalizeLocale(language)];
  let text: string = table[key] ?? ptBR[key] ?? key;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/** Descrições localizadas pra SlashCommandBuilder.setDescriptionLocalizations. */
export function descriptionLocalizations(key: LocaleKey) {
  return {
    'pt-BR': t('pt-BR', key),
    'en-US': t('en-US', key),
    'es-ES': t('es-ES', key),
  } as const;
}
