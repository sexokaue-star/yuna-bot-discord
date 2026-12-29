import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import {
  buildUserinfoData, userinfoPayload, type UserinfoView,
} from '../commands/utilidades/userinfo.js';
import { t } from '../locales/index.js';

// Persistente: roteado pelo customId em interactionCreate, sem coletor.
// customId = userinfo:<quem pediu>:<alvo>:<servidor> — só quem pediu usa o menu.
const userinfoMenu: ComponentHandler = {
  prefix: 'userinfo:',
  execute: async (interaction: StringSelectMenuInteraction, client) => {
    const [, requesterId, targetId, guildId] = interaction.customId.split(':');
    const cfg = guildId ? await getGuildConfig(guildId).catch(() => null) : null;
    if (interaction.user.id !== requesterId) {
      await interaction.reply({
        content: t(cfg?.language, 'userinfo.notYours'),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferUpdate().catch(() => undefined);
    const view = (interaction.values[0] || 'profile') as UserinfoView;
    const data = await buildUserinfoData(client, targetId, requesterId,
      interaction.user.displayName || interaction.user.username,
      guildId || interaction.guildId, view, false).catch(() => null);
    if (!data) return;
    const payload = userinfoPayload(data);
    await interaction.editReply({
      content: payload.content,
      embeds: payload.embeds,
      components: payload.components as never,
      allowedMentions: { parse: [] },
    });
  },
};
export default userinfoMenu;
