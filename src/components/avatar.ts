import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { avatarContainer, buildAvatarOpts, type AvatarView } from '../commands/utilidades/avatar.js';
import { t } from '../locales/index.js';

// Persistente: roteado pelo customId em interactionCreate, sem coletor.
// customId = avatar:<quem pediu>:<alvo>:<servidor> — só quem pediu usa o menu.
const avatarMenu: ComponentHandler = {
  prefix: 'avatar:',
  execute: async (interaction: StringSelectMenuInteraction, client) => {
    const [, requesterId, targetId, guildId] = interaction.customId.split(':');
    if (interaction.user.id === requesterId) await interaction.deferUpdate().catch(() => undefined);
    const cfg = guildId ? await getGuildConfig(guildId) : null;
    if (interaction.user.id !== requesterId) {
      await interaction.reply({
        content: t(cfg?.language, 'avatar.notYours'),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const target = await client.users.fetch(targetId).catch(() => null);
    if (!target) return;
    const opts = await buildAvatarOpts(client, target, requesterId,
      interaction.user.displayName || interaction.user.username,
      guildId || interaction.guildId, (interaction.values[0] || 'global') as AvatarView);
    await interaction.editReply({
      components: [avatarContainer(opts)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};
export default avatarMenu;
