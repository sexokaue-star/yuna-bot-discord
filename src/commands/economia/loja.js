// /loja — o HUB ÚNICO da Loja da Kurova: abre na seção Início, com
// as categorias Temas, Banners e Decorações (vitrine com prévia),
// Personalizados (fundos animados, banner próprio, cor de fundo e
// cores do perfil), Presets, Inventário e Ração do pet. Painel V2
// efêmero (só quem executou vê); compras passam por confirmação
// (lojaInteractions.js), com saldo revalidado na hora e débito
// atômico. Equipar é grátis após a compra; as opções grátis de cada
// categoria sempre podem ser usadas. O banner próprio custa 150
// moedas por mudança, com cooldown de 1h; remover é grátis.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerLojaHub } = require('../../systems/loja/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loja')
    .setDescription('Compre temas, banners e decorações e personalize seu perfil'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerLojaHub(
        interaction.user.id,
        'inicio',
        null,
        interaction.guildId,
        interaction.user.displayName ?? interaction.user.username,
      )],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
