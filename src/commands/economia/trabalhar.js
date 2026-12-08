const { SlashCommandBuilder } = require('discord.js');
const { TRABALHO_MIN, TRABALHO_MAX, TRABALHO_COOLDOWN_MS, addMoedas, getCooldown, setCooldown, tempoRestante } = require('../../database/economy'); const { emojiText } = require('../../utils/emojis');

const TRABALHOS = [
  'entregou pedidos de delivery',
  'ajudou na loja do servidor',
  'fez um freela de design',
  'lavou os pratos da cantina',
  'entregou encomendas de bicicleta',
  'organizou o estoque',
];

module.exports = {
  data: new SlashCommandBuilder().setName('trabalhar').setDescription('Trabalhe e ganhe moedas (1x por hora)'),
  async execute(interaction) {
    const ultimo = getCooldown('trabalhar', interaction.user.id);
    const falta = TRABALHO_COOLDOWN_MS - (Date.now() - ultimo);
    if (falta > 0) {
      return interaction.reply({ content: `${emojiText('apagar')} Você já trabalhou! Descanse **${tempoRestante(falta)}** e volte depois.`, ephemeral: true });
    }
    const ganho = Math.floor(Math.random() * (TRABALHO_MAX - TRABALHO_MIN + 1)) + TRABALHO_MIN;
    const trabalho = TRABALHOS[Math.floor(Math.random() * TRABALHOS.length)];
    const total = addMoedas(interaction.user.id, ganho);
    setCooldown('trabalhar', interaction.user.id);
    await interaction.reply(`${emojiText('maleta')} Você ${trabalho} e ganhou **${ganho} moedas**! Saldo atual: **${total} moedas**.`);
  },
};
