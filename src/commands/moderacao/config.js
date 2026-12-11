// /config — comando único de configuração da Kurova.
// Abre o hub (Components V2, efêmero) com as 9 seções, incluindo
// boas-vindas, logs, avisos e automações, moeda e limites de transferências. Só em servidor,
// só para Administrador ou Gerenciar Servidor (o default abaixo é
// Gerenciar Servidor, que administradores também satisfazem; o
// handler confere de novo).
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
    .setDescription('⚙️ Central única do servidor: boas-vindas, logs, transferências e mais')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} A Central de Configurações só funciona dentro de um servidor — use o /config em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    if (!ehAdmin(interaction)) {
      await interaction.reply({
        content: `${emojiText('status_off')} Só administradores ou quem tem Gerenciar Servidor configura a Kurova.`,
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
