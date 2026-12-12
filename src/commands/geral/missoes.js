// /missoes — 3 missões por dia com recompensa em moedas e XP.
// Painel público; só quem executou interage nos botões (handler em
// events/missoesInteractions.js). Funciona em servidor e DM.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerMissoes } = require('../../systems/missoes/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('missoes')
    .setDescription('Veja e resgate suas missões diárias'),

  async execute(interaction) {
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerMissoes(interaction.user.id, interaction.guildId ?? null, avatarUrl)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
