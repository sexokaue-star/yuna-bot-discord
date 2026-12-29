// Tickets — etapa 1: configuração + publicação da mensagem de abertura.
// Abertura (modal/canal privado) é a etapa 2; fechamento/transcrição, a 3.
import {
  ActionRowBuilder, ContainerBuilder, PermissionFlagsBits, SeparatorBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder, TextDisplayBuilder,
  type Guild,
} from 'discord.js';
import type { GuildConfig } from '../database/index.js';
import { t } from '../locales/index.js';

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

/** Mensagem de abertura: container Components V2 sem cor + menu de tipos. */
export function ticketPanelContainer(cfg: GuildConfig): ContainerBuilder {
  const lang = cfg.language;
  const text = cfg.ticketMessage?.trim() || t(lang, 'tickets.defaultMessage');
  const select = new StringSelectMenuBuilder()
    .setCustomId('ticket:open')
    .setPlaceholder(t(lang, 'tickets.placeholder'))
    .addOptions(cfg.ticketTypes.slice(0, 5).map((type, i) => {
      const opt = new StringSelectMenuOptionBuilder()
        .setLabel(type.name.slice(0, 100))
        .setValue(String(i));
      if (type.description) opt.setDescription(type.description.slice(0, 100));
      return opt;
    }));
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `# ${t(lang, 'tickets.title')}\n${text}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select));
}

import { AttachmentBuilder, ButtonBuilder, ButtonStyle } from 'discord.js';

/** Neutraliza @everyone/@here e menções de cargo em texto configurado ou do membro. */
export function sanitizeMentions(text: string): string {
  return text
    .replace(/@(everyone|here)\b/gi, '@\u200b$1')
    .replace(/<@&(\d+)>/g, '<@&\u200b$1>');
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

export interface TicketVars { usuario: string; tipo: string; assunto: string; descricao: string; atendente: string; servidor: string }
/** Substituição em uma passada: valor inserido não é reprocessado. */
export function applyTicketVars(template: string, vars: TicketVars): string {
  return sanitizeMentions(template).replace(/\{(usuario|tipo|assunto|descricao|atendente|servidor)\}/g,
    (_m, k: keyof TicketVars) => vars[k]);
}

export interface TicketWelcomeOpts {
  authorId: string; typeName: string; subject: string; description: string;
  claimedBy?: string | null; guildName?: string;
}

/** Snapshot da config usado na abertura: ticket aberto não muda se o painel mudar. */
export function ticketWelcomeSnapshot(cfg: GuildConfig) {
  return {
    language: cfg.language, ticketWelcomeTitle: cfg.ticketWelcomeTitle,
    ticketWelcomeText: cfg.ticketWelcomeText, ticketTranscriptNotice: cfg.ticketTranscriptNotice,
    ticketClaimedText: cfg.ticketClaimedText, ticketCloseConfirmText: cfg.ticketCloseConfirmText,
    ticketClaimLabel: cfg.ticketClaimLabel, ticketCloseLabel: cfg.ticketCloseLabel,
    ticketClaimEmoji: cfg.ticketClaimEmoji, ticketCloseEmoji: cfg.ticketCloseEmoji, ticketStyle: cfg.ticketStyle,
  };
}

/** Mensagem dentro do ticket: container V2 sem cor, textos configuráveis. */
export function ticketWelcomeContainer(cfg: GuildConfig, opts: TicketWelcomeOpts): ContainerBuilder {
  const lang = cfg.language;
  const vars: TicketVars = {
    usuario: `<@${opts.authorId}>`,
    tipo: sanitizeMentions(opts.typeName),
    assunto: sanitizeMentions(opts.subject),
    descricao: sanitizeMentions(opts.description),
    atendente: opts.claimedBy ? `<@${opts.claimedBy}>` : '—',
    servidor: sanitizeMentions(opts.guildName || ''),
  };
  const tpl = (v: string | null, key: Parameters<typeof t>[1]) => applyTicketVars(v ?? t(lang, key), vars);
  const c = new ContainerBuilder();
  const title = cfg.ticketWelcomeTitle === '' ? '' : tpl(cfg.ticketWelcomeTitle, 'tickets.defaultTitle').trim();
  const head: string[] = [];
  if (title) head.push(title.startsWith('#') ? title : `# ${title}`);
  const welcome = tpl(cfg.ticketWelcomeText, 'tickets.defaultWelcomeText').trim();
  if (welcome) head.push(welcome);
  head.push(`-# ${t(lang, 'tickets.authorLine', { user: `<@${opts.authorId}>` })}`);
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(head.join('\n').slice(0, 3500)));
  c.addSeparatorComponents(new SeparatorBuilder());
  const quote = vars.descricao.split('\n').map((l) => `> ${l}`).join('\n');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${vars.assunto}**\n${quote}`.slice(0, 3500)));
  c.addSeparatorComponents(new SeparatorBuilder());
  const status = opts.claimedBy
    ? tpl(cfg.ticketClaimedText, 'tickets.defaultClaimedText')
    : t(lang, 'tickets.statusWaiting');
  const notice = tpl(cfg.ticketTranscriptNotice, 'tickets.defaultTranscriptNotice').replace(/^-#\s*/, '');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`${status}\n-# ${notice}`.slice(0, 1000)));
  const claim = new ButtonBuilder().setCustomId('ticket:claim')
    .setLabel((opts.claimedBy ? t(lang, 'tickets.claimedLabel') : (cfg.ticketClaimLabel || t(lang, 'tickets.claim'))).slice(0, 80))
    .setStyle(ButtonStyle.Secondary).setDisabled(!!opts.claimedBy);
  const claimEmoji = parseButtonEmoji(cfg.ticketClaimEmoji); if (claimEmoji) { try { claim.setEmoji(claimEmoji); } catch { /* emoji inválido */ } }
  const close = new ButtonBuilder().setCustomId('ticket:close')
    .setLabel((cfg.ticketCloseLabel || t(lang, 'tickets.close')).slice(0, 80))
    .setStyle(ButtonStyle.Danger);
  const closeEmoji = parseButtonEmoji(cfg.ticketCloseEmoji); if (closeEmoji) { try { close.setEmoji(closeEmoji); } catch { /* emoji inválido */ } }
  c.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(claim, close));
  return c;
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

