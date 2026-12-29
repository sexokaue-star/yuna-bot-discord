import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { centralContainer, type CentralCategory } from '../services/central.js';

// Persistente: roteado pelo customId em interactionCreate, sem coletor.
// customId = ajuda:<id de quem chamou o /ajuda> — só essa pessoa usa o menu.
const ajudaMenu: ComponentHandler = {
  prefix: 'ajuda:',
  execute: async (interaction: StringSelectMenuInteraction, client) => {
    const ownerId = interaction.customId.split(':')[1];
    if (interaction.user.id !== ownerId) {
      await interaction.reply({
        content: 'Esse menu é de quem chamou o /ajuda. Chama o /ajuda pra abrir o teu.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const cfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
    await interaction.update({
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
