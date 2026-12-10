const {MessageFlags, PermissionFlagsBits, SlashCommandBuilder} = require('discord.js');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('🔨 Bana um membro do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem banir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo'))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario');
    const motivo = interaction.options.getString('motivo') ?? 'Sem motivo';
    const member = interaction.guild.members.cache.get(user.id);
    if (member && !member.bannable) return interaction.reply({ content: `${emojiText('status_off')} Não consigo banir esse membro.`, flags: MessageFlags.Ephemeral });
    await interaction.guild.members.ban(user.id, { reason: motivo });
    await interaction.reply(`${emojiText('martelo')} ${user.tag} foi banido. Motivo: ${motivo}`);
  },
};
