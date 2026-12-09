// Evento: interações do Yuna Pay (/transferir, /extrato, /solicitar).
// Arquivo separado do interactionCreate.js (que já tem 400+ linhas):
// o discord.js chama TODOS os listeners de InteractionCreate, então
// este só trata os customIds dele (btn_yp_*) e ignora o resto.
// O ID da transação viaja no customId (btn_yp_confirmar:<guildId>:<id>)
// porque o botão pode estar numa DM (solicitação), onde não há guild
// na interação — o servidor é sempre lido do banco, nunca do canal.
//
// REGRA: a mensagem original do painel é Components V2 (IsComponentsV2).
// Ao EDITAR uma mensagem V2, o Discord PROÍBE o campo `content`
// (MESSAGE_CANNOT_USE_LEGACY_FIELDS_WITH_COMPONENTS_V2). Por isso todo
// editReply/update aqui usa container V2 com TextDisplay/MediaGallery,
// nunca `content`. Só `reply`/`followUp` (mensagem nova) usam `content`.
const {
  AttachmentBuilder,
  ContainerBuilder,
  Events,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  TextDisplayBuilder,
} = require('discord.js');
const { formatar } = require('../database/economy');
const store = require('../systems/yunapay/store');
const {
  executarTransferencia,
  aceitarSolicitacao,
  recusarSolicitacao,
  mensagemMotivo,
  getRascunho,
  removerRascunho,
} = require('../systems/yunapay/transferencias');
const { montarRecibo } = require('../systems/yunapay/recibo');
const { containerExtrato, containerDetalhes } = require('../commands/economia/extrato');
const { emojiText } = require('../utils/emojis');

// Container V2 com um texto só — para editar mensagens V2.
function containerTexto(texto) {
  return new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
}

