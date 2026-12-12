// Evento: interações dos painéis de confirmação do /kick, /ban e
// /clear. Só trata customIds btn_punicao_*/menu_punicao_* e ignora
// o resto. Só quem executou o comando interage (executor embutido
// no customId) e a permissão é conferida de novo no clique.
//
// Como plugar (coordenador): este arquivo já é carregado sozinho
// pelo loader de src/events/*.js (name + execute), no mesmo padrão
// de autoroleInteractions/antiraidInteractions — nenhuma mudança
// no interactionCreate é necessária. Se preferir rotear pelo
// interactionCreate, chame a função exportada
// tratarInteracaoPunicao(interaction) quando
// ehPunicao(interaction.customId) for verdade; a guarda
// interacoesProcessadas abaixo impede execução dupla se os dois
// caminhos forem ligados ao mesmo tempo.
//
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
// Logs: ban/kick/clear em massa já geram log pelos eventos
// guildBanAdd/guildMemberRemove/messageDeleteBulk — nada de
// registrarLog aqui para não duplicar.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const {
  INFO_TIPO,
  OPCOES_APAGAR_BAN,
  FILTROS_CLEAR,
  obterPendente,
  encerrarPendente,
  analisarCustomId,
  containerConfirmacao,
  containerResultadoPunicao,
  containerResultadoClear,
  containerCancelado,
  containerErro,
  executarPunicao,
  executarClear,
} = require('../systems/moderacao/painelPunicao');
const { emojiText } = require('../utils/emojis');

function ehPunicao(customId) {
  const cid = String(customId ?? '');
  return cid.startsWith('btn_punicao_') || cid.startsWith('menu_punicao_');
}

// Se o handler for ligado pelo loader de eventos E pelo
// interactionCreate, a mesma interação chega duas vezes: a segunda
// chamada é ignorada aqui (a guarda de estado do pendente também
// impede punir/apagar duas vezes).
const interacoesProcessadas = new WeakSet();

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Edita o painel (mensagem V2) sem content legado; se a edição
// falhar após o deferUpdate, avisa por followUp em vez de silêncio.
async function editarPainel(interaction, container) {
  await interaction.editReply({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Verifique se a ação foi executada e rode o comando novamente se necessário.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

async function atualizarPainel(interaction, pendente) {
  await interaction.update({
    components: [containerConfirmacao(pendente, interaction.guild, avatarUrl(interaction))],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { parse: [] },
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Rode o comando novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function temPermissaoNoClique(interaction, pendente) {
  const info = INFO_TIPO[pendente.tipo];
  const p = interaction.memberPermissions;
  return !!p && typeof p.has === 'function' && p.has(info.permissao);
}

async function confirmar(interaction, pendente) {
  // Idempotência: marca como executando ANTES de qualquer await —
  // clique duplo encontra estado diferente de 'pendente' e é recusado.
  pendente.estado = 'executando';
  await interaction.deferUpdate().catch(() => {});

  if (pendente.tipo === 'clear') {
    const canal = interaction.channel;
    if (!canal || canal.id !== pendente.canalId || typeof canal.bulkDelete !== 'function') {
      encerrarPendente(pendente, 'concluido');
      await editarPainel(interaction, containerErro(pendente, 'Este canal não permite apagar mensagens em massa.'));
      return;
    }
    if (!canal.permissionsFor?.(interaction.client.user)?.has(PermissionFlagsBits.ManageMessages)) {
      encerrarPendente(pendente, 'concluido');
      await editarPainel(interaction, containerErro(pendente, 'A Kurova não tem a permissão "Gerenciar Mensagens" neste canal.'));
      return;
    }
    try {
      const resultado = await executarClear(canal, pendente);
      encerrarPendente(pendente, 'concluido');
      await editarPainel(interaction, containerResultadoClear(pendente, resultado));
    } catch (err) {
      console.error('[punicao] Falha no /clear:', err);
      encerrarPendente(pendente, 'concluido');
      const jaApagadas = err.apagadas ?? 0;
      await editarPainel(interaction, containerErro(
        pendente,
        jaApagadas > 0
          ? `Foram apagadas **${jaApagadas}** mensagens antes do erro. Tente novamente com uma quantidade menor.`
          : 'O Discord recusou a exclusão das mensagens.',
      ));
    }
    return;
  }

  const resultado = await executarPunicao(interaction, pendente);
  encerrarPendente(pendente, 'concluido');
  if (resultado.ok) {
    await editarPainel(interaction, containerResultadoPunicao(pendente, { dmEnviada: resultado.dmEnviada }));
  } else {
    await editarPainel(interaction, containerErro(pendente, resultado.erro));
  }
}

async function tratarInteracaoPunicao(interaction) {
  try {
    const customId = interaction.customId ?? '';
    if (!ehPunicao(customId)) return false;
    if (interacoesProcessadas.has(interaction)) return true;
    interacoesProcessadas.add(interaction);

    const analisado = analisarCustomId(customId);
    if (!analisado) return true;
    const { base, token, executorId } = analisado;

    if (!interaction.guild) {
      await rejeitar(interaction, 'Esta ação só funciona dentro de um servidor.');
      return true;
    }
    if (executorId !== interaction.user.id) {
      await rejeitar(interaction, 'Só quem executou o comando pode confirmar ou cancelar aqui.');
      return true;
    }
    const pendente = obterPendente(token);
    if (!pendente || pendente.guildId !== interaction.guild.id || pendente.executorId !== executorId) {
      await rejeitar(interaction, 'Este painel expirou. Rode o comando novamente.');
      return true;
    }
    if (pendente.estado !== 'pendente') {
      await rejeitar(interaction, 'Esta ação já foi processada.');
      return true;
    }
    if (!temPermissaoNoClique(interaction, pendente)) {
      await rejeitar(interaction, `Você não tem mais a permissão "${INFO_TIPO[pendente.tipo].nomePermissao}" neste servidor.`);
      return true;
    }

    if (interaction.isStringSelectMenu() && base === 'menu_punicao_apagar' && pendente.tipo === 'ban') {
      const valor = Number(interaction.values?.[0]);
      if (OPCOES_APAGAR_BAN.some((o) => o.valor === valor)) {
        pendente.deleteMessageSeconds = valor;
      }
      await atualizarPainel(interaction, pendente);
      return true;
    }

    if (interaction.isStringSelectMenu() && base === 'menu_punicao_filtro' && pendente.tipo === 'clear') {
      const valor = interaction.values?.[0];
      if (valor && valor !== 'usuario' && FILTROS_CLEAR[valor]) {
        pendente.filtro = valor;
      }
      await atualizarPainel(interaction, pendente);
      return true;
    }

    if (interaction.isButton() && base === 'btn_punicao_cancelar') {
      encerrarPendente(pendente, 'cancelado');
      await interaction.update({
        components: [containerCancelado(pendente)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
      }).catch(async () => {
        await rejeitar(interaction, 'Ação cancelada.');
      });
      return true;
    }

    if (interaction.isButton() && base === 'btn_punicao_confirmar') {
      await confirmar(interaction, pendente);
      return true;
    }

    return true;
  } catch (err) {
    if (err?.code === 10062) return true; // interação expirada no Discord
    console.error('❌ Erro na interação de punição:', err);
    await rejeitar(interaction, 'Ocorreu um erro ao processar esta ação, tente novamente.');
    return true;
  }
}

module.exports = {
  name: Events.InteractionCreate,
  execute: tratarInteracaoPunicao,
  tratarInteracaoPunicao,
  ehPunicao,
};
