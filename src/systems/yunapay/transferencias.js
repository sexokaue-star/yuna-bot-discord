// Núcleo de transferências: validação, confirmação, pagamento e solicitações.
// - O pagamento (débito + crédito) acontece num único bloco síncrono:
//   lê economia.json uma vez, altera as duas carteiras em memória e
//   escreve uma única vez. Como o Node é single-thread e não há await
//   entre a leitura e a escrita, nenhuma outra operação entra no meio.
// - Idempotência: cada confirmação tem um ID de transação pré-gerado
//   (o rascunho). Se a transação com esse ID já existe, o segundo
//   clique não paga de novo. O rascunho é removido da memória ANTES de
//   qualquer await, fechando a janela de duplo clique.
// - O saldo é validado duas vezes: ao abrir o painel e de novo no
//   momento da confirmação (com a taxa recalculada).
// - Rascunhos de confirmação vivem só em memória e expiram em 5 min
//   (se o bot reiniciar, somem — o botão responde "expirou").
// - Solicitações vivem no banco (yunapay.json) e expiram em 24h.
const crypto = require('node:crypto');
const { read, write } = require('../../database/db');
const { getCarteira, formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const store = require('./store');
const { getLimites, calcularTaxa } = require('./limites');

const RASCUNHO_TTL_MS = 5 * 60 * 1000; // 5 minutos para confirmar
const SOLICITACAO_TTL_MS = 24 * 60 * 60 * 1000; // 24 horas para responder

// Dia no fuso do usuário (America/Recife), formato AAAA-MM-DD.
function diaRecife(ts) {
  return new Date(ts).toLocaleDateString('en-CA', { timeZone: 'America/Recife' });
}

function gerarIdTransacao(guildId) {
  let id;
  do {
    id = `YP-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  } while (store.buscarTransacao(guildId, id));
  return id;
}

// Total enviado hoje (só transações concluídas, dia de Recife).
function resumoDiario(guildId, userId, agora = Date.now()) {
  const hoje = diaRecife(agora);
  let total = 0;
  let qtd = 0;
  for (const t of store.getGuild(guildId).transacoes) {
    if (t.remetenteId !== userId || t.status !== 'concluida') continue;
    if (diaRecife(t.data) !== hoje) continue;
    total += t.valor;
    qtd += 1;
  }
  return { total, qtd };
}

// Valida uma transferência ANTES de mostrar o painel e DE NOVO na
// confirmação. Devolve { ok, taxa, limites, saldo } ou
// { ok: false, motivo, ... }.
function validarTransferencia({ guildId, remetenteId, destinatarioId, valor, ehBot = false, agora = Date.now() }) {
  if (remetenteId === destinatarioId) return { ok: false, motivo: 'si-mesmo', guildId };
  if (ehBot) return { ok: false, motivo: 'bot', guildId };
  if (!Number.isInteger(valor) || valor < 1) return { ok: false, motivo: 'valor-invalido', guildId };
  const lim = getLimites(guildId);
  if (valor < lim.minimo) return { ok: false, motivo: 'abaixo-minimo', limites: lim, guildId };
  if (valor > lim.maximo) return { ok: false, motivo: 'acima-maximo', limites: lim, guildId };
  const taxa = calcularTaxa(valor, lim.taxa);
  const resumo = resumoDiario(guildId, remetenteId, agora);
  if (lim.limiteDiario > 0 && resumo.total + valor > lim.limiteDiario) {
    return { ok: false, motivo: 'limite-diario', limites: lim, resumo, taxa, guildId };
  }
  if (lim.maxTransferenciasDia > 0 && resumo.qtd >= lim.maxTransferenciasDia) {
    return { ok: false, motivo: 'max-transferencias-dia', limites: lim, resumo, taxa, guildId };
  }
  const saldo = getCarteira(remetenteId).moedas;
  if (saldo < valor + taxa) return { ok: false, motivo: 'saldo-insuficiente', saldo, taxa, limites: lim, guildId };
  return { ok: true, taxa, limites: lim, saldo, guildId };
}

function mensagemMotivo(motivo, ctx = {}) {
  const nome = nomeMoeda(ctx.guildId);
  switch (motivo) {
    case 'si-mesmo': return 'Você não pode transferir para você mesmo.';
    case 'bot': return 'Não é possível transferir para um bot.';
    case 'valor-invalido': return 'O valor precisa ser um número inteiro maior que zero.';
    case 'abaixo-minimo': return `O valor mínimo por transferência neste servidor é **${formatar(ctx.limites?.minimo ?? 1)} ${nome}**.`;
    case 'acima-maximo': return `O valor máximo por transferência neste servidor é **${formatar(ctx.limites?.maximo ?? 0)} ${nome}**.`;
    case 'limite-diario': return `Você já enviou **${formatar(ctx.resumo?.total ?? 0)} ${nome}** hoje e o limite diário é **${formatar(ctx.limites?.limiteDiario ?? 0)} ${nome}**.`;
    case 'max-transferencias-dia': return `Você já fez **${ctx.resumo?.qtd ?? 0} transferências** hoje e o limite é **${ctx.limites?.maxTransferenciasDia ?? 0}** por dia.`;
    case 'saldo-insuficiente': return `Saldo insuficiente: você tem **${formatar(ctx.saldo ?? 0)} ${nome}**.`;
    case 'expirado': return 'Essa confirmação expirou. Faz a transferência de novo com /transferir.';
    case 'nao-encontrada': return 'Não foi possível encontrar essa transferência ou solicitação.';
    case 'recusada': return 'Essa solicitação já foi recusada.';
    case 'aceita': return 'Essa solicitação já foi aceita.';
    default: return 'Não consegui fazer isso agora, tenta de novo daqui a pouco.';
  }
}

// ---- Rascunhos de confirmação (só memória) ----
const rascunhos = new Map(); // id -> draft

function criarRascunho({ guildId, remetenteId, destinatarioId, valor, descricao = '', criadoEm = Date.now() }) {
  const id = gerarIdTransacao(guildId);
  const draft = { id, guildId, remetenteId, destinatarioId, valor, descricao, criadoEm };
  rascunhos.set(id, draft);
  return draft;
}

function getRascunho(id) {
  return rascunhos.get(id) ?? null;
}

function removerRascunho(id) {
  return rascunhos.delete(id);
}

// ---- Pagamento atômico (usado pela confirmação e pelo aceite) ----
// Revalida o saldo por dentro (defesa extra) e, num único bloco
// síncrono, debita do remetente e credita o destinatário com uma
// única escrita em economia.json.
function executarPagamento({ guildId, remetenteId, destinatarioId, valor, taxa = 0, descricao = '', origem = 'transferencia', id, agora = Date.now() }) {
  const carteiras = read('economia.json');
  const rem = { moedas: 0, banco: 0, ...(carteiras[remetenteId] ?? {}) };
  const dest = { moedas: 0, banco: 0, ...(carteiras[destinatarioId] ?? {}) };
  const total = valor + taxa;
  if (rem.moedas < total) return { ok: false, motivo: 'saldo-insuficiente', saldo: rem.moedas, guildId };
  const saldoAntes = rem.moedas;
  rem.moedas -= total;
  dest.moedas += valor;
  carteiras[remetenteId] = rem;
  carteiras[destinatarioId] = dest;
  write('economia.json', carteiras);
  const tx = {
    id,
    guildId,
    remetenteId,
    destinatarioId,
    valor,
    taxa,
    descricao: descricao ?? '',
    data: agora,
    status: 'concluida',
    origem,
  };
  store.adicionarTransacao(guildId, tx);
  return { ok: true, transacao: tx, saldoAntes, saldoDepois: rem.moedas, saldoDestino: dest.moedas };
}

// Confirma um rascunho: expiração, idempotência, revalidação do saldo
// e pagamento. Devolve { ok, transacao, ... } ou { ok: false, motivo }.
function executarTransferencia(draftId, { agora = Date.now() } = {}) {
  const draft = rascunhos.get(draftId);
  if (!draft) return { ok: false, motivo: 'expirado' };
  rascunhos.delete(draftId);
  if (agora - draft.criadoEm > RASCUNHO_TTL_MS) return { ok: false, motivo: 'expirado' };
  const existente = store.buscarTransacao(draft.guildId, draft.id);
  if (existente) return { ok: true, duplicado: true, transacao: existente };
  const validacao = validarTransferencia({
    guildId: draft.guildId,
    remetenteId: draft.remetenteId,
    destinatarioId: draft.destinatarioId,
    valor: draft.valor,
    agora,
  });
  if (!validacao.ok) return { ok: false, motivo: validacao.motivo, ...validacao };
  return executarPagamento({
    guildId: draft.guildId,
    remetenteId: draft.remetenteId,
    destinatarioId: draft.destinatarioId,
    valor: draft.valor,
    taxa: validacao.taxa,
    descricao: draft.descricao,
    origem: 'transferencia',
    id: draft.id,
    agora,
  });
}

// ---- Solicitações ----
function criarSolicitacao({ guildId, solicitanteId, destinatarioId, valor, motivo = '', agora = Date.now() }) {
  const sol = {
    id: gerarIdTransacao(guildId),
    guildId,
    solicitanteId,
    destinatarioId,
    valor,
    motivo: motivo ?? '',
    data: agora,
    status: 'pendente',
    transacaoId: null,
  };
  store.adicionarSolicitacao(guildId, sol);
  return sol;
}

function aceitarSolicitacao(guildId, solicitacaoId, { agora = Date.now() } = {}) {
  const sol = store.getSolicitacao(guildId, solicitacaoId);
  if (!sol) return { ok: false, motivo: 'nao-encontrada' };
  if (sol.status === 'aceita' && sol.transacaoId) {
    const tx = store.buscarTransacao(guildId, sol.transacaoId);
    return { ok: true, duplicado: true, transacao: tx, solicitacao: sol };
  }
  if (sol.status !== 'pendente') return { ok: false, motivo: sol.status, solicitacao: sol };
  if (agora - sol.data > SOLICITACAO_TTL_MS) {
    store.atualizarSolicitacao(guildId, solicitacaoId, { status: 'expirada' });
    return { ok: false, motivo: 'expirada', solicitacao: { ...sol, status: 'expirada' } };
  }
  // Quem paga é o destinatário da solicitação (para o solicitante).
  const validacao = validarTransferencia({
    guildId,
    remetenteId: sol.destinatarioId,
    destinatarioId: sol.solicitanteId,
    valor: sol.valor,
    agora,
  });
  if (!validacao.ok) return { ok: false, motivo: validacao.motivo, solicitacao: sol, ...validacao };
  const res = executarPagamento({
    guildId,
    remetenteId: sol.destinatarioId,
    destinatarioId: sol.solicitanteId,
    valor: sol.valor,
    taxa: validacao.taxa,
    descricao: sol.motivo,
    origem: 'solicitacao',
    id: gerarIdTransacao(guildId),
    agora,
  });
  if (!res.ok) return { ok: false, motivo: res.motivo, solicitacao: sol, guildId };
  store.atualizarSolicitacao(guildId, solicitacaoId, { status: 'aceita', transacaoId: res.transacao.id });
  return { ok: true, transacao: res.transacao, solicitacao: { ...sol, status: 'aceita', transacaoId: res.transacao.id }, saldoAntes: res.saldoAntes, saldoDepois: res.saldoDepois, saldoDestino: res.saldoDestino };
}

function recusarSolicitacao(guildId, solicitacaoId, { agora = Date.now() } = {}) {
  const sol = store.getSolicitacao(guildId, solicitacaoId);
  if (!sol) return { ok: false, motivo: 'nao-encontrada' };
  if (sol.status !== 'pendente') return { ok: false, motivo: sol.status, solicitacao: sol };
  if (agora - sol.data > SOLICITACAO_TTL_MS) {
    store.atualizarSolicitacao(guildId, solicitacaoId, { status: 'expirada' });
    return { ok: false, motivo: 'expirada', solicitacao: { ...sol, status: 'expirada' } };
  }
  store.atualizarSolicitacao(guildId, solicitacaoId, { status: 'recusada' });
  return { ok: true, solicitacao: { ...sol, status: 'recusada' } };
}

module.exports = {
  RASCUNHO_TTL_MS,
  SOLICITACAO_TTL_MS,
  diaRecife,
  gerarIdTransacao,
  resumoDiario,
  validarTransferencia,
  mensagemMotivo,
  criarRascunho,
  getRascunho,
  removerRascunho,
  executarPagamento,
  executarTransferencia,
  criarSolicitacao,
  aceitarSolicitacao,
  recusarSolicitacao,
};
