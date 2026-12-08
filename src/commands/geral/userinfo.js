const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerUserinfo } = require('../../utils/userinfoComponents');
const { registrarVisualizacao } = require('../../database/userinfo');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Mostra informações de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    await user.fetch().catch(() => {});
    const member = interaction.guild.members.cache.get(user.id)
      ?? await interaction.guild.members.fetch(user.id).catch(() => null);
    const perfil = registrarVisualizacao(user, member);
    await interaction.reply({
      components: [containerUserinfo(user, member, interaction.user, perfil.views)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
