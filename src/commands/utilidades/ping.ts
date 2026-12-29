import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../structures/client.js';
import { pingContainer } from '../../services/central.js';

const ping: Command = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Mostra a latência da Kurova.'),
  execute: async (interaction, client) => {
    await interaction.reply({
      components: [pingContainer({
        avatarUrl: client.user?.displayAvatarURL() || '',
        pingMs: client.ws.ping,
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
export default ping;
