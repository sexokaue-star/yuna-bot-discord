const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { ranking } = require('../../database/levels'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('leaderboard').setDescription('Top 10 membros por nível/XP'),
  async execute(interaction) {
    const top = ranking(10);
    if (top.length === 0) return interaction.reply(`Ninguém tem XP ainda. Fala alguma coisa no chat! ${emojiText('msg')}`);
    const linhas = top.map((p, i) => {
      const medalha = [emojiText('medalha_ouro'), emojiText('medalha_prata'), emojiText('medalha_bronze')][i] ?? `${i + 1}.`;
      return `${medalha} <@${p.userId}> — nível **${p.nivel}** (${p.totalXp}XP)`;
    });
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`${emojiText('trofeu')} Leaderboard de níveis`)
      .setDescription(linhas.join('\n'))
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
