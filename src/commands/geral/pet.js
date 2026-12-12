// /pet — adote e cuide do seu pet (1 por pessoa, global).
// Painel público; só quem executou interage nos botões e no menu
// (handler em events/petInteractions.js). Funciona em servidor e DM.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerPet } = require('../../systems/pet/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pet')
    .setDescription('Adote e cuide do seu pet'),

  async execute(interaction) {
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerPet(interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
