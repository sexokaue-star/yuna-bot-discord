// Evento: interações do casamento (Aceitar/Recusar do pedido e
// confirmar/cancelar o divórcio). Listener separado; só trata
// customIds btn_casamento_* e ignora o resto. Aceitar/recusar é
// só do alvo do pedido (o store confere e revalida saldo,
// casamento e expiração na hora); divórcio é só de quem executou
// o /divorciar (executor no customId, padrão do /pet).
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags } = require('discord.js');
const { emojiText } = require('../utils/emojis');
const {
  aceitarPedido,
  recusarPedido,
  divorciar,
} = require('../systems/casamento/store');
const {
  containerAviso,
  containerCasados,
  containerRecusado,
  containerExpirado,
  containerDivorciado,
  containerDivorcioCancelado,
  containerDivorcioAviso,
  inteiroFormatado,
} = require('../systems/casamento/painel');
const { nomeMoeda } = require('../database/config');

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Edita o painel na mesma mensagem (já deferido com deferUpdate).
async function editarPainel(interaction, container) {
  await interaction.editReply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

// Resposta ao pedido: o store é chamado ANTES de qualquer await,
// então clique duplo processa em sequência e o segundo cai em
// 'nao-encontrado' sem debitar de novo.
async function responderPedido(interaction, pedidoId, aceitar) {
  const r = aceitar
    ? aceitarPedido({ pedidoId, userId: interaction.user.id })
    : recusarPedido({ pedidoId, userId: interaction.user.id });

  if (!r.ok && r.motivo === 'nao-e-o-alvo') {
    await rejeitar(interaction, 'Só quem recebeu o pedido pode aceitar ou recusar.');
    return;
  }
  if (!r.ok && r.motivo === 'nao-encontrado') {
    await rejeitar(interaction, 'Esse pedido não está mais ativo.');
    return;
  }
  if (!r.ok && r.motivo === 'saldo-insuficiente') {
    const nome = nomeMoeda(interaction.guildId);
    await interaction.reply({
      components: [containerAviso({
        avatarUrl: avatarUrl(interaction),
        linhas: [
          '• **Quem pediu não tem mais saldo para casar**',
          `  ◦ **Custo:** ${inteiroFormatado(r.custo)} ${nome} da carteira de <@${r.pedido.deId}>`,
          `  ◦ **Carteira agora:** ${inteiroFormatado(r.saldo)} ${nome}`,
          `  ◦ O pedido continua válido até <t:${Math.floor(r.pedido.expiraEm / 1000)}:R>.`,
        ],
        rodape: 'Nenhuma moeda foi debitada',
      })],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    }).catch(() => {});
    return;
  }

  await interaction.deferUpdate().catch(() => {});
  if (r.ok && aceitar) {
    await editarPainel(interaction, containerCasados({
      deId: r.deId,
      paraId: r.paraId,
      custo: r.custo,
      saldoDepois: r.saldoDepois,
      desde: r.desde,
      guildId: interaction.guildId,
      avatarUrl: avatarUrl(interaction),
    }));
    return;
  }
  if (r.ok) {
    await editarPainel(interaction, containerRecusado({
      deId: r.deId,
      paraId: r.paraId,
      avatarUrl: avatarUrl(interaction),
    }));
    return;
  }
  if (r.motivo === 'expirado') {
    await editarPainel(interaction, containerExpirado({
      deId: r.pedido.deId,
      paraId: r.pedido.paraId,
      avatarUrl: avatarUrl(interaction),
    }));
    return;
  }
  // ja-casado: um dos dois casou com outra pessoa nesse meio-tempo.
  const quemCasouId = r.quem === 'de' ? r.pedido.deId : r.pedido.paraId;
  await editarPainel(interaction, containerAviso({
    avatarUrl: avatarUrl(interaction),
    linhas: [
      '• **Esse pedido não vale mais**',
      `  ◦ <@${quemCasouId}> já está em um casamento com <@${r.conjugeId}>.`,
      '  ◦ Nenhuma moeda foi debitada.',
    ],
    rodape: 'Um casamento por pessoa',
  }));
}

// Aviso por DM para quem foi divorciado; DM fechada ou erro de
// fetch não bloqueia o divórcio (já gravado no store).
async function avisarExConjuge(interaction, exConjugeId) {
  try {
    const usuario = await interaction.client.users.fetch(exConjugeId);
    await usuario.send({
      components: [containerDivorcioAviso({
        userId: interaction.user.id,
        exConjugeId,
        avatarUrl: avatarUrl(interaction),
      })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  } catch {}
}

async function confirmarDivorcio(interaction, executorId, conjugeId) {
  if (interaction.user.id !== executorId) {
    await rejeitar(interaction, 'Só quem executou o /divorciar pode confirmar.');
    return;
  }
  const r = divorciar(executorId, { conjugeEsperadoId: conjugeId });
  await interaction.deferUpdate().catch(() => {});
  if (!r.ok) {
    await editarPainel(interaction, containerAviso({
      titulo: 'Divórcio - Kurova',
      avatarUrl: avatarUrl(interaction),
      linhas: [
        '• **Nada para divorciar**',
        r.motivo === 'conjuge-mudou'
          ? `  ◦ Seu casamento atual é com <@${r.conjugeId}>. Abra o /divorciar de novo.`
          : '  ◦ Você não está mais em um casamento.',
      ],
      rodape: 'Nenhuma moeda foi debitada',
    }));
    return;
  }
  await editarPainel(interaction, containerDivorciado({
    userId: executorId,
    exConjugeId: r.exConjugeId,
    avatarUrl: avatarUrl(interaction),
  }));
  await avisarExConjuge(interaction, r.exConjugeId);
}

async function cancelarDivorcio(interaction, executorId, conjugeId) {
  if (interaction.user.id !== executorId) {
    await rejeitar(interaction, 'Só quem executou o /divorciar pode cancelar.');
    return;
  }
  await interaction.deferUpdate().catch(() => {});
  await editarPainel(interaction, containerDivorcioCancelado({
    conjugeId,
    avatarUrl: avatarUrl(interaction),
  }));
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cid = interaction.customId ?? '';
      if (!cid.startsWith('btn_casamento_')) return;
      if (!interaction.isButton()) return;
      const partes = cid.split(':');
      const base = partes[0];
      if (base === 'btn_casamento_aceitar') {
        await responderPedido(interaction, partes[1], true);
      } else if (base === 'btn_casamento_recusar') {
        await responderPedido(interaction, partes[1], false);
      } else if (base === 'btn_casamento_divorcio_confirmar') {
        await confirmarDivorcio(interaction, partes[1], partes[2]);
      } else if (base === 'btn_casamento_divorcio_cancelar') {
        await cancelarDivorcio(interaction, partes[1], partes[2]);
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do casamento:', err);
      await rejeitar(interaction, 'Ocorreu um erro no casamento, tente novamente.');
    }
  },
};
