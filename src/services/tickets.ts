// Tickets: configuração, publicação, abertura, fechamento e transcrição.
// Mensagens (abertura e dentro do ticket) montadas por ticket-message.ts.
import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder,
  PermissionFlagsBits, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  type Guild,
} from 'discord.js';
import type { GuildConfig } from '../database/index.js';
import { t } from '../locales/index.js';
import {
  applyTicketVars, buildTicketMessage, sanitizeMentions,
  type TicketVars,
} from './ticket-message.js';
export { applyTicketVars, sanitizeMentions, type TicketVars } from './ticket-message.js';

/** Permissões que a Kurova precisa para tickets (aviso no painel). */
export const TICKET_PERMISSIONS = [
  ['ManageChannels', PermissionFlagsBits.ManageChannels],
  ['ViewChannel', PermissionFlagsBits.ViewChannel],
  ['SendMessages', PermissionFlagsBits.SendMessages],
  ['ReadMessageHistory', PermissionFlagsBits.ReadMessageHistory],
  ['ManageMessages', PermissionFlagsBits.ManageMessages],
] as const;

/** Nomes das permissões que faltam ao bot no servidor (vazio = tudo ok). */
export function missingTicketPermissions(guild: Guild): string[] {
  const me = guild.members.me;
  if (!me) return TICKET_PERMISSIONS.map(([name]) => name);
  if (me.permissions.has(PermissionFlagsBits.Administrator)) return [];
  return TICKET_PERMISSIONS.filter(([, flag]) => !me.permissions.has(flag)).map(([name]) => name);
}

function typeSelectRow(cfg: GuildConfig) {
  const select = new StringSelectMenuBuilder()
    .setCustomId('ticket:open')
    .setPlaceholder(t(cfg.language, 'tickets.placeholder'))
    .addOptions(cfg.ticketTypes.slice(0, 5).map((type, i) => {
      const opt = new StringSelectMenuOptionBuilder()
        .setLabel(type.name.slice(0, 100))
        .setValue(String(i));
      if (type.description) opt.setDescription(type.description.slice(0, 100));
      return opt;
    }));
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select);
}

/** Mensagem de abertura no formato salvo (container ou embed) + menu de tipos. */
export function ticketPanelMessage(cfg: GuildConfig, guildName = '') {
  const vars: TicketVars = { usuario: '', tipo: '', assunto: '', descricao: '', atendente: '', servidor: guildName };
  return buildTicketMessage(cfg.ticketOpenMessage, vars, { rows: [typeSelectRow(cfg)] });
}

/** Compat: container da mensagem de abertura (formato container). */
export function ticketPanelContainer(cfg: GuildConfig): ContainerBuilder {
  const payload = buildTicketMessage({ ...cfg.ticketOpenMessage, format: 'container' },
    { usuario: '', tipo: '', assunto: '', descricao: '', atendente: '', servidor: '' },
    { rows: [typeSelectRow(cfg)] });
  return payload.components[0] as ContainerBuilder;
}

export type ButtonEmoji = string | { id: string; name: string; animated: boolean };
/** Aceita unicode ou código customizado <:nome:id> / <a:nome:id> colado no painel. */
export function parseButtonEmoji(v: string | null | undefined): ButtonEmoji | null {
  if (!v) return null;
  const e = v.trim();
  const m = e.match(/^<(a)?:([A-Za-z0-9_]{2,32}):(\d{5,25})>$/);
  if (m) return { animated: !!m[1], name: m[2], id: m[3] };
  if (/^\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*$/u.test(e)) return e;
  return null;
}

export interface TicketWelcomeOpts {
  authorId: string; authorName?: string; typeName: string; subject: string; description: string;
  claimedBy?: string | null; claimedByName?: string; guildName?: string;
}

/** Snapshot da config usado na abertura: ticket aberto não muda se o painel mudar. */
export function ticketWelcomeSnapshot(cfg: GuildConfig) {
  return {
    language: cfg.language, ticketWelcomeTitle: cfg.ticketWelcomeTitle,
    ticketWelcomeText: cfg.ticketWelcomeText, ticketTranscriptNotice: cfg.ticketTranscriptNotice,
    ticketClaimedText: cfg.ticketClaimedText, ticketCloseConfirmText: cfg.ticketCloseConfirmText,
    ticketClaimLabel: cfg.ticketClaimLabel, ticketCloseLabel: cfg.ticketCloseLabel,
    ticketClaimEmoji: cfg.ticketClaimEmoji, ticketCloseEmoji: cfg.ticketCloseEmoji, ticketStyle: cfg.ticketStyle,
    ticketInsideMessage: cfg.ticketInsideMessage,
  };
}

