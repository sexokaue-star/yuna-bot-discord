// Evento: interações do sistema de trabalhos e do /top.
// Arquivo separado do interactionCreate.js (que já tem 400+ linhas):
// o discord.js chama TODOS os listeners de InteractionCreate, então
// este só trata os customIds dele (menu_trabalhos, btn_top_*) e ignora
// o resto. O handler antigo faz o mesmo com os dele — não há conflito.
const { AttachmentBuilder, Events, MessageFlags } = require('discord.js');
const { paginaDe } = require('../utils/interacao');
const { containerTrabalhos, menuTrabalhos } = require('../systems/jobs/painel');
const { iconeProfissao } = require('../systems/jobs/professions');
const { escolherProfissao } = require('../systems/jobs/rewards');
const { montarTopImagem, botoesTop } = require('../systems/economy/leaderboard');
const { emojiText } = require('../utils/emojis');
const { getVisualUsuario } = require('../systems/loja/store');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- /trabalhos: trocar de profissão no menu ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_trabalhos') {
        if (!interaction.guild) return;
        const profissaoId = interaction.values[0];
        const res = escolherProfissao(interaction.guild.id, interaction.user.id, profissaoId);
        if (!res.ok && res.motivo === 'nivel') {
          await interaction.reply({
            content: `${emojiText('cadeado')} ${iconeProfissao(res.profissao)} **${res.profissao.nome}** exige nível **${res.nivelMin}** — faltam **${res.faltam} ${res.faltam === 1 ? 'nível' : 'níveis'}** (você está no nível ${res.nivel}). Continue ganhando XP no servidor!`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: 'Não achei essa profissão.', flags: MessageFlags.Ephemeral });
          return;
        }
        // Atualiza o painel com a nova profissão atual.
        await interaction.update({
          components: [
            containerTrabalhos(interaction.client, interaction.guild.id, interaction.user),
            menuTrabalhos(interaction.guild.id, interaction.user.id),
          ],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- /top: paginação e atualização ----
      // A página viaja no customId (btn_top_pag:2, btn_top_atualizar:1);
      // montarTopImagem corrige a página para dentro dos limites e gera
      // uma NOVA imagem com os dados atuais. O editReply com files
      // substitui a imagem anterior.
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');
        if (acao === 'btn_top_pag' || acao === 'btn_top_atualizar') {
          if (!interaction.guild) return;
          const pagina = paginaDe(resto);
          await interaction.deferUpdate().catch(() => {});
          try {
            // O ranking é de quem está vendo: fundo e Yuna seguem o
            // tema de quem clicou (sem usuário, o visual clássico).
            const visual = getVisualUsuario(interaction.user?.id);
            const { buffer, pagina: paginaFinal, totalPaginas, total } = await montarTopImagem(interaction.client, interaction.guild, pagina, visual);
            const anexo = new AttachmentBuilder(buffer, { name: `top-p${paginaFinal}.png` });
            const payload = { files: [anexo] };
            if (total > 0) payload.components = [botoesTop(paginaFinal, totalPaginas)];
            else payload.components = [];
            await interaction.editReply(payload);
          } catch (err) {
            console.error('[top] Não consegui atualizar o ranking:', err.message);
            await interaction.editReply({ content: 'Não consegui atualizar o ranking, tenta de novo.', components: [] }).catch(() => {});
          }
          return;
        }
      }
    } catch (err) {
      // Interação expirada (10062): o usuário clicou tarde demais e
      // não há como responder — só ignora, sem erro no chat.
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação (trabalhos/top):', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
