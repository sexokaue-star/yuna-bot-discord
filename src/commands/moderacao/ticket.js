// /ticket — sistema de tickets do servidor: painel público,
// categorias editáveis, equipe, limite, textos e transcrição.
// Só em servidor, só para Administrador ou Gerenciar Servidor
// (o handler confere de novo); membros abrem ticket pelo painel
// público enviado no canal configurado.
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerTicketConfig } = require('../../systems/tickets/painel');
const { emojiText } = require('../../utils/emojis');

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Configure os tickets de atendimento do servidor')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} Os tickets só funcionam dentro de um servidor — use o /ticket em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura os tickets.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerTicketConfig(interaction.guild, interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
