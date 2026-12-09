const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { formatar, rankingMoedas } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('top').setDescription('💰 Top 10 membros mais ricos'),
  async execute(interaction) {
    const top = rankingMoedas(10);
    if (top.length === 0) return interaction.reply(`Ninguém tem moedas ainda. Use \`/daily\` pra começar! ${emojiText('moeda')}`);
    const linhas = top.map((p, i) => {
      const medalha = [emojiText('medalha_ouro'), emojiText('medalha_prata'), emojiText('medalha_bronze')][i] ?? `${i + 1}.`;
      return `${medalha} <@${p.userId}> — **${formatar(p.moedas)} moedas**`;
    });
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`${emojiText('moeda')} Top mais ricos`)
      .setDescription(linhas.join('\n'))
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
