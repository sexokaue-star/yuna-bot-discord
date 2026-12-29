import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { centralContainer, type CentralCategory } from '../services/central.js';
import { t } from '../locales/index.js';

// Persistente: roteado pelo customId em interactionCreate, sem coletor.
// customId = ajuda:<id de quem chamou o /ajuda> — só essa pessoa usa o menu.
const ajudaMenu: ComponentHandler = {
  prefix: 'ajuda:',
  execute: async (interaction: StringSelectMenuInteraction, client) => {
    const ownerId = interaction.customId.split(':')[1];
    if (interaction.user.id === ownerId) await interaction.deferUpdate().catch(() => undefined);
    const cfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: t(cfg?.language, 'menu.notYours'),
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.editReply({
      components: [centralContainer({
        userId: ownerId,
        avatarUrl: client.user?.displayAvatarURL() || 'https://cdn.discordapp.com/embed/avatars/0.png',
        category: (interaction.values[0] || 'inicio') as CentralCategory,
        cfg,
      })],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
export default ajudaMenu;
