// /leaderboard em Components V2, com paginação (10 por página).
// Se o V2 falhar por qualquer motivo, cai para uma lista em texto
// (só leitura do ranking + cache) em vez de mostrar erro.
const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { montarLeaderboard } = require('../../utils/leaderboardComponents');
const { rankingDoServidor, formatarNumero, responderErro } = require('../../utils/ranking');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('leaderboard')
    .setDescription('👑 Top 10 do servidor por nível e XP'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: 'O leaderboard só funciona dentro de um servidor.', ephemeral: true });
      return;
    }
    await interaction.deferReply();
    try {
      const { container } = await montarLeaderboard(interaction.client, interaction.guild, 1, interaction.user);
      await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    } catch (err) {
      console.error('[leaderboard] V2 falhou, usando texto:', err.message);
      try {
        const linhas = rankingDoServidor([...interaction.guild.members.cache.keys()]);
        const texto = linhas.length === 0
          ? 'Ninguém tem XP ainda neste servidor. Fala alguma coisa no chat!'
          : linhas.slice(0, 10)
            .map((p, i) => `#${i + 1} <@${p.userId}> — nível **${p.nivel}** (${formatarNumero(p.totalXp)} XP)`)
            .join('\n');
        await interaction.editReply({
          content: `👑 **Leaderboard — ${interaction.guild.name}**\n${texto}`,
          components: [],
          embeds: [],
        });
      } catch (err2) {
        await responderErro(interaction, err2, 'leaderboard');
      }
    }
  },
};
