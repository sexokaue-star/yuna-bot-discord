const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { abrirPainelPunicao } = require('../../systems/moderacao/painelPunicao');

// /ban: valida e abre a confirmação efêmera (com a janela de apagar
// mensagens recentes); o banimento só acontece no clique em
// Confirmar (src/events/punicaoInteractions.js). Aceita usuário fora
// do servidor (hackban), como antes.
module.exports = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bana um usuário do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem banir').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do banimento').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false),
  async execute(interaction) {
    return abrirPainelPunicao(interaction, 'ban');
  },
};
