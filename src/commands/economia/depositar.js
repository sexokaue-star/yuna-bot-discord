const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { addBanco, addMoedas, formatar, getCarteira } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('depositar')
    .setDescription('Guarda moedas no banco (não entram em apostas nem transferências)')
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas guardar').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor');
    const carteira = getCarteira(interaction.user.id);
    if (carteira.moedas < valor) {
      return interaction.reply({ content: `${emojiText('status_off')} Você só tem **${formatar(carteira.moedas)} moedas** na carteira.`, ephemeral: true });
    }
    addMoedas(interaction.user.id, -valor);
    const banco = addBanco(interaction.user.id, valor);
    const atual = getCarteira(interaction.user.id);
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`${emojiText('caixa')} Banco`)
      .setDescription(
        `Você guardou **${formatar(valor)} moedas** no banco!\n\n`
        + `**Carteira:** ${formatar(atual.moedas)} moedas\n`
        + `**Banco:** ${formatar(banco)} moedas`,
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
