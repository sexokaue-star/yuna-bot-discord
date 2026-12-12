// Evento: interações do /missoes (botões Resgatar/Atualizar) e o
// progresso da missão "alimentar pet", que é botão do /pet
// (btn_pet_alimentar) e não passa pelo hook pós-comando. Listener
// separado; só trata btn_missoes_* e btn_pet_alimentar, ignora o
// resto. Só quem abriu o /missoes interage (executor no customId,
// padrão do /pet). Erros vão em followUp efêmero, sem mexer no
// painel. Regra V2: ao EDITAR uma mensagem V2, nunca usar
// `content` legado.
const { Events, MessageFlags } = require('discord.js');
const { containerMissoes } = require('../systems/missoes/painel');
const { registrarProgressoAcao, resgatarMissao } = require('../systems/missoes/store');
const { nomeMoeda } = require('../database/config');
const { emojiText } = require('../utils/emojis');

function separarExecutor(cid) {
  const i = cid.lastIndexOf(':');
  if (i < 0) return { base: cid, executorId: null };
  return { base: cid.slice(0, i), executorId: cid.slice(i + 1) };
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Atualiza o painel na mesma mensagem (já deferido com deferUpdate).
async function renderizar(interaction) {
  await interaction.editReply({
    components: [containerMissoes(interaction.user.id, interaction.guildId ?? null, avatarUrl(interaction))],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar as missões. Abra o /missoes novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';

      // Missão "alimentar pet": conta o clique do próprio executor
      // no botão Alimentar do /pet (o sucesso interno não é
      // observável aqui; meta 1x, progresso limitado). Quem
      // responde à interação é o handler do pet — aqui é silencioso.
      if (interaction.isButton?.() && cidOriginal.startsWith('btn_pet_alimentar:')) {
        const { executorId } = separarExecutor(cidOriginal);
        if (executorId && executorId === interaction.user.id) {
          try {
            registrarProgressoAcao(interaction.user.id, 'alimentar_pet');
          } catch (err) {
            console.error('[missoes] Não consegui registrar o progresso de alimentar o pet:', err.message);
          }
        }
        return;
      }

      if (!cidOriginal.startsWith('btn_missoes_')) return;
      if (!interaction.isButton?.()) return;
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /missoes pode resgatar aqui.');
        return;
      }

      if (cid === 'btn_missoes_atualizar') {
        await interaction.deferUpdate().catch(() => {});
        await renderizar(interaction);
        return;
      }

      if (cid.startsWith('btn_missoes_resgatar:')) {
        const missaoId = cid.slice('btn_missoes_resgatar:'.length);
        await interaction.deferUpdate().catch(() => {});
        const r = resgatarMissao(interaction.user.id, missaoId, interaction.guildId ?? null);
        if (!r.ok) {
          await interaction.followUp({
            content: `${emojiText('status_off')} ${r.erro}`,
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
          await renderizar(interaction);
          return;
        }
        await renderizar(interaction);
        const moeda = nomeMoeda(interaction.guildId ?? null);
        const xpTexto = r.xp > 0 ? ` e **${r.xp} XP**` : '';
        const nivelTexto = r.subiuNivel ? ' Você subiu de nível!' : '';
        await interaction.followUp({
          content: `${emojiText('presente')} Missão **${r.missao.rotulo}** resgatada: **${r.moedas} ${moeda}**${xpTexto}.${nivelTexto}`,
          flags: MessageFlags.Ephemeral,
        }).catch(() => {});
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação das missões:', err);
      await rejeitar(interaction, 'Ocorreu um erro nas missões, tente novamente.');
    }
  },
};
