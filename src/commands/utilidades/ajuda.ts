import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { centralContainer } from '../../services/central.js';

const ajuda: Command = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('Abre a Central da Kurova.'),
  execute: async (interaction, client) => {
    const cfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
    await interaction.reply({
      components: [centralContainer({
        userId: interaction.user.id,
        avatarUrl: client.user?.displayAvatarURL() || '',
        cfg,
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
export default ajuda;
