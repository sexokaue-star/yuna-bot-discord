const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerAvatar } = require('../../utils/userinfoComponents');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('🖼️ Veja o avatar de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    await interaction.reply({
      components: [containerAvatar(user)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