function welcomeVars(opts: TicketWelcomeOpts): TicketVars {
  // Nomes puros, sem menção.
  return {
    usuario: opts.authorName || opts.authorId,
    tipo: opts.typeName,
    assunto: opts.subject,
    descricao: opts.description,
    atendente: opts.claimedBy ? (opts.claimedByName || opts.claimedBy) : '—',
    servidor: opts.guildName || '',
  };
}

function welcomeButtons(cfg: GuildConfig, claimed: boolean) {
  const lang = cfg.language;
  const claim = new ButtonBuilder().setCustomId('ticket:claim')
    .setLabel((claimed ? t(lang, 'tickets.claimedLabel') : (cfg.ticketClaimLabel || t(lang, 'tickets.claim'))).slice(0, 80))
    .setStyle(ButtonStyle.Secondary).setDisabled(claimed);
  const claimEmoji = parseButtonEmoji(cfg.ticketClaimEmoji);
  if (claimEmoji) { try { claim.setEmoji(claimEmoji); } catch { /* emoji inválido */ } }
  const close = new ButtonBuilder().setCustomId('ticket:close')
    .setLabel((cfg.ticketCloseLabel || t(lang, 'tickets.close')).slice(0, 80))
    .setStyle(ButtonStyle.Danger);
  const closeEmoji = parseButtonEmoji(cfg.ticketCloseEmoji);
  if (closeEmoji) { try { close.setEmoji(closeEmoji); } catch { /* emoji inválido */ } }
  return new ActionRowBuilder<ButtonBuilder>().addComponents(claim, close);
}

/** Payload da mensagem dentro do ticket no formato salvo no snapshot. */
export function ticketWelcomeMessage(cfg: GuildConfig, opts: TicketWelcomeOpts) {
  const lang = cfg.language;
  const vars = welcomeVars(opts);
  const tpl = (v: string | null, key: Parameters<typeof t>[1]) => applyTicketVars(v ?? t(lang, key), vars);
  const quote = sanitizeMentions(opts.description).split('\n').map((l) => `> ${l}`).join('\n');
  const status = opts.claimedBy
    ? tpl(cfg.ticketClaimedText, 'tickets.defaultClaimedText')
    : t(lang, 'tickets.statusWaiting');
  const notice = tpl(cfg.ticketTranscriptNotice, 'tickets.defaultTranscriptNotice').replace(/^-#\s*/, '');
  const blocks = [
    `-# ${t(lang, 'tickets.authorLine', { user: vars.usuario })}`,
    `**${sanitizeMentions(opts.subject)}**\n${quote}`,
    `${status}\n-# ${notice}`,
  ];
  return buildTicketMessage(cfg.ticketInsideMessage, vars, {
    blocks, rows: [welcomeButtons(cfg, !!opts.claimedBy)],
  });
}

/** Compat: container da mensagem dentro do ticket (formato container). */
export function ticketWelcomeContainer(cfg: GuildConfig, opts: TicketWelcomeOpts): ContainerBuilder {
  const payload = ticketWelcomeMessage(
    { ...cfg, ticketInsideMessage: { ...cfg.ticketInsideMessage, format: 'container' } }, opts);
  return payload.components[0] as ContainerBuilder;
}

/** Transcrição em texto: autor, horário, conteúdo e links de anexos. */
export function buildTranscript(header: string, messages: Array<{
  authorTag: string; createdAt: Date; content: string; attachments: string[];
}>): AttachmentBuilder {
  const lines = [header, ''];
  for (const m of messages) {
    lines.push(`[${m.createdAt.toISOString()}] ${m.authorTag}: ${m.content || ''}`);
    for (const a of m.attachments) lines.push(`  [anexo] ${a}`);
  }
  return new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), { name: 'transcricao.txt' });
}
