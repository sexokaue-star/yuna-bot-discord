const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');


module.exports = {
  data: new SlashCommandBuilder().setName('servidor').setDescription('Mostra informações do servidor'),
  async execute(interaction) {
    const g = interaction.guild;
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(g.name)
      .setThumbnail(g.iconURL())
      .addFields(
        { name: 'ID', value: g.id, inline: true },
        { name: 'Membros', value: String(g.memberCount), inline: true },
        { name: 'Criado em', value: `<t:${Math.floor(g.createdTimestamp / 1000)}:D>`, inline: true },
        { name: 'Canais', value: String(g.channels.cache.size), inline: true },
        { name: 'Cargos', value: String(g.roles.cache.size), inline: true },
        { name: 'Dono', value: `<@${g.ownerId}>`, inline: true },
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
