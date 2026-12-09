const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { addMoedas, formatar, getCarteira } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('apostar')
    .setDescription('Aposte moedas: 50% de chance de dobrar')
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas apostar').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor');
    const carteira = getCarteira(interaction.user.id);
    if (carteira.moedas < valor) {
      return interaction.reply({ content: `${emojiText('status_off')} Você só tem **${formatar(carteira.moedas)} moedas**.`, ephemeral: true });
    }
    const ganhou = Math.random() < 0.5;
    const total = addMoedas(interaction.user.id, ganhou ? valor : -valor);
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(ganhou ? `${emojiText('festa')} Você ganhou a aposta!` : `${emojiText('moeda')} Você perdeu a aposta!`)
      .setDescription(
        ganhou
          ? `**+${formatar(valor)} moedas**\n\nSaldo: **${formatar(total)} moedas**.`
          : `**-${formatar(valor)} moedas**\n\nSaldo: **${formatar(total)} moedas**.`,
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
