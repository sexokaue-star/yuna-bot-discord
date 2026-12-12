// /unban — desbane pelo ID do usuário, com confirmação antes de
// executar. Só quem tem Banir Membros (conferido no comando e no
// clique de confirmar). O log de desbanimento sai pelo evento
// guildBanRemove; aqui não duplicamos.
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { registrarUnbanPendente, containerUnbanConfirmar } = require('../../systems/moderacao/painelUnban');
const { emojiText } = require('../../utils/emojis');

async function recusar(interaction, mensagem) {
  await interaction.reply({
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unban')
    .setDescription('Desbana um usuário pelo ID')
    .addStringOption((o) => o.setName('usuario_id').setDescription('ID do usuário banido').setRequired(true))
    .addStringOption((o) => o.setName('motivo').setDescription('Motivo do desbanimento').setMaxLength(200))
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .setDMPermission(false),

  async execute(interaction) {
    if (!interaction.guild) {
      await recusar(interaction, 'O /unban só funciona dentro de um servidor — use o /unban em um servidor.');
      return;
    }
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) {
      await recusar(interaction, 'Só quem tem Banir Membros usa o /unban.');
      return;
    }
    const alvoId = (interaction.options.getString('usuario_id', true) ?? '').trim();
    if (!/^\d{17,20}$/.test(alvoId)) {
      await recusar(interaction, 'Informe um ID de usuário válido (17 a 20 dígitos).');
      return;
    }
    const motivo = (interaction.options.getString('motivo') ?? '').replace(/\s+/g, ' ').trim()
      || 'Sem motivo informado';

    // Busca o banimento para mostrar quem é; sem banimento, avisa e
    // não abre confirmação.
    const ban = await interaction.guild.bans.fetch(alvoId).catch(() => null);
    if (!ban) {
      await recusar(interaction, 'Esse usuário não está banido neste servidor.');
      return;
    }

    const token = registrarUnbanPendente({
      guildId: interaction.guild.id,
      alvoId,
      tag: ban.user?.tag ?? ban.user?.username ?? alvoId,
      motivo,
      executorId: interaction.user.id,
    });
    await interaction.reply({
      components: [containerUnbanConfirmar(interaction.guild, {
        executorId: interaction.user.id,
        token,
        alvoId,
        tag: ban.user?.tag ?? ban.user?.username ?? alvoId,
        motivoBan: ban.reason ?? null,
        motivo,
      }, interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  },
};
