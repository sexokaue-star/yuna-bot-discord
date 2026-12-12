const {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const store = require('../../systems/moderacao/moderacaoStore');
const {
  limparMotivo,
  validarCanalLock,
  botTemPermissao,
  botManteriaAcesso,
} = require('../../systems/moderacao/acoes');
const { containerConfirmarLock } = require('../../systems/moderacao/painelLock');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Tranque um canal para @everyone')
    .addChannelOption((o) => o
      .setName('canal')
      .setDescription('Canal para trancar (padrão: este canal)')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do trancamento').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),
  async execute(interaction) {
    const recusar = (mensagem) => interaction.reply({
      content: `${emojiText('status_off')} ${mensagem}`,
      flags: MessageFlags.Ephemeral,
    });
    if (!interaction.guild) return recusar('Este comando só funciona dentro de um servidor.');
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
      return recusar('Você precisa da permissão Gerenciar Canais para trancar um canal.');
    }
    const canal = interaction.options.getChannel('canal') ?? interaction.channel;
    const erroCanal = validarCanalLock(interaction.guild, canal);
    if (erroCanal) return recusar(erroCanal);
    if (!botTemPermissao(interaction.guild, canal, PermissionFlagsBits.ManageChannels)) {
      return recusar('A Kurova precisa da permissão Gerenciar Canais neste canal para trancá-lo.');
    }
    if (store.getLock(interaction.guild.id, canal.id)) {
      return recusar('Esse canal já está trancado pela Kurova. Use /unlock para destrancar.');
    }
    if (!botManteriaAcesso(interaction.guild, canal)) {
      return recusar('Não vou trancar: a Kurova perderia o acesso de ver ou enviar mensagens neste canal, porque o acesso dela depende do cargo @everyone. Dê a ela um cargo ou uma permissão própria de ver e enviar neste canal e tente de novo.');
    }

    const motivo = limparMotivo(interaction.options.getString('motivo'));
    const token = store.criarPendencia({
      tipo: 'lock',
      guildId: interaction.guild.id,
      channelId: canal.id,
      motivo,
      executorId: interaction.user.id,
    });
    return interaction.reply({
      components: [containerConfirmarLock({
        guild: interaction.guild,
        canalId: canal.id,
        motivo,
        token,
        executorId: interaction.user.id,
        avatarUrl: interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null,
      })],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};
