import { PermissionFlagsBits, type Guild, type GuildMember, type Message, type TextChannel } from "discord.js";
import { PrismaGuildRepository } from "../database/repositories/guildRepository.js";
import { PrismaModuleConfigRepository } from "../database/repositories/moduleConfigRepository.js";
import { PrismaModerationRepository } from "../database/repositories/moderationRepository.js";
import { PrismaSuggestionRepository } from "../database/repositories/suggestionRepository.js";
import { PrismaLevelsRepository } from "../database/repositories/levelsRepository.js";
import { PrismaTicketRepository } from "../database/repositories/ticketRepository.js";
import { PrismaEconomyRepository } from "../database/repositories/economyRepository.js";
import { LevelService, checkLevelRole } from "../services/levelService.js";
import { TicketService } from "../services/ticketService.js";
import { EconomyService } from "../services/economyService.js";
import { AutoroleService, checkAutorole } from "../services/autoroleService.js";
import { ModerationService } from "../services/moderationService.js";
import { SuggestionService } from "../services/suggestionService.js";
import { GreetingService } from "../services/greetingService.js";
import { guildConfigCache } from "../services/guildConfigCache.js";
import { GuildService } from "../services/guildService.js";
import { LogService, type LogEventId } from "../services/logService.js";
import { logger } from "../utils/logger.js";

/**
 * Fábricas de produção: todos os serviços compartilham o mesmo cache
 * em memória (guildConfigCache), então painel, eventos e comandos leem
 * a mesma cópia e qualquer escrita invalida/atualiza para todos.
 */
export const guildService = () => new GuildService(new PrismaGuildRepository(), guildConfigCache);
export const moduleRepo = () => new PrismaModuleConfigRepository();
export const greetingService = () => new GreetingService(moduleRepo(), guildConfigCache);
export const autoroleService = () => new AutoroleService(moduleRepo(), guildConfigCache);
export const logService = () => new LogService(moduleRepo(), guildConfigCache);
export const moderationService = () => new ModerationService(new PrismaModerationRepository(), guildConfigCache);
export const suggestionService = () => new SuggestionService(new PrismaSuggestionRepository(), guildConfigCache);
// LevelService guarda o cooldown de XP em memória: precisa ser instância única.
const levelServiceInstance = new LevelService(new PrismaLevelsRepository(), guildConfigCache);
export const levelService = () => levelServiceInstance;
export const ticketService = () => new TicketService(new PrismaTicketRepository(), guildConfigCache);
export const economyService = () => new EconomyService(new PrismaEconomyRepository());

async function sendToChannel(guild: Guild, channelId: string, content: string): Promise<void> {
  const channel = guild.channels.cache.get(channelId) ?? (await guild.channels.fetch(channelId).catch(() => null));
  if (!channel?.isTextBased() || channel.isDMBased()) return;
  const me = guild.members.me;
  if (me && !channel.permissionsFor(me)?.has(PermissionFlagsBits.SendMessages)) {
    logger.warn(`Sem permissão de enviar em ${channelId} (${guild.id}).`);
    return;
  }
  await (channel as TextChannel).send({ content, allowedMentions: { parse: ["users"] } });
}

export async function handleGreeting(kind: "welcome" | "goodbye", member: GuildMember): Promise<void> {
  try {
    await guildService().registerGuild(member.guild.id, member.guild.name);
    const toggles = await guildService().getToggles(member.guild.id);
    const service = greetingService();
    const config = await service.getConfig(kind, member.guild.id);
    const built = service.buildMessage(kind, toggles[kind], config, {
      userMention: `<@${member.id}>`, userName: member.user.username,
      serverName: member.guild.name, memberCount: member.guild.memberCount,
    });
    if (built) await sendToChannel(member.guild, built.channelId, built.content);
  } catch (error) { logger.error(`Falha em ${kind} (${member.guild.id})`, error); }
}

export async function handleAutorole(member: GuildMember): Promise<void> {
  try {
    const toggles = await guildService().getToggles(member.guild.id);
    const config = await autoroleService().getConfig(member.guild.id);
    const role = config.roleId ? member.guild.roles.cache.get(config.roleId) : undefined;
    const me = member.guild.members.me;
    const check = checkAutorole({
      enabled: toggles.autorole, roleId: config.roleId, memberIsBot: member.user.bot,
      botCanManageRoles: me?.permissions.has(PermissionFlagsBits.ManageRoles) ?? false,
      roleExists: Boolean(role), roleManaged: role?.managed ?? false,
      botHighestRolePosition: me?.roles.highest.position ?? 0, rolePosition: role?.position ?? 0,
    });
    if (!check.ok || !role) {
      if (toggles.autorole && config.roleId) logger.warn(`Autorole não aplicado em ${member.guild.id}: ${check.reason}`);
      return;
    }
    await member.roles.add(role, "Kurova autorole");
  } catch (error) { logger.error(`Falha no autorole (${member.guild.id})`, error); }
}

export async function writeLog(guild: Guild, event: LogEventId, title: string, lines: string[]): Promise<void> {
  try {
    const toggles = await guildService().getToggles(guild.id);
    const service = logService();
    const config = await service.getConfig(guild.id);
    const channelId = service.destination(toggles.logs, config, event);
    if (channelId) await sendToChannel(guild, channelId, service.format(title, lines));
  } catch (error) { logger.error(`Falha ao gravar log ${event} (${guild.id})`, error); }
}

