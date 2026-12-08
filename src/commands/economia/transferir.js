const { SlashCommandBuilder } = require('discord.js');
const { addMoedas, getCarteira } = require('../../database/economy'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('transferir')
    .setDescription('Transfere moedas para outro usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Para quem enviar').setRequired(true))
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const destino = interaction.options.getUser('usuario');
    const valor = interaction.options.getInteger('valor');
    if (destino.id === interaction.user.id) {
      return interaction.reply({ content: `${emojiText('status_off')} Você não pode transferir pra você mesmo.`, ephemeral: true });
    }
    if (destino.bot) {
      return interaction.reply({ content: `${emojiText('status_off')} Não dá pra transferir pra bot.`, ephemeral: true });
    }
    const carteira = getCarteira(interaction.user.id);
    if (carteira.moedas < valor) {
      return interaction.reply({ content: `${emojiText('status_off')} Você só tem **${carteira.moedas} moedas**.`, ephemeral: true });
    }
    addMoedas(interaction.user.id, -valor);
    const saldoDestino = addMoedas(destino.id, valor);
    await interaction.reply(`${emojiText('moeda')} Você enviou **${valor} moedas** para ${destino}. Saldo dele agora: **${saldoDestino} moedas**.`);
  },
};
