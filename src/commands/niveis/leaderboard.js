const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { ranking } = require('../../database/levels');

module.exports = {
  data: new SlashCommandBuilder().setName('leaderboard').setDescription('Top 10 membros por nível/XP'),
  async execute(interaction) {
    const top = ranking(10);
    if (top.length === 0) return interaction.reply('Ninguém tem XP ainda. Fala alguma coisa no chat! 💬');
    const linhas = top.map((p, i) => {
      const medalha = ['🥇', '🥈', '🥉'][i] ?? `${i + 1}.`;
      return `${medalha} <@${p.userId}> — nível **${p.nivel}** (${p.totalXp} XP)`;
    });
    const embed = new EmbedBuilder()
      .setTitle('🏆 Leaderboard de níveis')
      .setDescription(linhas.join('\n'))
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
