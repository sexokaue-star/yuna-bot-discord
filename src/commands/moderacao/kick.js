const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { abrirPainelPunicao } = require('../../systems/moderacao/painelPunicao');

// /kick: valida e abre a confirmação efêmera; a expulsão só acontece
// no clique em Confirmar (src/events/punicaoInteractions.js).
module.exports = {
  data: new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulse um membro do servidor')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem expulsar').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo da expulsão').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false),
  async execute(interaction) {
    return abrirPainelPunicao(interaction, 'kick');
  },
};
