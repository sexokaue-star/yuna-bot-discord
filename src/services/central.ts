import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, SectionBuilder,
  SeparatorBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  TextDisplayBuilder, ThumbnailBuilder,
} from 'discord.js';
import type { GuildConfig } from '../database/index.js';
import { emoji } from '../config/emojis.js';
import { t } from '../locales/index.js';

export type CentralCategory = 'inicio' | 'comandos' | 'sistemas' | 'site' | 'vip';
export interface CentralVip { configured: boolean; plan?: string | null; expiresAt?: Date | null }

export function panelUrl(): string {
  return (process.env.PUBLIC_URL || 'https://kurova-bot.onrender.com').replace(/\/$/, '');
}

function linkButtons(lang: string | null | undefined) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setLabel(t(lang, 'button.panel')).setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/dashboard`),
    new ButtonBuilder().setLabel(t(lang, 'button.support')).setStyle(ButtonStyle.Link).setURL('https://discord.gg/Vvsh3cpQKz'),
  );
}

const COMMANDS = ['ajuda', 'ping', 'avatar', 'banner'] as const;

function categoryText(cat: CentralCategory, cfg: GuildConfig | null, vip: CentralVip): string {
  const lang = cfg?.language;
  const on = (m: string) => !cfg || cfg.modules[m] !== false;
  const state = (b: boolean) => t(lang, b ? 'central.on' : 'central.off');
  switch (cat) {
    case 'comandos': {
      const prefix = cfg?.prefix || '!';
      const lines = COMMANDS
        .filter((c) => !cfg || cfg.commandToggles[c] !== false)
        .map((c) => `\`/${c}\` ${t(lang, 'central.commands.or')} \`${prefix}${c}\` — ${t(lang, `central.cmd.${c}`)}`);
      return `**${t(lang, 'central.commands.title')}**\n${lines.join('\n') || t(lang, 'central.commands.none')}`;
    }
    case 'sistemas': {
      const ticketsState = on('tickets')
        ? `${state(true)}, ${t(lang, cfg?.ticketChannelId ? 'central.configured' : 'central.notConfigured')}`
        : state(false);
      return [
        `**${t(lang, 'central.systems.title')}**`,
        t(lang, 'central.sys.tickets', { state: ticketsState }),
        t(lang, 'central.sys.moderation', { state: state(on('moderacao')) }),
        t(lang, 'central.sys.welcome', { state: state(on('boas-vindas') && !!cfg?.welcomeChannelId) }),
        t(lang, 'central.sys.autorole', { state: state(!!cfg?.autoroleId) }),
        t(lang, 'central.sys.levels', { state: state(on('niveis')) }),
      ].join('\n');
    }
    case 'site':
      return `**${t(lang, 'central.site.title')}**\n${t(lang, 'central.site.text')}`;
    case 'vip': {
      const active = vip.plan && vip.expiresAt && new Date(vip.expiresAt) > new Date();
      const status = active
        ? t(lang, 'central.vip.active', { plan: vip.plan!, date: new Date(vip.expiresAt!).toLocaleDateString(lang || 'pt-BR') })
        : t(lang, 'central.vip.none');
      return `**${t(lang, 'central.vip.title')}**\n${t(lang, 'central.vip.text')}\n${status}`;
    }
    default: {
      const ativos = (['tickets', 'niveis', 'moderacao', 'boas-vindas', 'utilidades'] as const)
        .filter((m) => on(m) && (m !== 'utilidades' || COMMANDS.some((c) => !cfg || cfg.commandToggles[c] !== false)))
        .map((m) => m === 'tickets' ? 'Tickets' : t(lang, `module.${m}`)).join(' · ');
      return `${t(lang, 'central.home.text', { viptail: vip.configured ? t(lang, 'central.home.viptail') : '' })}\n**${t(lang, 'central.home.active')}** ${ativos || t(lang, 'central.home.none')}`;
    }
  }
}

/** Central da Kurova: container V2 com accent #000000, botões de categoria
 *  em linha (cinza, ativo azul). VIP só aparece com pagamento configurado. */
export function centralContainer(opts: {
  userId: string; avatarUrl: string; category?: CentralCategory; cfg?: GuildConfig | null;
  group?: string; vip?: CentralVip;
}): ContainerBuilder {
  const vip: CentralVip = opts.vip || { configured: false };
  const cats: CentralCategory[] = vip.configured
    ? ['inicio', 'comandos', 'sistemas', 'site', 'vip']
    : ['inicio', 'comandos', 'sistemas', 'site'];
  const cat: CentralCategory = opts.category && cats.includes(opts.category) ? opts.category : 'inicio';
  const lang = opts.cfg?.language;
  const prefix = opts.cfg?.prefix || '!';
  const container = new ContainerBuilder()
    .setAccentColor(0x000000)
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## ◆ ${t(lang, 'central.title')}\n${t(lang, 'central.tagline')}\n-# ${t(lang, 'central.home.prefix')} \`${prefix}\` · ${t(lang, 'central.home.slash')}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(opts.avatarUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(categoryText(cat, opts.cfg ?? null, vip).slice(0, 3500)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      cats.map((c) => new ButtonBuilder()
        .setCustomId(`ajuda:${opts.userId}:${c}`)
        .setLabel(t(lang, `central.cat.${c}`))
        .setStyle(c === cat ? ButtonStyle.Primary : ButtonStyle.Secondary))));
  if (cat === 'comandos') {
    container.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`ajuda:${opts.userId}:grupo`)
        .setPlaceholder(t(lang, 'central.group.placeholder'))
        .addOptions(new StringSelectMenuOptionBuilder()
          .setLabel(t(lang, 'central.group.utilidades'))
          .setDescription(t(lang, 'central.group.utilidades.desc'))
          .setValue('utilidades').setDefault(true))));
  }
  if (cat === 'site') {
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel(t(lang, 'button.panel')).setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/dashboard`),
      new ButtonBuilder().setLabel(t(lang, 'button.status')).setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/status`),
      new ButtonBuilder().setLabel(t(lang, 'button.support')).setStyle(ButtonStyle.Link).setURL('https://discord.gg/Vvsh3cpQKz'),
    ));
  }
  if (cat === 'vip' && vip.configured) {
    const guildId = opts.cfg?.guildId;
    container.addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel(t(lang, 'button.buyVip')).setStyle(ButtonStyle.Link)
        .setURL(`${panelUrl()}/vip${guildId ? `?servidor=${guildId}` : ''}`),
      new ButtonBuilder().setLabel(t(lang, 'button.myVip')).setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/meu-vip`),
    ));
  }
  return container;
}

/** Container Components V2 do /ping (sem cor de destaque). */
export function pingContainer(opts: { avatarUrl: string; pingMs: number; cfg?: GuildConfig | null }): ContainerBuilder {
  const lang = opts.cfg?.language;
  const lat = opts.pingMs >= 0 ? `**${Math.round(opts.pingMs)} ms**` : `**${t(lang, 'ping.measuring')}**`;
  return new ContainerBuilder()
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# Kurova\n${emoji('fire')} ${t(lang, 'ping.text', { latency: lat })}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(opts.avatarUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(linkButtons(lang));
}
