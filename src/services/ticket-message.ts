// Mensagens de ticket configuráveis: abertura e dentro do ticket.
// Uma config por mensagem: formato, cor (ou sem cor), título e texto.
import {
  ActionRowBuilder, ContainerBuilder, EmbedBuilder, MessageFlags,
  SeparatorBuilder, TextDisplayBuilder, type ButtonBuilder, type StringSelectMenuBuilder,
} from 'discord.js';

export type TicketMessageFormat = 'container' | 'embed';
export interface TicketMessageConfig {
  format: TicketMessageFormat;
  color: string | null; // '#RRGGBB' ou null = sem cor
  title: string;        // '' = sem título
  text: string;
}
/** Variáveis com nomes puros, sem menção (ex.: usuario = "2nqx", não "<@id>"). */
export interface TicketVars {
  usuario: string; tipo: string; assunto: string;
  descricao: string; atendente: string; servidor: string;
}
export const EMPTY_VARS: TicketVars = { usuario: '', tipo: '', assunto: '', descricao: '', atendente: '', servidor: '' };

export const TICKET_TITLE_MAX = 100;
export const TICKET_TEXT_MAX = 2000;

/** Neutraliza @everyone/@here e menções de cargo em texto configurado ou do membro. */
export function sanitizeMentions(text: string): string {
  return text
    .replace(/@(everyone|here)\b/gi, '@\u200b$1')
    .replace(/<@&(\d+)>/g, '<@&\u200b$1>');
}

/** Substituição em uma passada: valor inserido não é reprocessado. */
export function applyTicketVars(template: string, vars: TicketVars): string {
  return sanitizeMentions(template).replace(/\{(usuario|tipo|assunto|descricao|atendente|servidor)\}/g,
    (_m, k: keyof TicketVars) => sanitizeMentions(vars[k] ?? ''));
}

/**
 * Valida a config vinda do painel/banco. Lança Error com mensagem curta
 * se formato/cor forem inválidos; título/texto são cortados no limite.
 * `fallback` preenche campos ausentes (migração do formato antigo).
 */
export function parseConfig(input: unknown, fallback?: Partial<TicketMessageConfig>): TicketMessageConfig {
  const raw = (input && typeof input === 'object' && !Array.isArray(input)) ? input as Record<string, unknown> : {};
  const formatRaw = raw.format ?? fallback?.format ?? 'container';
  if (formatRaw !== 'container' && formatRaw !== 'embed') throw new Error('formato inválido');
  let color: string | null = null;
  const colorRaw = raw.color !== undefined ? raw.color : fallback?.color ?? null;
  if (colorRaw !== null && colorRaw !== '') {
    if (typeof colorRaw !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(colorRaw.trim())) throw new Error('cor inválida');
    color = colorRaw.trim().toLowerCase();
  }
  const titleRaw = raw.title !== undefined ? raw.title : fallback?.title ?? '';
  const textRaw = raw.text !== undefined ? raw.text : fallback?.text ?? '';
  if (typeof titleRaw !== 'string' || typeof textRaw !== 'string') throw new Error('texto inválido');
  return {
    format: formatRaw,
    color,
    title: titleRaw.trim().slice(0, TICKET_TITLE_MAX),
    text: textRaw.trim().slice(0, TICKET_TEXT_MAX),
  };
}

export interface BuildTicketMessageOpts {
  /** Blocos extras abaixo do texto (ex.: assunto/descrição/status dentro do ticket). */
  blocks?: string[];
  /** Linhas de componentes (menu de tipos, botões Assumir/Fechar). */
  rows?: Array<ActionRowBuilder<ButtonBuilder> | ActionRowBuilder<StringSelectMenuBuilder>>;
}

/**
 * Monta o payload da mensagem no formato salvo.
 * Container = Components V2 (com cor de destaque se houver);
 * embed = embed normal (barra colorida se houver cor, sem cor se null).
 * Nunca menciona ninguém: allowedMentions vazio + texto neutralizado.
 */
export function buildTicketMessage(cfg: TicketMessageConfig, vars: TicketVars, opts: BuildTicketMessageOpts = {}) {
  const title = applyTicketVars(cfg.title, vars).replace(/^#+\s*/, '').trim();
  const text = applyTicketVars(cfg.text, vars).trim();
  const blocks = (opts.blocks || []).map((b) => b.trim()).filter(Boolean);
  const colorInt = cfg.color ? parseInt(cfg.color.slice(1), 16) : null;

  if (cfg.format === 'embed') {
    const embed = new EmbedBuilder();
    if (colorInt !== null) embed.setColor(colorInt);
    if (title) embed.setTitle(title.slice(0, 256));
    const desc = [text, ...blocks].filter(Boolean).join('\n\n');
    if (desc) embed.setDescription(desc.slice(0, 4096));
    return { embeds: [embed], components: opts.rows || [], allowedMentions: { parse: [] as never[] } };
  }

  const container = new ContainerBuilder();
  if (colorInt !== null) container.setAccentColor(colorInt);
  const head = [title ? `# ${title}` : '', text].filter(Boolean).join('\n');
  if (head) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(head.slice(0, 3500)));
  for (const block of blocks) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(block.slice(0, 3500)));
  }
  for (const row of opts.rows || []) container.addActionRowComponents(row as never);
  return { components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] as never[] } };
}
