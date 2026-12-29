import type { Guild } from "discord.js";
import { guildService } from "../modules/shared.js";
import { logger } from "../utils/logger.js";

/** Ao entrar num servidor, registra a guild e as configurações padrão no banco. */
export async function onGuildCreate(guild: Guild): Promise<void> {
  try {
    const service = guildService();
    await service.registerGuild(guild.id, guild.name);
    logger.info(`Servidor registrado: ${guild.name} (${guild.id}), ${guild.memberCount} membros.`);
  } catch (error) {
    logger.error(`Falha ao registrar servidor ${guild.id}`, error);
  }
}
