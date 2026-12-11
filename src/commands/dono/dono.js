// /dono — painel oculto do dono da Kurova (moedas, estatísticas,
// opções do bot e pedidos pro Xodó).
// Oculto de verdade em duas camadas:
// 1. default_member_permissions = Administrator: membros comuns nem
//    veem o comando na lista (admins de servidor veem, mas...).
// 2. Verificação dura em runtime: só executa para o dono da
//    aplicação (ou OWNER_ID). Qualquer outro recebe recusa efêmera.
// Não entra no /ajuda nem na página pública. Respostas sempre efêmeras.
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { containerHub } = require('../../systems/dono/painel');
const { ehDono, garantirDono } = require('../../systems/dono/owner');
const { emojiText } = require('../../utils/emojis');

const RECUSA = 'Este comando é só do dono da Kurova.';

module.exports = {
  data: new SlashCommandBuilder()
    .setName('dono')
    .setDescription('Painel do dono da Kurova')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await garantirDono(interaction.client);
    if (!ehDono(interaction.user.id)) {
      await interaction.reply({
        content: `${emojiText('cadeado')} ${RECUSA}`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.reply({
      components: [containerHub(interaction.user.id)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
