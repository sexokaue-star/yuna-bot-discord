// /leaderboard em Components V2, com paginação (10 por página).
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { montarLeaderboard } = require('../../utils/leaderboardComponents');
const { responderErro } = require('../../utils/ranking');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('👑 Top 10 do servidor por nível e XP'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'O leaderboard só funciona dentro de um servidor.', ephemeral: true });
      return;
    }
    await interaction.deferReply();
    try {
      const { container } = await montarLeaderboard(interaction.client, interaction.guild, 1, interaction.user);
      await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    } catch (err) {
      await responderErro(interaction, err, 'leaderboard');
    }
  },
};
