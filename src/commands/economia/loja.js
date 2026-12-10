// /loja — Loja da Yuna: temas para os cartões, pagos com as moedas
// da carteira. Painel V2 efêmero (só quem executou vê); a compra
// passa por confirmação (lojaInteractions.js), com o saldo
// revalidado na hora e o débito atômico. Equipar é grátis após a
// compra; o Padrão é grátis e sempre pode ser equipado.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerLoja } = require('../../systems/loja/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loja')
    .setDescription('🛍️ Compre temas para os seus cartões com suas moedas'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerLoja(interaction.user.id)],
      flags: MessageFlags.IsComponentsV2,
      ephemeral: true,
    });
  },
};
