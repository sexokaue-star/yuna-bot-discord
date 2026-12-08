const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerConfigBoasVindas } = require('../../utils/boasVindasComponents');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Configurações do servidor (só admin)')
    .addSubcommand((s) =>
      s.setName('boas-vindas').setDescription('Abrir o painel de boas-vindas (só você vê)'),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'boas-vindas') {
      await interaction.reply({
        components: [containerConfigBoasVindas(interaction.guild)],
        flags: MessageFlags.IsComponentsV2,
        ephemeral: true,
      });
    }
  },
};
