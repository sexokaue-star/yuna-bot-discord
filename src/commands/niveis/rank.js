const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { getPerfil, xpParaProximoNivel } = require('../../database/levels'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank')
    .setDescription('Mostra seu nível e XP (ou de outro usuário)')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const p = getPerfil(user.id);
    const necessario = xpParaProximoNivel(p.nivel);
    const barra = '▰'.repeat(Math.round((p.xp / necessario) * 10)) + '▱'.repeat(10 - Math.round((p.xp / necessario) * 10));
    const embed = new EmbedBuilder()
      .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
      .setTitle(`${emojiText('trofeu')} Rank de ${user.tag}`)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: 'Nível', value: String(p.nivel), inline: true },
        { name: 'XP', value: `${p.xp} / ${necessario}`, inline: true },
        { name: 'Total de XP', value: String(p.totalXp), inline: true },
        { name: 'Mensagens', value: String(p.mensagens), inline: true },
        { name: 'Progresso', value: barra },
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
