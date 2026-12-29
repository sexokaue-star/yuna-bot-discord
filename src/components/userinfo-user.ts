import { MessageFlags, type UserSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { buildUserinfoData, userinfoPayload } from '../commands/utilidades/userinfo.js';
import { t } from '../locales/index.js';

// Segundo select da referência: "Ver informações de outros membros no
// servidor." Abre o userinfo do membro escolhido em mensagem efêmera nova.
// customId = userinfo-user:<quem pediu>:<servidor>
const userinfoUserSelect: ComponentHandler = {
  prefix: 'userinfo-user:',
  execute: async (interaction: UserSelectMenuInteraction, client) => {
    const [, requesterId, guildId] = interaction.customId.split(':');
    const cfg = guildId ? await getGuildConfig(guildId).catch(() => null) : null;
    if (interaction.user.id !== requesterId) {
      await interaction.reply({
        content: t(cfg?.language, 'userinfo.notYours'),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const targetId = interaction.values[0];
    if (!targetId) return;
    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => undefined);
    const data = await buildUserinfoData(client, targetId, requesterId,
      interaction.user.displayName || interaction.user.username,
      guildId || interaction.guildId, 'profile', true).catch(() => null);
    if (!data) {
      await interaction.editReply({ content: t(cfg?.language, 'userinfo.error') }).catch(() => undefined);
      return;
    }
    const payload = userinfoPayload(data);
    await interaction.editReply({
      content: payload.content,
      embeds: payload.embeds,
      components: payload.components as never,
      allowedMentions: { parse: [] },
    });
  },
};
export default userinfoUserSelect;
