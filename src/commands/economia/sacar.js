const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { addBanco, addMoedas, formatar, getCarteira } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sacar')
    .setDescription('Tira moedas do banco para a carteira')
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas sacar').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor');
    const carteira = getCarteira(interaction.user.id);
    if (carteira.banco < valor) {
      return interaction.reply({ content: `${emojiText('status_off')} Você só tem **${formatar(carteira.banco)} moedas** no banco.`, ephemeral: true });
    }
    addBanco(interaction.user.id, -valor);
    const total = addMoedas(interaction.user.id, valor);
    const atual = getCarteira(interaction.user.id);
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`${emojiText('caixa')} Banco`)
      .setDescription(
        `Você sacou **${formatar(valor)} moedas** do banco!\n\n`
        + `**Carteira:** ${formatar(total)} moedas\n`
        + `**Banco:** ${formatar(atual.banco)} moedas`,
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
