const { SlashCommandBuilder } = require('discord.js');
const { addMoedas, getCarteira } = require('../../database/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('apostar')
    .setDescription('Aposte moedas: 50% de chance de dobrar')
    .addIntegerOption((o) => o.setName('valor').setDescription('Quantas moedas apostar').setRequired(true).setMinValue(1)),
  async execute(interaction) {
    const valor = interaction.options.getInteger('valor');
    const carteira = getCarteira(interaction.user.id);
    if (carteira.moedas < valor) {
      return interaction.reply({ content: `❌ Você só tem **${carteira.moedas} moedas**.`, ephemeral: true });
    }
    const ganhou = Math.random() < 0.5;
    const total = addMoedas(interaction.user.id, ganhou ? valor : -valor);
    await interaction.reply(
      ganhou
        ? `🎉 Você ganhou a aposta! **+${valor} moedas**. Saldo: **${total} moedas**.`
        : `💸 Você perdeu a aposta! **-${valor} moedas**. Saldo: **${total} moedas**.`,
    );
  },
};
