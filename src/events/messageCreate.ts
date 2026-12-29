import { Events, MessageFlags, PermissionFlagsBits, type Message, type TextChannel } from 'discord.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { addXp, getGuildConfig, recordMessageActivity, snapshotProfile, type GuildConfig } from '../database/index.js';
import { MOD_REASON_KEY, checkMessage, isSpam, xpReady, type ModerationHit } from '../services/guildLogic.js';
import { t } from '../locales/index.js';
import { emoji } from '../config/emojis.js';
import { isMentionOnly, parsePrefixCommand } from '../services/prefix.js';
import { logger } from '../utils/logger.js';

async function logToGuild(message: Message, cfg: GuildConfig, hit: Exclude<ModerationHit, null>) {
  if (!cfg.logChannelId) return;
  const channel = message.guild?.channels.cache.get(cfg.logChannelId) as TextChannel | undefined;
  if (!channel?.isTextBased()) return;
  await channel.send({
    content: `${emoji('shield')} ${t(cfg.language, 'mod.log', { userId: message.author.id, channelId: message.channelId, reason: t(cfg.language, MOD_REASON_KEY[hit]) })}`,
    allowedMentions: { parse: [] },
  }).catch(() => undefined);
}

const messageCreate: BotEvent = {
  name: Events.MessageCreate,
  execute: async (client: KurovaClient, message: Message) => {
    if (!message.guild || message.author.bot || !message.member) return;
    const cfg = await getGuildConfig(message.guild.id);
    // Histórico: só horário + canal (nunca o conteúdo) e snapshot do perfil.
    void recordMessageActivity(message.author.id, message.guild.id, message.guild.name,
      'name' in message.channel ? String(message.channel.name) : message.channelId).catch(() => undefined);
    void snapshotProfile(message.author, message.member).catch(() => undefined);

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
        content: t(cfg.language, 'prefix.mention', { prefix: cfg.prefix }),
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
          content: t(cfg.language, 'command.disabled'),
          allowedMentions: { repliedUser: false },
        }).catch(() => undefined);
        return;
      }
      await cmd.run({
        userId: message.author.id,
        guildId: message.guild.id,
        args: parsed.args,
        targetUser: message.mentions.users.first() ?? null,
        reply: async ({ components, embeds, content }) => {
          const sent = await message.reply({
            content: content || undefined,
            embeds: embeds as never,
            components: components as never,
            // Embed (userinfo) não usa Components V2; os demais comandos sim.
            ...(embeds?.length ? {} : { flags: MessageFlags.IsComponentsV2 }),
            allowedMentions: { parse: [], repliedUser: false },
          });
          return { edit: async ({ components: next, embeds: nextEmbeds, content: nextContent }) => {
            await sent.edit({
              content: nextContent ?? '', embeds: nextEmbeds as never,
              components: next as never,
              ...(nextEmbeds?.length ? {} : { flags: MessageFlags.IsComponentsV2 }),
              allowedMentions: { parse: [] },
            });
          } };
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
            content: `${emoji('star')} ${t(cfg.language, 'level.up', { userId: message.author.id, level: result.level })}`,
            allowedMentions: { parse: [], users: [message.author.id], roles: [] },
          }).catch(() => undefined);
        }
      }
    }
  },
};
export default messageCreate;
