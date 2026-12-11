// Banco de transferências, POR SERVIDOR (mesma separação do XP e dos trabalhos):
// yunapay.json: { guildId: {
//   transacoes: [{ id, guildId, remetenteId, destinatarioId, valor,
//                  taxa, descricao, data, status, origem }],
//   solicitacoes: [{ id, guildId, solicitanteId, destinatarioId, valor,
//                    motivo, data, status, transacaoId }]
// } }
// - status da transação: 'concluida' (único status final de pagamento;
//   cancelamentos e recusas nunca chegam a virar transação).
// - status da solicitação: 'pendente' | 'aceita' | 'recusada' | 'expirada'.
// - As transações são guardadas mais recentes primeiro e limitadas a
//   1000 por servidor (o extrato pagina 10 por vez); as solicitações a
//   200 por servidor (as antigas são descartadas).
// O arquivo entra no backup do GitHub (persistencia.js): o disco do
// Render é temporário, e nada pode se perder num deploy.
const { read, write } = require('../../database/db');

const ARQUIVO = 'yunapay.json';
const MAX_TRANSACOES = 1000;
const MAX_SOLICITACOES = 200;

function novoGuild() {
  return { transacoes: [], solicitacoes: [] };
}

function getGuild(guildId) {
  const all = read(ARQUIVO);
  return all[guildId] ?? novoGuild();
}

function saveGuild(guildId, dados) {
  const all = read(ARQUIVO);
  all[guildId] = dados;
  write(ARQUIVO, all);
  return dados;
}

function adicionarTransacao(guildId, tx) {
  const g = getGuild(guildId);
  g.transacoes.unshift(tx);
  if (g.transacoes.length > MAX_TRANSACOES) g.transacoes.length = MAX_TRANSACOES;
  saveGuild(guildId, g);
  return tx;
}

function buscarTransacao(guildId, id) {
  return getGuild(guildId).transacoes.find((t) => t.id === id) ?? null;
}

// Extrato do usuário neste servidor: só as transações em que ele é
// remetente ou destinatário. tipo: 'todas' | 'enviadas' | 'recebidas'.
// periodoMs: null = tudo; senão, só transações com data >= agora - periodoMs.
// Devolve mais recentes primeiro.
function listarTransacoes(guildId, userId, { tipo = 'todas', periodoMs = null, agora = Date.now() } = {}) {
  const corte = periodoMs === null ? 0 : agora - periodoMs;
  return getGuild(guildId).transacoes.filter((t) => {
    if (t.data < corte) return false;
    if (tipo === 'enviadas') return t.remetenteId === userId;
    if (tipo === 'recebidas') return t.destinatarioId === userId;
    return t.remetenteId === userId || t.destinatarioId === userId;
  }).sort((a, b) => b.data - a.data);
}

function adicionarSolicitacao(guildId, sol) {
  const g = getGuild(guildId);
  g.solicitacoes.unshift(sol);
  if (g.solicitacoes.length > MAX_SOLICITACOES) g.solicitacoes.length = MAX_SOLICITACOES;
  saveGuild(guildId, g);
  return sol;
}

function getSolicitacao(guildId, id) {
  return getGuild(guildId).solicitacoes.find((s) => s.id === id) ?? null;
}

function atualizarSolicitacao(guildId, id, patch) {
  const g = getGuild(guildId);
  const sol = g.solicitacoes.find((s) => s.id === id);
  if (!sol) return null;
  Object.assign(sol, patch);
  saveGuild(guildId, g);
  return sol;
}

module.exports = {
  ARQUIVO,
  MAX_TRANSACOES,
  MAX_SOLICITACOES,
  novoGuild,
  getGuild,
  saveGuild,
  adicionarTransacao,
  buscarTransacao,
  listarTransacoes,
  adicionarSolicitacao,
  getSolicitacao,
  atualizarSolicitacao,
};
