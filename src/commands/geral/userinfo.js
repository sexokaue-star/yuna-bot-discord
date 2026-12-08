const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('userinfo')
    .setDescription('Mostra informações de um usuário')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const member = interaction.guild.members.cache.get(user.id);
    const embed = new EmbedBuilder()
      .setTitle(user.tag)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: 'ID', value: user.id, inline: true },
        { name: 'Conta criada', value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: 'Entrou no servidor', value: member ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : '—', inline: true },
        { name: 'Cargos', value: member ? member.roles.cache.map((r) => r.toString()).join(' ') || 'Nenhum' : '—' },
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
