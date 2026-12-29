import { Events, type GuildMember, type TextChannel } from 'discord.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { renderTemplate } from '../services/guildLogic.js';
import { logger } from '../utils/logger.js';
import { t } from '../locales/index.js';
import { isSafeAutorole } from '../services/guildLogic.js';

const guildMemberAdd: BotEvent = {
  name: Events.GuildMemberAdd,
  execute: async (_client: KurovaClient, member: GuildMember) => {
    const cfg = await getGuildConfig(member.guild.id);
    // Cargo automático
    const autorole = cfg.autoroleId ? member.guild.roles.cache.get(cfg.autoroleId) : undefined;
    if (autorole && !autorole.managed && isSafeAutorole(autorole.permissions.bitfield) && !member.user.bot) {
      await member.roles.add(autorole.id, t(cfg.language, 'autorole.reason')).catch((e) =>
        logger.warn(`Autorole falhou em ${member.guild.id}: ${e?.message || e}`));
    }
    // Boas-vindas
    if (cfg.modules['boas-vindas'] && cfg.welcomeChannelId) {
      const channel = member.guild.channels.cache.get(cfg.welcomeChannelId) as TextChannel | undefined;
      if (channel?.isTextBased()) {
        const text = renderTemplate(
          cfg.welcomeMessage || t(cfg.language, 'welcome.default'),
          { usuario: `<@${member.id}>`, servidor: member.guild.name, membros: member.guild.memberCount });
        await channel.send({ content: text.slice(0, 2000), allowedMentions: { parse: [], users: [member.id], roles: [] } })
          .catch((e) => logger.warn(`Boas-vindas falhou em ${member.guild.id}: ${e?.message || e}`));
      }
    }
  },
};
export default guildMemberAdd;
