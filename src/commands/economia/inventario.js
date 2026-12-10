// /inventario — o que você já comprou na Loja: equipar/desequipar
// temas, ligar/desligar a Yuna no fundo dos cartões e ver/remover
// a bio. Painel V2 efêmero (só quem executou vê); os botões são
// tratados em lojaInteractions.js.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerInventario } = require('../../systems/loja/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('inventario')
    .setDescription('🎒 Seus temas, a Yuna no fundo e a sua bio'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerInventario(interaction.user.id)],
      flags: MessageFlags.IsComponentsV2,
      ephemeral: true,
    });
  },
};
