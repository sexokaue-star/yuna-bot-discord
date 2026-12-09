const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerAjuda } = require('../../utils/ajudaComponents');

module.exports = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('❓ Central de ajuda com todos os comandos'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerAjuda(interaction.client, null, interaction.user)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