// Edita a mensagem original (já deferida com deferUpdate) com texto V2.
async function editarTextoV2(interaction, texto) {
  await interaction.editReply({
    components: [containerTexto(texto)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

// Avisa o destinatário de uma transferência concluída: DM com valor e
// novo saldo. Se a DM falhar, aviso discreto no canal, SEM o valor.
async function notificarDestinatario(client, interaction, { remetenteId, destinatarioId, valor, saldoDestino }) {
  const texto = `${emojiText('dinheiro')} **Yuna Pay:** <@${remetenteId}> te enviou **${formatar(valor)} moedas**! Seu saldo agora é **${formatar(saldoDestino)} moedas**.`;
  try {
    const user = await client.users.fetch(destinatarioId);
    await user.send({ content: texto });
    return true;
  } catch {
    try {
      if (interaction.channel) {
        await interaction.channel.send(`<@${destinatarioId}> você recebeu uma transferência — veja no /extrato.`);
      }
    } catch {}
    return false;
  }
}

async function mostrarRecibo(interaction, guild, transacao, texto) {
  const { buffer } = await montarRecibo(interaction.client, guild, transacao);
  const nomeArquivo = `recibo-${transacao.id}.png`;
  const container = new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(`attachment://${nomeArquivo}`),
      ),
    );
  await interaction.editReply({
    files: [new AttachmentBuilder(buffer, { name: nomeArquivo })],
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      if (!interaction.isButton()) return;
      const [acao, ...resto] = interaction.customId.split(':');

      // ---- /transferir: confirmar ----
      if (acao === 'btn_yp_confirmar') {
        const guildId = resto[0];
        const draftId = resto[1];
        const draft = getRascunho(draftId);
        if (!draft) {
          // Pode ser duplo clique: a transação já existe com esse ID.
          const tx = store.buscarTransacao(guildId, draftId);
          if (tx) {
            await interaction.deferUpdate().catch(() => {});
            const guild = interaction.guild ?? await interaction.client.guilds.fetch(guildId).catch(() => null);
            if (guild) await mostrarRecibo(interaction, guild, tx, `${emojiText('status_on')} Transferência já concluída!`);
            else await editarTextoV2(interaction, `${emojiText('status_on')} Transferência já concluída!`);
            return;
          }
          await interaction.reply({ content: 'Essa confirmação expirou. Faz a transferência de novo com /transferir.', ephemeral: true });
          return;
        }
        if (interaction.user.id !== draft.remetenteId) {
          await interaction.reply({ content: 'Só quem enviou pode confirmar essa transferência.', ephemeral: true });
          return;
        }
        await interaction.deferUpdate().catch(() => {});
        const res = executarTransferencia(draftId);
        if (!res.ok) {
          const tx = store.buscarTransacao(guildId, draftId);
          if (tx) {
            const guild = interaction.guild ?? await interaction.client.guilds.fetch(guildId).catch(() => null);
            if (guild) await mostrarRecibo(interaction, guild, tx, `${emojiText('status_on')} Transferência já concluída!`);
            else await editarTextoV2(interaction, `${emojiText('status_on')} Transferência já concluída!`);
            return;
          }
          await editarTextoV2(interaction, `${emojiText('status_off')} ${mensagemMotivo(res.motivo, res)}`);
          return;
        }
        const guild = interaction.guild ?? await interaction.client.guilds.fetch(guildId).catch(() => null);
        if (guild) {
          await mostrarRecibo(interaction, guild, res.transacao, res.duplicado ? `${emojiText('status_on')} Transferência já concluída!` : `${emojiText('status_on')} Transferência concluída!`);
        } else {
          await editarTextoV2(interaction, res.duplicado ? `${emojiText('status_on')} Transferência já concluída!` : `${emojiText('status_on')} Transferência concluída!`);
        }
        if (!res.duplicado) {
          await notificarDestinatario(interaction.client, interaction, {
            remetenteId: res.transacao.remetenteId,
            destinatarioId: res.transacao.destinatarioId,
            valor: res.transacao.valor,
            saldoDestino: res.saldoDestino,
          });
        }
        return;
      }

      // ---- /transferir: cancelar ----
      if (acao === 'btn_yp_cancelar') {
        const guildId = resto[0];
        const draftId = resto[1];
        const draft = getRascunho(draftId);
        if (!draft) {
          const tx = store.buscarTransacao(guildId, draftId);
          if (tx) {
            await interaction.reply({ content: 'Essa transferência já foi concluída — não dá mais pra cancelar.', ephemeral: true });
            return;
          }
          await interaction.reply({ content: 'Essa confirmação já expirou.', ephemeral: true });
          return;
        }
        if (interaction.user.id !== draft.remetenteId) {
          await interaction.reply({ content: 'Só quem enviou pode cancelar essa transferência.', ephemeral: true });
          return;
        }
        removerRascunho(draftId);
        await interaction.update({
          components: [containerTexto('Transferência cancelada.')],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- /extrato: paginação e atualização ----
      // O customId carrega o executor (quem abriu o extrato): só ele
      // navega. Sem executor no customId (mensagem anterior ao
      // redesign), aceita — a mensagem é efêmera e só o executor a vê.
      if (acao === 'btn_yp_pag' || acao === 'btn_yp_atualizar') {
        if (!interaction.guild) return;
        const pagina = Number(resto[0]) || 1;
        const tipo = resto[1] ?? 'todas';
        const periodo = resto[2] ?? 'tudo';
        const executorId = resto[3] ?? null;
        if (executorId && interaction.user.id !== executorId) {
          await interaction.reply({ content: 'Só quem abriu esse extrato pode navegar nele.', ephemeral: true });
          return;
        }
        const { components } = containerExtrato(
          interaction.client, interaction.guild.id, interaction.user, { tipo, periodo, pagina },
        );
        await interaction.update({ components, flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /extrato: filtro de tipo / período (volta para a página 1) ----
      if (acao === 'btn_yp_ftipo' || acao === 'btn_yp_fperiodo') {
        if (!interaction.guild) return;
        const tipo = resto[0] ?? 'todas';
        const periodo = resto[1] ?? 'tudo';
        const executorId = resto[2] ?? null;
        if (executorId && interaction.user.id !== executorId) {
          await interaction.reply({ content: 'Só quem abriu esse extrato pode mudar os filtros.', ephemeral: true });
          return;
        }
        const { components } = containerExtrato(
          interaction.client, interaction.guild.id, interaction.user, { tipo, periodo, pagina: 1 },
        );
        await interaction.update({ components, flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /extrato: detalhes de uma transação ----
      if (acao === 'btn_yp_detalhe') {
        if (!interaction.guild) return;
        const txId = resto[0];
        const tipo = resto[1] ?? 'todas';
        const periodo = resto[2] ?? 'tudo';
        const pagina = Number(resto[3]) || 1;
        const executorId = resto[4] ?? null;
        if (executorId && interaction.user.id !== executorId) {
          await interaction.reply({ content: 'Só quem abriu esse extrato pode ver os detalhes.', ephemeral: true });
          return;
        }
        const tx = store.buscarTransacao(interaction.guild.id, txId);
        if (!tx || (tx.remetenteId !== interaction.user.id && tx.destinatarioId !== interaction.user.id)) {
          await interaction.reply({ content: 'Não achei essa transferência no seu extrato.', ephemeral: true });
          return;
        }
        const container = containerDetalhes(interaction.client, interaction.guild.id, interaction.user, tx, { tipo, periodo, pagina });
        await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /extrato: voltar da tela de detalhes para a lista ----
      if (acao === 'btn_yp_voltar') {
        if (!interaction.guild) return;
        const tipo = resto[0] ?? 'todas';
        const periodo = resto[1] ?? 'tudo';
        const pagina = Number(resto[2]) || 1;
        const executorId = resto[3] ?? null;
        if (executorId && interaction.user.id !== executorId) {
          await interaction.reply({ content: 'Só quem abriu esse extrato pode navegar nele.', ephemeral: true });
          return;
        }
        const { components } = containerExtrato(
          interaction.client, interaction.guild.id, interaction.user, { tipo, periodo, pagina },
        );
        await interaction.update({ components, flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /extrato: copiar o ID da transação ----
      // Responde em efêmero com o ID em bloco de código (o Discord não
      // deixa o bot escrever na área de transferência do usuário).
      if (acao === 'btn_yp_copiarid') {
        if (!interaction.guild) return;
        const tx = store.buscarTransacao(interaction.guild.id, resto[0]);
        if (!tx || (tx.remetenteId !== interaction.user.id && tx.destinatarioId !== interaction.user.id)) {
          await interaction.reply({ content: 'Não achei essa transferência no seu extrato.', ephemeral: true });
          return;
        }
        await interaction.reply({ content: `\`${tx.id}\``, ephemeral: true });
        return;
      }

      // ---- /solicitar: aceitar ----
      if (acao === 'btn_yp_solicitar_aceitar') {
        const guildId = resto[0];
        const solId = resto[1];
        const sol = store.getSolicitacao(guildId, solId);
        if (!sol) {
          await interaction.reply({ content: 'Não achei essa solicitação.', ephemeral: true });
          return;
        }
        if (interaction.user.id !== sol.destinatarioId) {
          await interaction.reply({ content: 'Só quem recebeu a solicitação pode responder.', ephemeral: true });
          return;
        }
        await interaction.deferUpdate().catch(() => {});
        const res = aceitarSolicitacao(guildId, solId);
        if (res.ok) {
          const guild = interaction.guild ?? await interaction.client.guilds.fetch(guildId).catch(() => null);
          if (guild) {
            await mostrarRecibo(interaction, guild, res.transacao, res.duplicado ? `${emojiText('status_on')} Solicitação já aceita — transferência concluída!` : `${emojiText('status_on')} Solicitação aceita — transferência concluída!`);
          } else {
            await editarTextoV2(interaction, res.duplicado ? `${emojiText('status_on')} Solicitação já aceita!` : `${emojiText('status_on')} Solicitação aceita — transferência concluída!`);
          }
          if (!res.duplicado) {
            await notificarDestinatario(interaction.client, interaction, {
              remetenteId: sol.destinatarioId,
              destinatarioId: sol.solicitanteId,
              valor: sol.valor,
              saldoDestino: res.saldoDestino,
            });
          }
          return;
        }
        if (res.motivo === 'saldo-insuficiente') {
          // Segue pendente: avisa em efêmero e mantém os botões para
          // tentar de novo depois de ganhar mais moedas.
          await interaction.followUp({ content: `${emojiText('status_off')} Saldo insuficiente no momento — você tem **${formatar(res.saldo ?? 0)} moedas**. A solicitação continua pendente, tente de novo depois.`, ephemeral: true }).catch(() => {});
          return;
        }
        await editarTextoV2(interaction, `${emojiText('status_off')} ${mensagemMotivo(res.motivo, res)}`);
        return;
      }

      // ---- /solicitar: recusar ----
      if (acao === 'btn_yp_solicitar_recusar') {
        const guildId = resto[0];
        const solId = resto[1];
        const sol = store.getSolicitacao(guildId, solId);
        if (!sol) {
          await interaction.reply({ content: 'Não achei essa solicitação.', ephemeral: true });
          return;
        }
        if (interaction.user.id !== sol.destinatarioId) {
          await interaction.reply({ content: 'Só quem recebeu a solicitação pode responder.', ephemeral: true });
          return;
        }
        await interaction.deferUpdate().catch(() => {});
        const res = recusarSolicitacao(guildId, solId);
        if (!res.ok) {
          await editarTextoV2(interaction, `${emojiText('status_off')} ${mensagemMotivo(res.motivo, res)}`);
          return;
        }
        await editarTextoV2(interaction, 'Solicitação recusada.');
        try {
          const solicitante = await interaction.client.users.fetch(sol.solicitanteId);
          await solicitante.send({ content: `${emojiText('dinheiro')} **Yuna Pay:** <@${sol.destinatarioId}> recusou sua solicitação de **${formatar(sol.valor)} moedas**.` });
        } catch {}
        return;
      }
    } catch (err) {
      // Interação expirada (10062): o usuário clicou tarde demais e
      // não há como responder — só ignora, sem erro no chat.
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação (yunapay):', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, ephemeral: true }).catch(() => {});
      } else {
        // Já deferida: o usuário está esperando — avisa em efêmero em
        // vez de deixar o botão sem resposta.
        await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, ephemeral: true }).catch(() => {});
      }
    }
  },
};
