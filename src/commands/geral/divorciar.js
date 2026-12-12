// /divorciar — encerra o casamento atual, sem custo. Confirmação
// efêmera com botões (só quem executou confirma); ao confirmar, o
// outro recebe aviso por DM se possível (handler em
// events/casamentoInteractions.js, regras em
// systems/casamento/store.js).
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { obterCasamento } = require('../../systems/casamento/store');
const { containerAviso, containerConfirmarDivorcio } = require('../../systems/casamento/painel');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('divorciar')
    .setDescription('Encerre seu casamento atual'),

  async execute(interaction) {
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    const casamento = obterCasamento(interaction.user.id);
    if (!casamento) {
      return interaction.reply({
        components: [containerAviso({
          titulo: 'Divórcio - Kurova',
          avatarUrl,
          linhas: [
            '• **Você não está em um casamento**',
            '  ◦ Para pedir alguém em casamento, use /casar.',
          ],
          rodape: 'Um casamento por pessoa',
        })],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        allowedMentions: { parse: [] },
      });
    }
    return interaction.reply({
      components: [containerConfirmarDivorcio({
        userId: interaction.user.id,
        conjugeId: casamento.conjugeId,
        desde: casamento.desde,
        avatarUrl,
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  },
};
