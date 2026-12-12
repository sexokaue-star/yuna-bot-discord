const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const {
  MAX_TOTAL_CLEAR,
  criarPendente,
  containerConfirmacao,
} = require('../../systems/moderacao/painelPunicao');
const { emojiText } = require('../../utils/emojis');

// /clear: valida e abre a confirmação efêmera; as mensagens só são
// apagadas no clique em Confirmar (src/events/punicaoInteractions.js,
// execução em executarClear no painelPunicao). Com a opção usuario,
// o filtro é fixo nesse usuário; sem ela, o filtro (todas/bots/
// links/imagens) é escolhido no painel.
module.exports = {
  data: new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Apague mensagens do canal')
    .addIntegerOption((o) =>
      o.setName('quantidade').setDescription('Quantas mensagens apagar (1 a 500)').setRequired(true).setMinValue(1).setMaxValue(MAX_TOTAL_CLEAR),
    )
    .addUserOption((o) => o.setName('usuario').setDescription('Apagar só as mensagens dessa pessoa').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .setDMPermission(false),
  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({
        content: `${emojiText('status_off')} Este comando só funciona dentro de um servidor.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    const canal = interaction.channel;
    if (!canal || typeof canal.bulkDelete !== 'function') {
      return interaction.reply({
        content: `${emojiText('status_off')} Este comando só funciona em um canal de texto do servidor.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: `${emojiText('status_off')} Você não tem a permissão "Gerenciar Mensagens" neste servidor.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (!canal.permissionsFor(interaction.client.user)?.has(PermissionFlagsBits.ManageMessages)) {
      return interaction.reply({
        content: `${emojiText('status_off')} Não é possível apagar mensagens neste canal: falta a permissão "Gerenciar Mensagens" para a Kurova.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    const quantidade = interaction.options.getInteger('quantidade');
    const alvo = interaction.options.getUser('usuario');
    const pendente = criarPendente({
      tipo: 'clear',
      guildId: interaction.guild.id,
      executorId: interaction.user.id,
      canalId: canal.id,
      quantidade,
      filtro: alvo ? 'usuario' : 'todas',
      alvoId: alvo?.id ?? null,
      alvoTag: alvo?.tag ?? null,
    });
    const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    return interaction.reply({
      components: [containerConfirmacao(pendente, interaction.guild, avatarUrl)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  },
};
