// /loja — o HUB ÚNICO da Loja da Kurova: temas, inventário e banner
// personalizado num só comando, com select menu no topo para trocar
// de seção. Painel V2 efêmero (só quem executou vê); a compra passa
// por confirmação (lojaInteractions.js), com o saldo revalidado na
// hora e o débito atômico. Equipar é grátis após a compra; o Padrão
// é grátis e sempre pode ser equipado. O banner custa 150 moedas
// por mudança, com cooldown de 1h; remover é grátis.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerLojaHub } = require('../../systems/loja/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loja')
    .setDescription('🛍️ Loja: temas, inventário, banner e cor de fundo do perfil'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerLojaHub(interaction.user.id, 'comprar', null, interaction.guildId)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
