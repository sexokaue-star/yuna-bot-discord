const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { getCarteira } = require('../../database/economy');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('saldo')
    .setDescription('Mostra suas moedas (ou de outro usuário)')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const c = getCarteira(user.id);
    const embed = new EmbedBuilder()
      .setTitle(`🪙 Saldo de ${user.tag}`)
      .setDescription(`**${c.moedas} moedas**`)
      .setColor(0xf59e0b);
    await interaction.reply({ embeds: [embed] });
  },
};
