const {
  ChannelType,
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const store = require('../../systems/moderacao/moderacaoStore');
const {
  validarCanalLock,
  botTemPermissao,
  estadoSendEveryone,
} = require('../../systems/moderacao/acoes');
const { containerConfirmarUnlock } = require('../../systems/moderacao/painelLock');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Destranque um canal trancado')
    .addChannelOption((o) => o
      .setName('canal')
      .setDescription('Canal para destrancar (padrão: este canal)')
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .setDMPermission(false),
  async execute(interaction) {
    const recusar = (mensagem) => interaction.reply({
      content: `${emojiText('status_off')} ${mensagem}`,
      flags: MessageFlags.Ephemeral,
    });
    if (!interaction.guild) return recusar('Este comando só funciona dentro de um servidor.');
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)) {
      return recusar('Você precisa da permissão Gerenciar Canais para destrancar um canal.');
    }
    const canal = interaction.options.getChannel('canal') ?? interaction.channel;
    const erroCanal = validarCanalLock(interaction.guild, canal);
    if (erroCanal) return recusar(erroCanal);
    if (!botTemPermissao(interaction.guild, canal, PermissionFlagsBits.ManageChannels)) {
      return recusar('A Kurova precisa da permissão Gerenciar Canais neste canal para destrancá-lo.');
    }
    const registro = store.getLock(interaction.guild.id, canal.id);
    if (!registro && estadoSendEveryone(canal, interaction.guild.roles.everyone.id) !== false) {
      return recusar('Esse canal não está trancado.');
    }

    const token = store.criarPendencia({
      tipo: 'unlock',
      guildId: interaction.guild.id,
      channelId: canal.id,
      executorId: interaction.user.id,
    });
    return interaction.reply({
      components: [containerConfirmarUnlock({
        guild: interaction.guild,
        canalId: canal.id,
        token,
        executorId: interaction.user.id,
        avatarUrl: interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null,
      })],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};
