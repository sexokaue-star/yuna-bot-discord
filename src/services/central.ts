import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, SectionBuilder,
  SeparatorBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  TextDisplayBuilder, ThumbnailBuilder,
} from 'discord.js';
import type { GuildConfig } from '../database/index.js';
import { emoji } from '../config/emojis.js';

export type CentralCategory = 'inicio' | 'comandos' | 'niveis' | 'moderacao' | 'boas-vindas';

const LABELS: Record<CentralCategory, string> = {
  inicio: 'Início', comandos: 'Comandos', niveis: 'Níveis', moderacao: 'Moderação', 'boas-vindas': 'Boas-vindas',
};

export function panelUrl(): string {
  return (process.env.PUBLIC_URL || 'https://kurova-bot.onrender.com').replace(/\/$/, '');
}

function categoryText(cat: CentralCategory, cfg: GuildConfig | null): string {
  const on = (m: string) => !cfg || cfg.modules[m] !== false;
  switch (cat) {
    case 'comandos': {
      const cmds = ['ajuda', 'ping'].filter((c) => !cfg || cfg.commandToggles[c] !== false);
      const prefix = cfg?.prefix || '!';
      return `**Comandos ativos neste servidor**\n${cmds.map((c) => `\`/${c}\` ou \`${prefix}${c}\``).join(' · ') || 'Nenhum comando ativo aqui.'}`;
    }
    case 'niveis':
      return on('niveis')
        ? `**Níveis e XP**\nVocê ganha XP conversando no servidor e sobe de nível. Veja o ranking no painel.`
        : `**Níveis e XP**\nEste módulo está desligado neste servidor. Um administrador pode ligar no painel.`;
    case 'moderacao':
      return on('moderacao')
        ? `**Moderação**\nAnti-spam, anti-link e palavras bloqueadas cuidando do servidor, com registro no canal de logs.`
        : `**Moderação**\nEste módulo está desligado neste servidor. Um administrador pode ligar no painel.`;
    case 'boas-vindas':
      return on('boas-vindas')
        ? `**Boas-vindas**\nMensagem de entrada e despedida e cargo automático para quem chega.`
        : `**Boas-vindas**\nEste módulo está desligado neste servidor. Um administrador pode ligar no painel.`;
    default: {
      const ativos = [
        on('niveis') ? 'Níveis' : null,
        on('moderacao') ? 'Moderação' : null,
        on('boas-vindas') ? 'Boas-vindas' : null,
        on('utilidades') ? 'Utilidades' : null,
      ].filter(Boolean).join(' · ');
      return `Escolha uma categoria no menu abaixo.\n**Módulos ativos:** ${ativos || 'nenhum'}`;
    }
  }
}

/** Container Components V2 da Central da Kurova (sem cor de destaque). */
export function centralContainer(opts: {
  userId: string; avatarUrl: string; category?: CentralCategory; cfg?: GuildConfig | null;
}): ContainerBuilder {
  const cat = opts.category || 'inicio';
  const select = new StringSelectMenuBuilder()
    .setCustomId(`ajuda:${opts.userId}`)
    .setPlaceholder('Escolha uma categoria')
    .addOptions((Object.keys(LABELS) as CentralCategory[]).map((value) =>
      new StringSelectMenuOptionBuilder().setLabel(LABELS[value]).setValue(value).setDefault(value === cat)));
  return new ContainerBuilder()
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# Central da Kurova\n${emoji('heart')} Seu servidor, do seu jeito.`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(opts.avatarUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(categoryText(cat, opts.cfg ?? null)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel('Abrir painel').setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/dashboard`),
      new ButtonBuilder().setLabel('Suporte').setStyle(ButtonStyle.Link).setURL('https://discord.gg/Vvsh3cpQKz'),
    ));
}

/** Container Components V2 do /ping (sem cor de destaque). */
export function pingContainer(opts: { avatarUrl: string; pingMs: number }): ContainerBuilder {
  const lat = opts.pingMs >= 0 ? `**${Math.round(opts.pingMs)} ms**` : '**medindo…**';
  return new ContainerBuilder()
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `# Kurova\n${emoji('fire')} Pong! Latência com o Discord: ${lat}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(opts.avatarUrl)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel('Abrir painel').setStyle(ButtonStyle.Link).setURL(`${panelUrl()}/dashboard`),
      new ButtonBuilder().setLabel('Suporte').setStyle(ButtonStyle.Link).setURL('https://discord.gg/Vvsh3cpQKz'),
    ));
}
