const {
  MessageFlags,
  PermissionFlagsBits,
  SlashCommandBuilder,
} = require('discord.js');
const { emojiText } = require('../../utils/emojis');
const store = require('../../systems/moderacao/moderacaoStore');
const { limparMotivo, validarTempban } = require('../../systems/moderacao/acoes');
const { containerConfirmarTempban } = require('../../systems/moderacao/painelLock');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('tempban')
    .setDescription('Bana um membro por tempo determinado')
    .addUserOption((o) => o.setName('usuario').setDescription('Quem banir temporariamente').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false),
  async execute(interaction) {
    const recusar = (mensagem) => interaction.reply({
      content: `${emojiText('status_off')} ${mensagem}`,
      flags: MessageFlags.Ephemeral,
    });
    if (!interaction.guild) return recusar('Este comando só funciona dentro de um servidor.');
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) {
      return recusar('Você precisa da permissão Banir Membros para usar o /tempban.');
    }
    const alvo = interaction.options.getUser('usuario');
    // Traz o membro para o cache (hierarquia/bannable) quando ele
    // está no servidor; fora dele, o ban é por ID, como no /ban.
    if (alvo && !interaction.guild.members.cache?.get?.(alvo.id)) {
      try {
        await interaction.guild.members.fetch?.(alvo.id);
      } catch {}
    }
    const erro = validarTempban({
      guild: interaction.guild,
      executorUser: interaction.user,
      executorMember: interaction.member,
      alvoUser: alvo,
    });
    if (erro) return recusar(erro);

    const motivo = limparMotivo(interaction.options.getString('motivo'));
    const token = store.criarPendencia({
      tipo: 'tempban',
      guildId: interaction.guild.id,
      userId: alvo.id,
      alvoTag: alvo.tag ?? alvo.username ?? alvo.id,
      motivo,
      duracaoValor: store.DURACAO_PADRAO,
      apagarValor: store.APAGAR_PADRAO,
      executorId: interaction.user.id,
    });
    return interaction.reply({
      components: [containerConfirmarTempban({
        guild: interaction.guild,
        alvo,
        motivo,
        duracaoValor: store.DURACAO_PADRAO,
        apagarValor: store.APAGAR_PADRAO,
        token,
        executorId: interaction.user.id,
        avatarUrl: interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null,
      })],
      flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};
