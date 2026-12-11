const { ContainerBuilder, MessageFlags, PermissionFlagsBits, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('🔨 Bana um membro do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem banir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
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
    if (member && !member.bannable) {
      return interaction.reply({ content: `${emojiText('status_off')} Não é possível banir esse membro.`, flags: MessageFlags.Ephemeral });
    }
    await interaction.guild.members.ban(user.id, { reason: motivo });
    const container = new ContainerBuilder()
      .setAccentColor(getCorPainel(interaction.guildId))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emojiText('martelo')} Membro banido\n`
          + `**Usuário:** ${user.tag}\n`
          + `**Motivo:** ${motivo}`,
        ),
      );
    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
