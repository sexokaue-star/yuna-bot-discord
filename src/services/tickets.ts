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
