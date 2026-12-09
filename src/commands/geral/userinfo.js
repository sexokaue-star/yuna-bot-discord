const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerCarregando, montarContainerUserinfo } = require('../../utils/userinfoComponents');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Mostra informações de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    // Mostra o carregamento primeiro e edita com o resultado (que nem o Zany)
    await interaction.reply({
      components: [containerCarregando(user.username)],
      flags: MessageFlags.IsComponentsV2,
    });
    const container = await montarContainerUserinfo(
      interaction.client,
      interaction.guild,
      user.id,
      interaction.user,
      user,
    );
    if (!container) {
      await interaction.editReply({ content: 'Não achei esse usuário.', components: [] });
      return;
    }
    await interaction.editReply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
