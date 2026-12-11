// /leaderboard em imagem PNG, com paginação (10 por página).
// Os botões abaixo da imagem geram uma nova imagem a cada página.
// Se a imagem falhar por qualquer motivo, cai para uma lista em texto
// (só leitura do ranking + cache) em vez de mostrar erro.
const {MessageFlags, AttachmentBuilder, SlashCommandBuilder} = require('discord.js');
const { montarLeaderboardImagem, botoesLeaderboard } = require('../../utils/leaderboardCard');
const { rankingDoServidor, formatarNumero, responderErro } = require('../../utils/ranking');
const { emojiText } = require('../../utils/emojis');
const { xpLigadoNoServidor, AVISO_XP_DESLIGADO } = require('../../database/config');
const { getVisualUsuario } = require('../../systems/loja/store');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('Veja o ranking de níveis do servidor'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /leaderboard só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    // XP desligado no servidor: o /leaderboard desliga junto (aviso
    // simples com -#, sem embed/container).
    if (!xpLigadoNoServidor(interaction.guild.id)) {
      await interaction.reply({ content: AVISO_XP_DESLIGADO, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.deferReply();
    try {
      const visual = getVisualUsuario(interaction.user.id);
      const { buffer, pagina, totalPaginas, total } = await montarLeaderboardImagem(interaction.client, interaction.guild, 1, visual);
      const anexo = new AttachmentBuilder(buffer, { name: 'leaderboard-p1.png' });
      const payload = { files: [anexo] };
      if (total > 0) payload.components = [botoesLeaderboard(pagina, totalPaginas)];
      await interaction.editReply(payload);
    } catch (err) {
      console.error('[leaderboard] Imagem falhou, usando texto:', err.message);
      try {
        const linhas = rankingDoServidor(interaction.guild.id, [...interaction.guild.members.cache.keys()]);
        const texto = linhas.length === 0
          ? 'Ninguém tem XP ainda neste servidor. Envie mensagens no chat para ganhar XP.'
          : linhas.slice(0, 10)
            .map((p, i) => `#${i + 1} <@${p.userId}> — nível **${p.nivel}** (${formatarNumero(p.totalXp)} XP)`)
            .join('\n');
        await interaction.editReply({
          content: `${emojiText('coroa')} **Leaderboard — ${interaction.guild.name}**\n${texto}`,
          components: [],
          embeds: [],
        });
      } catch (err2) {
        await responderErro(interaction, err2, 'leaderboard');
      }
    }
  },
};
