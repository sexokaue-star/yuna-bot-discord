const { SlashCommandBuilder } = require('discord.js');
const { embedCarregando, montarEmbedUserinfo } = require('../../utils/userinfoComponents');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('👤 Informações completas de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    // Mostra o carregamento primeiro e edita com o resultado (que nem o Zany)
    await interaction.reply({ embeds: [embedCarregando(user.username, interaction.guildId)] });
    const res = await montarEmbedUserinfo(
      interaction.client,
      interaction.guild,
      user.id,
      interaction.user,
      user,
      // O membro resolvido na interação já traz a data de entrada;
      // sem opção, é o próprio executor (interaction.member).
      interaction.options.getMember('usuario') ?? interaction.member ?? undefined,
    );
    if (!res) {
      await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível encontrar esse usuário.`, embeds: [] });
      return;
    }
    await interaction.editReply({
      content: res.aviso ?? undefined,
      embeds: [res.embed],
      components: res.components,
    });
  },
};
