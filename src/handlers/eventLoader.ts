import { Events, type Client } from "discord.js";
import { onGuildCreate } from "../events/guildCreate.js";
import { onInteractionCreate } from "../events/interactionCreate.js";
import { onGuildMemberAdd, onGuildMemberRemove, onGuildMemberUpdate } from "../events/memberEvents.js";
import { onMessageDelete, onMessageUpdate } from "../events/messageEvents.js";
import { handleAfkAndAntiraid, handleMessageXp } from "../modules/shared.js";
import { logger } from "../utils/logger.js";

let loaded = false;

/** Registra cada evento uma única vez, mesmo se chamado de novo. */
export function loadEvents(client: Client): void {
  if (loaded) { logger.warn("loadEvents chamado de novo; ignorado para não duplicar eventos."); return; }
  loaded = true;
  client.once(Events.ClientReady, (ready) => {
    logger.info(`Kurova online como ${ready.user.tag} em ${ready.guilds.cache.size} servidor(es).`);
    // Desbanimento automático do /tempban.
    const sweep = async () => {
      try {
        const { db } = await import("../database/repositories/legacyRepository.js");
        const due = await db().tempBan.findMany({ where: { unbanAt: { lte: new Date() } }, take: 50 });
        for (const row of due) {
          const guild = ready.guilds.cache.get(row.guildId);
          if (guild) await guild.members.unban(row.userId, "Kurova: fim do tempban").catch(() => undefined);
          await db().tempBan.delete({ where: { guildId_userId: { guildId: row.guildId, userId: row.userId } } }).catch(() => undefined);
        }
      } catch (error) { logger.error("Falha no desbanimento automático", error); }
    };
    void sweep();
    setInterval(() => void sweep(), 60_000).unref();
  });
  client.on(Events.GuildCreate, (guild) => void onGuildCreate(guild));
  client.on(Events.InteractionCreate, (interaction) => void onInteractionCreate(interaction));
  client.on(Events.GuildMemberAdd, (member) => void onGuildMemberAdd(member));
  client.on(Events.GuildMemberRemove, (member) => void onGuildMemberRemove(member));
  client.on(Events.GuildMemberUpdate, (oldM, newM) => void onGuildMemberUpdate(oldM, newM));
  client.on(Events.MessageCreate, (message) => { void handleMessageXp(message); void handleAfkAndAntiraid(message); });
  client.on(Events.MessageDelete, (message) => void onMessageDelete(message));
  client.on(Events.MessageUpdate, (oldM, newM) => void onMessageUpdate(oldM, newM));
}
