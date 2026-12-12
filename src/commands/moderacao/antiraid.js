// /antiraid — proteção contra raids e spam de menções.
// Só em servidor, só para Administrador ou Gerenciar Servidor,
// painel efêmero. Desligado por padrão (chave antiraid por
// guildId em data/config.json).
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerAntiraid } = require('../../systems/antiraid/painel');
const { emojiText } = require('../../utils/emojis');

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antiraid')
    .setDescription('Proteja o servidor contra raids e spam')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} O anti-raid só funciona dentro de um servidor — use o /antiraid em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura o anti-raid.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerAntiraid(interaction.guild, interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
