// /pd — PD/Lady do servidor: quem tem permissão escolhe 1 PD, que
// recebe o cargo configurado; administrador configura o sistema.
// Só em servidor, painel efêmero para todo mundo.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerPd } = require('../../systems/pd/painel');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pd')
    .setDescription('Escolha o teu PD/Lady neste servidor'),

  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({
        content: `${emojiText('status_off')} O PD/Lady só funciona dentro de um servidor — use o /pd em um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    await interaction.reply({
      components: [containerPd(interaction.guild, interaction.user.id, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
