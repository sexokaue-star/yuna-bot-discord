const { SlashCommandBuilder } = require('discord.js');
const { DAILY_VALOR, DAILY_COOLDOWN_MS, addMoedas, getCooldown, setCooldown, tempoRestante } = require('../../database/economy'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('daily').setDescription('Resgata 100 moedas por dia'),
  async execute(interaction) {
    const ultimo = getCooldown('daily', interaction.user.id);
    const falta = DAILY_COOLDOWN_MS - (Date.now() - ultimo);
    if (falta > 0) {
      return interaction.reply({ content: `${emojiText('apagar')} Você já resgatou hoje! Volta em **${tempoRestante(falta)}**.`, ephemeral: true });
    }
    const total = addMoedas(interaction.user.id, DAILY_VALOR);
    setCooldown('daily', interaction.user.id);
    await interaction.reply(`${emojiText('presente')} Você ganhou **${DAILY_VALOR} moedas**! Saldo atual: **${total} moedas**.`);
  },
};
