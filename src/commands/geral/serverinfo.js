// /serverinfo reformulado (Components V2): painel premium de
// informações do servidor com navegação entre visão geral, membros,
// canais, cargos e segurança. Só funciona dentro de um servidor.
// Estatísticas reais da API — nada inventado; o que não for confiável
// (ex.: membros por cargo com cache incompleto) é omitido.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerServerinfoPainel, resolverDadosServerinfo } = require('../../systems/serverinfo/painel');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('serverinfo').setDescription('Veja as informações deste servidor'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /serverinfo só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const dados = await resolverDadosServerinfo(interaction.client, interaction.guild);
    await interaction.reply({
      components: [containerServerinfoPainel({ ...dados, view: 'geral', executorId: interaction.user.id })],
      flags: MessageFlags.IsComponentsV2,
    });
  },
};
