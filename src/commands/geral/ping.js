const { SlashCommandBuilder } = require('discord.js'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Mostra a latência do bot'),
  async execute(interaction) {
    await interaction.reply(`${emojiText('raquete')} Pong! Latência: **${interaction.client.ws.ping}ms**`);
  },
};
