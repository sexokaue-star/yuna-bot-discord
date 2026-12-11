// /top em imagem PNG, com paginação (10 por página).
// Os botões abaixo da imagem geram uma nova imagem a cada página.
// Se a imagem falhar por qualquer motivo, cai para uma lista em texto
// (só leitura do ranking + cache) em vez de mostrar erro.
const {MessageFlags, AttachmentBuilder, SlashCommandBuilder} = require('discord.js');
const { montarTopImagem, botoesTop } = require('../../systems/economy/leaderboard');
const { rankingRiquezaDoServidor } = require('../../systems/economy/leaderboard');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');
const { responderErro } = require('../../utils/ranking');
const { getVisualUsuario } = require('../../systems/loja/store');

module.exports = {
  data: new SlashCommandBuilder().setName('top').setDescription('Veja os membros com mais moedas'),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /top só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    await interaction.deferReply();
    try {
      const visual = getVisualUsuario(interaction.user.id);
      const { buffer, pagina, totalPaginas, total } = await montarTopImagem(interaction.client, interaction.guild, 1, visual);
      const anexo = new AttachmentBuilder(buffer, { name: 'top-p1.png' });
      const payload = { files: [anexo] };
      if (total > 0) payload.components = [botoesTop(pagina, totalPaginas)];
      await interaction.editReply(payload);
    } catch (err) {
      console.error('[top] Imagem falhou, usando texto:', err.message);
      try {
        const entradas = await rankingRiquezaDoServidor(interaction.guild);
        const nome = nomeMoeda(interaction.guild.id);
        const texto = entradas.length === 0
          ? `Ninguém tem ${nome} ainda. Use \`/daily\` para começar. ${emojiText('moeda')}`
          : entradas.slice(0, 10)
            .map((p, i) => {
              const medalha = [emojiText('medalha_ouro'), emojiText('medalha_prata'), emojiText('medalha_bronze')][i] ?? `${i + 1}.`;
              return `${medalha} <@${p.userId}> — **${formatar(p.moedas)} ${nome}**`;
            })
            .join('\n');
        await interaction.editReply({
          content: `${emojiText('moeda')} **Top mais ricos — ${interaction.guild.name}**\n${texto}`,
          components: [],
          embeds: [],
        });
      } catch (err2) {
        await responderErro(interaction, err2, 'top');
      }
    }
  },
};
