import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command } from '../../structures/client.js';
import { emoji } from '../../config/emojis.js';

const ping: Command = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Mostra a latência da Kurova.'),
  execute: async (interaction, client) => {
    const ws = Math.round(client.ws.ping);
    await interaction.reply({
      content: `${emoji('fire')} Pong! Latência com o Discord: **${ws >= 0 ? `${ws} ms` : 'medindo…'}**`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
export default ping;
