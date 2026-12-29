import { Events, MessageFlags, PermissionFlagsBits, type Message, type TextChannel } from 'discord.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { addXp, getGuildConfig, type GuildConfig } from '../database/index.js';
import { MOD_REASON, checkMessage, isSpam, xpReady, type ModerationHit } from '../services/guildLogic.js';
import { emoji } from '../config/emojis.js';
import { isMentionOnly, parsePrefixCommand } from '../services/prefix.js';
import { logger } from '../utils/logger.js';

async function logToGuild(message: Message, cfg: GuildConfig, hit: Exclude<ModerationHit, null>) {
  if (!cfg.logChannelId) return;
  const channel = message.guild?.channels.cache.get(cfg.logChannelId) as TextChannel | undefined;
  if (!channel?.isTextBased()) return;
  await channel.send({
    content: `${emoji('shield')} **Moderação** — mensagem de <@${message.author.id}> removida em <#${message.channelId}>: ${MOD_REASON[hit]}.`,
    allowedMentions: { parse: [] },
  }).catch(() => undefined);
}

const messageCreate: BotEvent = {
  name: Events.MessageCreate,
  execute: async (client: KurovaClient, message: Message) => {
    if (!message.guild || message.author.bot || !message.member) return;
    const cfg = await getGuildConfig(message.guild.id);

    // Moderação (quem gerencia o servidor não é moderado)
    const exempt = message.member.permissions.has(PermissionFlagsBits.ManageGuild);
    if (cfg.modules['moderacao'] && !exempt) {
      let hit = checkMessage(cfg, message.content);
      if (!hit && cfg.antiSpam && isSpam(message.guild.id, message.author.id)) hit = 'spam';
      if (hit) {
        await message.delete().catch(() => undefined);
        await logToGuild(message, cfg, hit);
        return; // mensagem removida não ganha XP
      }
    }

    // Menção sozinha: responde o prefixo atual do servidor.
    if (client.user && isMentionOnly(message.content, client.user.id)) {
      await message.reply({
        content: `Meu prefixo aqui é \`${cfg.prefix}\` — tenta \`${cfg.prefix}ajuda\` ou \`/ajuda\`.`,
        allowedMentions: { repliedUser: false },
      }).catch(() => undefined);
      return;
    }

    // Comando de prefixo (mesma função do slash, resposta pública).
    const parsed = parsePrefixCommand(message.content, cfg.prefix);
    const cmd = parsed ? client.commands.get(parsed.name) : undefined;
    if (parsed && cmd?.run) {
      if (!cfg.modules['utilidades'] || cfg.commandToggles[parsed.name] === false) {
        await message.reply({
          content: 'Esse comando está desligado neste servidor. Um administrador pode ligar no painel da Kurova.',
          allowedMentions: { repliedUser: false },
        }).catch(() => undefined);
        return;
      }
      await cmd.run({
        userId: message.author.id,
        guildId: message.guild.id,
        reply: async ({ components }) => {
          await message.reply({
            components: components as never,
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { repliedUser: false },
          });
        },
      }, client);
      return; // comando não ganha XP
    }

    // Níveis / XP
    if (cfg.modules['niveis'] && xpReady(message.guild.id, message.author.id)) {
      const result = await addXp(message.guild.id, message.author.id,
        message.member.displayName || message.author.username, cfg.xpPerMessage)
        .catch((e) => { logger.warn(`XP falhou: ${e?.message || e}`); return null; });
      if (result?.leveledUp) {
        const targetId = cfg.levelUpChannelId || message.channelId;
        const channel = message.guild.channels.cache.get(targetId) as TextChannel | undefined;
        if (channel?.isTextBased()) {
          await channel.send({
            content: `${emoji('star')} <@${message.author.id}> subiu para o nível **${result.level}**!`,
            allowedMentions: { users: [message.author.id] },
          }).catch(() => undefined);
        }
      }
    }
  },
};
export default messageCreate;
