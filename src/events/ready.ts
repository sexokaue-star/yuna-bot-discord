import { Events, MessageFlags } from 'discord.js';
import { getGuildConfig, listOpenTickets, type GuildConfig } from '../database/index.js';
import { ticketWelcomeMessage } from '../services/tickets.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';
import { logger } from '../utils/logger.js';

/** Atualiza a mensagem de boas-vindas dos tickets abertos pro visual atual
 *  (tickets abertos antes de uma mudança de visual não ficam presos no antigo). */
async function refreshOpenTickets(client: KurovaClient) {
  try {
    for (const ticket of await listOpenTickets()) {
      try {
        const guild = client.guilds.cache.get(ticket.guildId)
          ?? await client.guilds.fetch(ticket.guildId).catch(() => null);
        if (!guild || !ticket.channelId) continue;
        const channel: any = guild.channels.cache.get(ticket.channelId)
          ?? await guild.channels.fetch(ticket.channelId).catch(() => null);
        if (!channel?.isTextBased?.()) continue;
        const msgs = await channel.messages.fetch({ limit: 50 }).catch(() => null);
        const welcome = msgs?.find((m: any) => m.author?.id === client.user?.id
          && JSON.stringify(m.components ?? []).includes('ticket:claim'));
        if (!welcome) continue;
        const cfg = await getGuildConfig(ticket.guildId);
        const snapCfg = { ...cfg, ...(ticket.welcomeSnapshot || {}) } as GuildConfig;
        // Aberto mantém o estilo do snapshot; não converte V2<->embed na edição.
        const isV2 = welcome.flags?.has?.(MessageFlags.IsComponentsV2);
        const birthFormat = snapCfg.ticketInsideMessage?.format ?? snapCfg.ticketStyle;
        if ((birthFormat === 'embed') === !!isV2) continue; // formato de nascimento, sem converter
        const author = await client.users.fetch(ticket.authorId).catch(() => null);
        const claimer = ticket.claimedBy ? await client.users.fetch(ticket.claimedBy).catch(() => null) : null;
        await welcome.edit(ticketWelcomeMessage(snapCfg, {
            authorId: ticket.authorId, authorName: author?.username, typeName: ticket.typeName, subject: ticket.subject,
            description: ticket.description ?? '', claimedBy: ticket.claimedBy, claimedByName: claimer?.username, guildName: guild.name,
          }) as never);
      } catch { /* canal apagado/sem acesso: ignora */ }
    }
  } catch { /* sem banco: ignora */ }
}

const ready: BotEvent = {
  name: Events.ClientReady,
  once: true,
  execute: (client: KurovaClient) => {
    logger.info(`Kurova online como ${client.user?.tag} em ${client.guilds.cache.size} servidor(es).`);
    logger.info(`${client.commands.size} comando(s) registrados.`);
    void refreshOpenTickets(client);
  },
};
export default ready;