import { EmbedBuilder, MessageFlags } from 'discord.js';

/** Payload da mensagem dentro do ticket no estilo salvo (snapshot). */
export function ticketWelcomeMessage(cfg: GuildConfig, opts: TicketWelcomeOpts) {
  if (cfg.ticketStyle !== 'embed') {
    return { components: [ticketWelcomeContainer(cfg, opts)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] as never[] } };
  }
  const lang = cfg.language;
  const vars: TicketVars = {
    usuario: `<@${opts.authorId}>`, tipo: sanitizeMentions(opts.typeName),
    assunto: sanitizeMentions(opts.subject), descricao: sanitizeMentions(opts.description),
    atendente: opts.claimedBy ? `<@${opts.claimedBy}>` : '—', servidor: sanitizeMentions(opts.guildName || ''),
  };
  const tpl = (v: string | null, key: Parameters<typeof t>[1]) => applyTicketVars(v ?? t(lang, key), vars);
  const title = cfg.ticketWelcomeTitle === '' ? '' : tpl(cfg.ticketWelcomeTitle, 'tickets.defaultTitle').replace(/^#+\s*/, '').trim();
  const welcome = tpl(cfg.ticketWelcomeText, 'tickets.defaultWelcomeText').trim();
  const status = opts.claimedBy ? tpl(cfg.ticketClaimedText, 'tickets.defaultClaimedText') : t(lang, 'tickets.statusWaiting');
  const notice = tpl(cfg.ticketTranscriptNotice, 'tickets.defaultTranscriptNotice').replace(/^-#\s*/, '');
  const quote = vars.descricao.split('\n').map((l) => `> ${l}`).join('\n');
  const embed = new EmbedBuilder().setColor(0x000000)
    .setDescription([welcome, `-# ${t(lang, 'tickets.authorLine', { user: `<@${opts.authorId}>` })}`].filter(Boolean).join('\n').slice(0, 4000))
    .addFields(
      { name: vars.assunto.slice(0, 256) || '—', value: quote.slice(0, 1024) || '—' },
      { name: '\u200b', value: `${status}\n-# ${notice}`.slice(0, 1024) },
    );
  if (title) embed.setTitle(title.slice(0, 256));
  const claim = new ButtonBuilder().setCustomId('ticket:claim')
    .setLabel((opts.claimedBy ? t(lang, 'tickets.claimedLabel') : (cfg.ticketClaimLabel || t(lang, 'tickets.claim'))).slice(0, 80))
    .setStyle(ButtonStyle.Secondary).setDisabled(!!opts.claimedBy);
  const ce = parseButtonEmoji(cfg.ticketClaimEmoji); if (ce) { try { claim.setEmoji(ce); } catch { /* inválido */ } }
  const close = new ButtonBuilder().setCustomId('ticket:close')
    .setLabel((cfg.ticketCloseLabel || t(lang, 'tickets.close')).slice(0, 80)).setStyle(ButtonStyle.Danger);
  const cle = parseButtonEmoji(cfg.ticketCloseEmoji); if (cle) { try { close.setEmoji(cle); } catch { /* inválido */ } }
  return { embeds: [embed], components: [new ActionRowBuilder<ButtonBuilder>().addComponents(claim, close)], allowedMentions: { parse: [] as never[] } };
}