/** Log de moderação: vai pro canal de logs se o módulo logs estiver ligado. */
export async function writeModerationLog(guild: Guild, title: string, lines: string[]): Promise<void> {
  try {
    const toggles = await guildService().getToggles(guild.id);
    if (!toggles.logs) return;
    const service = logService();
    const config = await service.getConfig(guild.id);
    if (config.channelId) await sendToChannel(guild, config.channelId, service.format(title, lines));
  } catch (error) { logger.error(`Falha ao gravar log de moderação (${guild.id})`, error); }
}

/**
 * XP por mensagem: só escreve no banco quando o cooldown libera.
 * Ao subir de nível, anuncia e entrega cargos de nível (com hierarquia).
 */
export async function handleMessageXp(message: Message): Promise<void> {
  try {
    if (!message.guild || message.author.bot || !message.member) return;
    const guild = message.guild;
    const toggles = await guildService().getToggles(guild.id);
    if (!toggles.levels) return;
    const service = levelService();
    const config = await service.getConfig(guild.id);
    const result = await service.awardMessageXp(guild.id, message.author.id, config);
    if (!result.granted || !result.leveledUp) return;

    const announceChannelId = config.announceChannelId ?? message.channelId;
    await sendToChannel(
      guild, announceChannelId,
      `<@${message.author.id}> subiu para o nível **${result.level}**.`,
    );

    const earned = await service.rolesEarned(guild.id, result.level);
    const me = guild.members.me;
    for (const { roleId } of earned) {
      const role = guild.roles.cache.get(roleId);
      const check = checkLevelRole({
        roleExists: Boolean(role), roleManaged: role?.managed ?? false,
        botCanManageRoles: me?.permissions.has(PermissionFlagsBits.ManageRoles) ?? false,
        botHighestRolePosition: me?.roles.highest.position ?? 0,
        rolePosition: role?.position ?? 0,
        memberHasRole: message.member.roles.cache.has(roleId),
      });
      if (!check.ok || !role) {
        if (check.reason !== "membro já tem o cargo") {
          logger.warn(`Cargo de nível não entregue em ${guild.id}: ${check.reason}`);
        }
        continue;
      }
      await message.member.roles.add(role, `Kurova: nível ${result.level}`).catch((error) =>
        logger.error(`Falha ao entregar cargo de nível (${guild.id})`, error));
    }
  } catch (error) { logger.error("Falha ao conceder XP", error); }
}

/** AFK: avisa quem menciona ausente; falar remove o próprio AFK. Anti-raid: menções em massa. */
export async function handleAfkAndAntiraid(message: Message): Promise<void> {
  try {
    if (!message.guild || message.author.bot) return;
    const { db } = await import("../database/repositories/legacyRepository.js");
    const own = await db().guildMember.findUnique({ where: { guildId_userId: { guildId: message.guild.id, userId: message.author.id } } }).catch(() => null);
    if (own?.afkReason) {
      await db().guildMember.update({ where: { guildId_userId: { guildId: message.guild.id, userId: message.author.id } }, data: { afkReason: null, afkSince: null } }).catch(() => undefined);
    }
    for (const user of message.mentions.users.values()) {
      if (user.id === message.author.id || user.bot) continue;
      const row = await db().guildMember.findUnique({ where: { guildId_userId: { guildId: message.guild.id, userId: user.id } } }).catch(() => null);
      if (row?.afkReason) {
        await message.reply({ content: `<@${user.id}> está ausente: ${row.afkReason}`, allowedMentions: { parse: [] } }).catch(() => undefined);
      }
    }
    const cfg = await db().antiraidConfig.findUnique({ where: { guildId: message.guild.id } }).catch(() => null);
    if (cfg?.enabled && cfg.maxMentions > 0 && message.mentions.users.size > cfg.maxMentions
      && message.member?.moderatable && !message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      await message.member.timeout(cfg.timeoutMinutes * 60_000, "Kurova anti-raid: menções em massa").catch(() => undefined);
      await writeModerationLog(message.guild, "Anti-raid", [`<@${message.author.id}> de castigo por ${cfg.timeoutMinutes}min (menções em massa).`]);
    }
  } catch (error) { logger.error("Falha em AFK/anti-raid", error); }
}

const joinWindow = new Map<string, number[]>();
/** Anti-raid na entrada: conta nova ou enxurrada de entradas expulsa (nunca bane). */
export async function handleAntiraidJoin(member: GuildMember): Promise<boolean> {
  try {
    if (member.user.bot || member.id === member.guild.ownerId) return false;
    const { db } = await import("../database/repositories/legacyRepository.js");
    const cfg = await db().antiraidConfig.findUnique({ where: { guildId: member.guild.id } }).catch(() => null);
    if (!cfg?.enabled) return false;
    const now = Date.now();
    const window = (joinWindow.get(member.guild.id) ?? []).filter((t) => now - t < 60_000);
    window.push(now); joinWindow.set(member.guild.id, window);
    const accountAgeDays = (now - member.user.createdTimestamp) / 86_400_000;
    const tooNew = cfg.minAccountAgeDays > 0 && accountAgeDays < cfg.minAccountAgeDays;
    const raid = cfg.maxJoinsPerMinute > 0 && window.length > cfg.maxJoinsPerMinute;
    if ((tooNew || raid) && member.kickable) {
      await member.kick("Kurova anti-raid").catch(() => undefined);
      await writeModerationLog(member.guild, "Anti-raid", [`<@${member.id}> expulso na entrada (${tooNew ? "conta nova" : "enxurrada de entradas"}).`]);
      return true;
    }
  } catch (error) { logger.error("Falha no anti-raid de entrada", error); }
  return false;
}
