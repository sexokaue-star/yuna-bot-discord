// /autorole — cargos automáticos para quem entra no servidor.
// Comando próprio (antes ficava dentro do /config); os dados seguem
// na mesma chave cargosAuto por guildId. Só em servidor, só para
// Administrador ou Gerenciar Servidor, painel efêmero.
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerAutorole } = require('../../systems/autorole/painel');
const { emojiText } = require('../../utils/emojis');

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('autorole')
    .setDescription('Configure os cargos automáticos de quem entra')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} O autorole só funciona dentro de um servidor — use o /autorole em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura o autorole.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerAutorole(interaction.guild, interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
