// /cla — crie ou entre em um clã e junte moedas no tesouro.
// Painel público; só quem executou interage nos botões e menus
// (handler em events/claInteractions.js). Funciona em servidor e DM.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerCla } = require('../../systems/cla/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cla')
    .setDescription('Crie ou entre em um clã'),

  async execute(interaction) {
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerCla(interaction.user.id, avatarUrl, { guildId: interaction.guildId ?? null })],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
