const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { rankingMoedas } = require('../../database/economy'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('top').setDescription('Top 10 membros mais ricos'),
  async execute(interaction) {
    const top = rankingMoedas(10);
    if (top.length === 0) return interaction.reply(`Ninguém tem moedas ainda. Use \`/daily\` pra começar! ${emojiText('moeda')}`);
    const linhas = top.map((p, i) => {
      const medalha = [emojiText('medalha_ouro'), emojiText('medalha_prata'), emojiText('medalha_bronze')][i] ?? `${i + 1}.`;
      return `${medalha} <@${p.userId}> — **${p.moedas} moedas**`;
    });
    const embed = new EmbedBuilder()
      .setTitle(`${emojiText('moeda')} Top mais ricos`)
      .setDescription(linhas.join('\n'))
      .setColor(0xf59e0b);
    await interaction.reply({ embeds: [embed] });
  },
};
