const { ContainerBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('👢 Expulse um membro do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem expulsar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false),
  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojiText('status_off')} Este comando só funciona dentro de um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    const user = interaction.options.getUser('usuario');
    const motivo = interaction.options.getString('motivo') ?? 'Sem motivo';
    const member = interaction.guild.members.cache.get(user.id);
    if (!member) {
      return interaction.reply({ content: `${emojiText('status_off')} Esse usuário não está no servidor.`, flags: MessageFlags.Ephemeral });
    }
    if (!member.kickable) {
      return interaction.reply({ content: `${emojiText('status_off')} Não é possível expulsar esse membro.`, flags: MessageFlags.Ephemeral });
    }
    await member.kick(motivo);
    const container = new ContainerBuilder()
      .setAccentColor(getCorPainel(interaction.guildId))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emojiText('bota')} Membro expulso\n`
          + `**Usuário:** ${user.tag}\n`
          + `**Motivo:** ${motivo}`,
        ),
      );
    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
