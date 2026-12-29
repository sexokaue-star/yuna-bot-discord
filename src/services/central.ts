import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, SectionBuilder,
  SeparatorBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  TextDisplayBuilder, ThumbnailBuilder,
} from 'discord.js';
import type { GuildConfig } from '../database/index.js';
import { emoji } from '../config/emojis.js';
import { t } from '../locales/index.js';

export type CentralCategory = 'inicio' | 'comandos' | 'niveis' | 'moderacao' | 'boas-vindas' | 'utilidades';
const CATEGORIES: CentralCategory[] = ['inicio', 'comandos', 'niveis', 'moderacao', 'boas-vindas', 'utilidades'];

export function panelUrl(): string {
  return (process.env.PUBLIC_URL || 'https://kurova-bot.onrender.com').replace(/\/$/, '');
}

function linkButtons(lang: string | null | undefined) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setLabel(t(lang, 'button.panel')).setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/dashboard`),
    new ButtonBuilder().setLabel(t(lang, 'button.support')).setStyle(ButtonStyle.Link).setURL('https://discord.gg/Vvsh3cpQKz'),
  );
}

function categoryText(cat: CentralCategory, cfg: GuildConfig | null): string {
  const lang = cfg?.language;
  const on = (m: string) => !cfg || cfg.modules[m] !== false;
  switch (cat) {
    case 'comandos': {
      const cmds = ['ajuda', 'ping', 'avatar', 'banner', 'userinfo'].filter((c) => !cfg || cfg.commandToggles[c] !== false);
      const prefix = cfg?.prefix || '!';
      const list = cmds.map((c) => `\`/${c}\` ${t(lang, 'central.commands.or')} \`${prefix}${c}\``).join(' · ');
      return `**${t(lang, 'central.commands.title')}**\n${list || t(lang, 'central.commands.none')}`;
    }
    case 'niveis':
      return `**${t(lang, 'central.levels.title')}**\n${on('niveis') ? t(lang, 'central.levels.on') : t(lang, 'central.moduleOff')}`;
    case 'moderacao':
      return `**${t(lang, 'central.moderation.title')}**\n${on('moderacao') ? t(lang, 'central.moderation.on') : t(lang, 'central.moduleOff')}`;
    case 'boas-vindas':
      return `**${t(lang, 'central.welcome.title')}**\n${on('boas-vindas') ? t(lang, 'central.welcome.on') : t(lang, 'central.moduleOff')}`;
    case 'utilidades': {
      if (!on('utilidades')) return `**${t(lang, 'central.utilities.title')}**\n${t(lang, 'central.moduleOff')}`;
      const prefix = cfg?.prefix || '!';
      const cmds = ['ajuda', 'ping', 'avatar', 'banner', 'userinfo'].filter((c) => !cfg || cfg.commandToggles[c] !== false)
        .map((c) => `\`/${c}\` ${t(lang, 'central.commands.or')} \`${prefix}${c}\``).join(' · ');
      return `**${t(lang, 'central.utilities.title')}**\n${cmds ? t(lang, 'central.utilities.on', { commands: cmds }) : t(lang, 'central.commands.none')}`;
    }
    default: {
      const hasUtilityCommands = ['ajuda', 'ping', 'avatar', 'banner', 'userinfo'].some((c) => !cfg || cfg.commandToggles[c] !== false);
      const ativos = (['niveis', 'moderacao', 'boas-vindas', 'utilidades'] as const)
        .filter((m) => on(m) && (m !== 'utilidades' || hasUtilityCommands))
        .map((m) => t(lang, `module.${m}`)).join(' · ');
      const prefix = cfg?.prefix || '!';
      return `${t(lang, 'central.home.pick')}\n**${t(lang, 'central.home.prefix')}** \`${prefix}\` · ${t(lang, 'central.home.slash')}\n**${t(lang, 'central.home.active')}** ${ativos || t(lang, 'central.home.none')}`;
    }
  }
}

/** Container Components V2 da Central da Kurova (sem cor de destaque). */
export function centralContainer(opts: {
  userId: string; avatarUrl: string; category?: CentralCategory; cfg?: GuildConfig | null;
}): ContainerBuilder {
  const cat = opts.category || 'inicio';
  const lang = opts.cfg?.language;
  const select = new StringSelectMenuBuilder()
    .setCustomId(`ajuda:${opts.userId}`)
    .setPlaceholder(t(lang, 'central.placeholder'))
    .addOptions(CATEGORIES.map((value) =>
      new StringSelectMenuOptionBuilder().setLabel(t(lang, `central.cat.${value}`)).setDescription(t(lang, `central.catdesc.${value}`)).setValue(value).setDefault(value === cat)));
  return new ContainerBuilder()
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# ${t(lang, 'central.title')}\n${t(lang, 'central.tagline')}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(opts.avatarUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(categoryText(cat, opts.cfg ?? null)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(linkButtons(lang));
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
