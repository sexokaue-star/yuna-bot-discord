// /config — Central de Configurações da Yuna (29º comando).
// Abre o hub (Components V2, efêmero) com as 10 seções. Só em
// servidor, só para Administrador ou Gerenciar Servidor (a checagem
// de verdade está no handler; aqui o default é Administrador, igual
// ao /configurar e ao /logs). O /configurar continua funcionando.
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerCentral } = require('../../systems/config/painel');
const { inicio } = require('../../systems/config/navegacao');
const { emojiText } = require('../../utils/emojis');

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('⚙️ Central de configurações do servidor: boas-vindas, logs, moderação e mais')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} A Central de Configurações só funciona dentro de um servidor — usa o /config lá.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura a Yuna.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    inicio(interaction.guild.id, interaction.user.id);
    await interaction.reply({
      components: [containerCentral(interaction.guild, 'hub', { userId: interaction.user.id })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
