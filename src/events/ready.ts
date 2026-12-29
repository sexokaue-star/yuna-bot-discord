import { Events } from 'discord.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { logger } from '../utils/logger.js';

const ready: BotEvent = {
  name: Events.ClientReady,
  once: true,
  execute: (client: KurovaClient) => {
    logger.info(`Kurova online como ${client.user?.tag} em ${client.guilds.cache.size} servidor(es).`);
    logger.info(`${client.commands.size} comando(s) registrados.`);
  },
};
export default ready;
