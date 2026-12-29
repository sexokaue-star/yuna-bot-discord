import { Events, type GuildMember, type PartialGuildMember, type TextChannel } from 'discord.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { renderTemplate } from '../services/guildLogic.js';
import { logger } from '../utils/logger.js';

const guildMemberRemove: BotEvent = {
  name: Events.GuildMemberRemove,
  execute: async (_client: KurovaClient, member: GuildMember | PartialGuildMember) => {
    const cfg = await getGuildConfig(member.guild.id);
    if (!cfg.modules['boas-vindas'] || !cfg.goodbyeChannelId) return;
    const channel = member.guild.channels.cache.get(cfg.goodbyeChannelId) as TextChannel | undefined;
    if (!channel?.isTextBased()) return;
    const text = renderTemplate(
      cfg.goodbyeMessage || '{usuario} saiu do {servidor}.',
      { usuario: member.user?.username || 'Alguém', servidor: member.guild.name, membros: member.guild.memberCount });
    await channel.send({ content: text.slice(0, 2000), allowedMentions: { parse: [] } })
      .catch((e) => logger.warn(`Despedida falhou em ${member.guild.id}: ${e?.message || e}`));
  },
};
export default guildMemberRemove;
