const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Mostra o avatar de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const embed = new EmbedBuilder()
      .setTitle(`Avatar de ${user.tag}`)
      .setImage(user.displayAvatarURL({ size: 1024 }))
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
