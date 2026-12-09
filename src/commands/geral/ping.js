const { SlashCommandBuilder } = require('discord.js'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('🏓 Veja a latência da Yuna'),
  async execute(interaction) {
    await interaction.reply(`${emojiText('raquete')} Pong! Latência: **${interaction.client.ws.ping}ms**`);
  },
};
