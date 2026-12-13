// /painel — mensagens formatadas do servidor enviadas pela Kurova:
// boas-vindas, regras, novidades e suporte, com banner, botões e
// textos editáveis por servidor. Só em servidor, só para
// Administrador ou Gerenciar Servidor (o handler confere de novo).
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerPainelHub } = require('../../systems/painelServidor/painel');
const { emojiText } = require('../../utils/emojis');

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('painel')
    .setDescription('Envie mensagens formatadas de boas-vindas, regras, novidades e suporte')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} Os painéis só funcionam dentro de um servidor — use o /painel em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura os painéis.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerPainelHub(interaction.guild, interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
