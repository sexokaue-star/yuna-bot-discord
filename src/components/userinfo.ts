import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import {
  buildUserinfoData, userinfoPayload, type UserinfoView,
} from '../commands/utilidades/userinfo.js';
import { t } from '../locales/index.js';

// Persistente: roteado pelo customId em interactionCreate, sem coletor.
// customId = userinfo:<quem pediu>:<alvo>:<servidor> — só quem pediu usa o menu.
// Como na referência: a opção abre uma NOVA mensagem efêmera ("Só você pode
// ver") com a sub-vista; a mensagem original fica intacta. Vale também pro
// comando com prefixo, porque o menu é uma interação (dá pra responder
// efêmero mesmo a mensagem original sendo pública).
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
    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => undefined);
    const view = (interaction.values[0] || 'profile') as UserinfoView;
    const data = await buildUserinfoData(client, targetId, requesterId,
      interaction.user.displayName || interaction.user.username,
      guildId || interaction.guildId, view, false).catch(() => null);
    if (!data) {
      await interaction.editReply({ content: t(cfg?.language, 'userinfo.error') }).catch(() => undefined);
      return;
    }
    const payload = userinfoPayload(data);
    await interaction.editReply({
      content: payload.content,
      embeds: payload.embeds,
      components: payload.components as never,
      files: payload.files,
      allowedMentions: { parse: [] },
    });
  },
};
export default userinfoMenu;
