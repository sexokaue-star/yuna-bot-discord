const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulsa um membro (só moderação)')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem expulsar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo'))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario');
    const motivo = interaction.options.getString('motivo') ?? 'Sem motivo';
    const member = interaction.guild.members.cache.get(user.id);
    if (!member) return interaction.reply({ content: `${emojiText('status_off')} Usuário não está no servidor.`, ephemeral: true });
    if (!member.kickable) return interaction.reply({ content: `${emojiText('status_off')} Não consigo expulsar esse membro.`, ephemeral: true });
    await member.kick(motivo);
    await interaction.reply(`${emojiText('bota')} ${user.tag} foi expulso. Motivo: ${motivo}`);
  },
};
