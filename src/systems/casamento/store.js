// Casamento (global, 1 por usuário): /casar pede, o alvo aceita ou
// recusa nos botões em até 5 min; o custo de 1.000 moedas sai da
// carteira de quem pediu, debitado SÓ no aceite e revalidado na
// hora. /divorciar encerra sem custo. Fica em casamento.json via
// database/db.js (o coordenador registra o backup em
// persistencia.js).
//
// casamento.json: {
//   casamentos: { userId: { conjugeId, desde, pedidoPor } },
//     // os dois lados gravados (leitura direta por usuário)
//   pedidos: { pedidoId: { deId, paraId, criadoEm, expiraEm } },
//     // pedidos pendentes; expirados são limpos na leitura/uso
//   repBonus: { doadorId: timestamp do último bônus de /rep },
// }
// Bônus de casados: além da reputação normal (1x/dia, em
// systems/economia), quem é casado pode dar +1 de reputação por
// dia para o cônjuge — ou seja, até 2x/dia para o cônjuge. O
// bônus tem relógio próprio de 24h e não mexe no cooldown normal.
const { read, write } = require('../../database/db');
const { getCarteira, addMoedas } = require('../../database/economy');
const ecoStore = require('../economia/store');

const ARQUIVO = 'casamento.json';
const CUSTO_CASAMENTO = 1000;
const PEDIDO_EXPIRA_MS = 5 * 60 * 1000;
const REP_BONUS_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function getDados() {
  const d = read(ARQUIVO);
  return {
    casamentos: { ...(d.casamentos ?? {}) },
    pedidos: { ...(d.pedidos ?? {}) },
    repBonus: { ...(d.repBonus ?? {}) },
  };
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

// Casamento atual do usuário (ou null): { conjugeId, desde,
// pedidoPor }. Exportada para o selo no /perfil (integração do
// coordenador em perfil/perfilCard).
function obterCasamento(userId) {
  const casamento = getDados().casamentos[userId] ?? null;
  return casamento ? { ...casamento } : null;
}

function saoCasados(userId, outroId) {
  if (!userId || !outroId || userId === outroId) return false;
  return getDados().casamentos[userId]?.conjugeId === outroId;
}

// Remove pedidos expirados de `dados` (mutação local); devolve se
// algo mudou, para quem chamou decidir salvar.
function limparExpirados(dados, agora) {
  let mudou = false;
  for (const [pedidoId, pedido] of Object.entries(dados.pedidos)) {
    if (agora >= pedido.expiraEm) {
      delete dados.pedidos[pedidoId];
      mudou = true;
    }
  }
  return mudou;
}

// Pedido pendente pelo id (ou null); expirado conta como ausente
// e é limpo do arquivo.
function obterPedido(pedidoId, agora = Date.now()) {
  const dados = getDados();
  if (limparExpirados(dados, agora)) saveDados(dados);
  const pedido = dados.pedidos[pedidoId] ?? null;
  return pedido ? { id: pedidoId, ...pedido } : null;
}

// Cria o pedido (sem debitar nada). Recusas: si mesmo, bot, um
// dos dois já casado, saldo da carteira abaixo do custo e pedido
// pendente de quem pede (1 por vez, para não spammar pedidos).
function criarPedido({ deId, paraId, paraBot = false, agora = Date.now() }) {
  if (paraId === deId) return { ok: false, motivo: 'si-mesmo' };
  if (paraBot) return { ok: false, motivo: 'bot' };
  const dados = getDados();
  limparExpirados(dados, agora);
  const casamentoDe = dados.casamentos[deId] ?? null;
  if (casamentoDe) {
    saveDados(dados);
    return { ok: false, motivo: 'ja-casado', quem: 'de', conjugeId: casamentoDe.conjugeId };
  }
  const casamentoPara = dados.casamentos[paraId] ?? null;
  if (casamentoPara) {
    saveDados(dados);
    return { ok: false, motivo: 'ja-casado', quem: 'para', conjugeId: casamentoPara.conjugeId };
  }
  const pendente = Object.entries(dados.pedidos)
    .find(([, pedido]) => pedido.deId === deId);
  if (pendente) {
    saveDados(dados);
    return { ok: false, motivo: 'pedido-pendente', pedido: { id: pendente[0], ...pendente[1] } };
  }
  const saldo = getCarteira(deId).moedas;
  if (saldo < CUSTO_CASAMENTO) {
    saveDados(dados);
    return { ok: false, motivo: 'saldo-insuficiente', saldo, custo: CUSTO_CASAMENTO };
  }
  const pedidoId = `p${agora.toString(36)}${deId}`;
  dados.pedidos[pedidoId] = {
    deId,
    paraId,
    criadoEm: agora,
    expiraEm: agora + PEDIDO_EXPIRA_MS,
  };
  saveDados(dados);
  return { ok: true, pedido: { id: pedidoId, ...dados.pedidos[pedidoId] }, custo: CUSTO_CASAMENTO };
}

// Aceite do alvo: revalida expiração, casamento dos dois e saldo
// de quem pediu; debita o custo 1x e grava o casamento dos dois
// lados. O pedido sai do arquivo no mesmo passo (síncrono), então
// clique duplo cai em 'nao-encontrado' e nunca debita duas vezes.
// Saldo insuficiente mantém o pedido até expirar (dá para juntar
// as moedas e aceitar de novo); já casado encerra o pedido.
function aceitarPedido({ pedidoId, userId, agora = Date.now() }) {
  const dados = getDados();
  const pedido = dados.pedidos[pedidoId] ?? null;
  if (!pedido) return { ok: false, motivo: 'nao-encontrado' };
  if (agora >= pedido.expiraEm) {
    delete dados.pedidos[pedidoId];
    saveDados(dados);
    return { ok: false, motivo: 'expirado', pedido: { id: pedidoId, ...pedido } };
  }
  if (userId !== pedido.paraId) return { ok: false, motivo: 'nao-e-o-alvo', pedido: { id: pedidoId, ...pedido } };
  const casamentoDe = dados.casamentos[pedido.deId] ?? null;
  const casamentoPara = dados.casamentos[pedido.paraId] ?? null;
  if (casamentoDe || casamentoPara) {
    delete dados.pedidos[pedidoId];
    saveDados(dados);
    return {
      ok: false,
      motivo: 'ja-casado',
      quem: casamentoDe ? 'de' : 'para',
      conjugeId: (casamentoDe ?? casamentoPara).conjugeId,
      pedido: { id: pedidoId, ...pedido },
    };
  }
  const saldoAntes = getCarteira(pedido.deId).moedas;
  if (saldoAntes < CUSTO_CASAMENTO) {
    return {
      ok: false,
      motivo: 'saldo-insuficiente',
      saldo: saldoAntes,
      custo: CUSTO_CASAMENTO,
      pedido: { id: pedidoId, ...pedido },
    };
  }
  delete dados.pedidos[pedidoId];
  dados.casamentos[pedido.deId] = { conjugeId: pedido.paraId, desde: agora, pedidoPor: pedido.deId };
  dados.casamentos[pedido.paraId] = { conjugeId: pedido.deId, desde: agora, pedidoPor: pedido.deId };
  saveDados(dados);
  const saldoDepois = addMoedas(pedido.deId, -CUSTO_CASAMENTO);
  return {
    ok: true,
    deId: pedido.deId,
    paraId: pedido.paraId,
    custo: CUSTO_CASAMENTO,
    saldoAntes,
    saldoDepois,
    desde: agora,
  };
}

// Recusa do alvo: encerra o pedido sem debitar nada.
function recusarPedido({ pedidoId, userId, agora = Date.now() }) {
  const dados = getDados();
  const pedido = dados.pedidos[pedidoId] ?? null;
  if (!pedido) return { ok: false, motivo: 'nao-encontrado' };
  if (agora >= pedido.expiraEm) {
    delete dados.pedidos[pedidoId];
    saveDados(dados);
    return { ok: false, motivo: 'expirado', pedido: { id: pedidoId, ...pedido } };
  }
  if (userId !== pedido.paraId) return { ok: false, motivo: 'nao-e-o-alvo', pedido: { id: pedidoId, ...pedido } };
  delete dados.pedidos[pedidoId];
  saveDados(dados);
  return { ok: true, deId: pedido.deId, paraId: pedido.paraId };
}

// Divórcio sem custo: remove os dois lados. conjugeEsperadoId
// (vindo do botão de confirmação) garante que o casamento
// encerrado é o mesmo que estava no painel.
function divorciar(userId, { conjugeEsperadoId = null, agora = Date.now() } = {}) {
  const dados = getDados();
  const casamento = dados.casamentos[userId] ?? null;
  if (!casamento) return { ok: false, motivo: 'nao-casado' };
  if (conjugeEsperadoId && casamento.conjugeId !== conjugeEsperadoId) {
    return { ok: false, motivo: 'conjuge-mudou', conjugeId: casamento.conjugeId };
  }
  delete dados.casamentos[userId];
  if (dados.casamentos[casamento.conjugeId]?.conjugeId === userId) {
    delete dados.casamentos[casamento.conjugeId];
  }
  saveDados(dados);
  return { ok: true, exConjugeId: casamento.conjugeId, desde: casamento.desde, divorciadoEm: agora };
}

// Quanto falta (ms) para o bônus de rep do doador liberar; 0 =
// pode usar agora.
function faltaBonusRep(doadorId, agora = Date.now()) {
  const ultimo = getDados().repBonus[doadorId] ?? 0;
  if (!ultimo) return 0;
  return Math.max(0, REP_BONUS_COOLDOWN_MS - (agora - ultimo));
}

// Bônus de casados do /rep: +1 de reputação para o cônjuge, 1x a
// cada 24h por doador, sem tocar no cooldown normal (o total sobe
// em eco-novos.json, ultimaDoacao fica como está). Chamado pelo
// /rep só quando a doação normal caiu no cooldown — assim o
// cônjuge recebe até 2x/dia (normal + bônus).
function tentarRepBonus({ doadorId, alvoId, agora = Date.now() }) {
  const dados = getDados();
  if (dados.casamentos[doadorId]?.conjugeId !== alvoId) {
    return { ok: false, motivo: 'nao-casados' };
  }
  const ultimo = dados.repBonus[doadorId] ?? 0;
  const faltaMs = ultimo ? Math.max(0, REP_BONUS_COOLDOWN_MS - (agora - ultimo)) : 0;
  if (faltaMs > 0) return { ok: false, motivo: 'cooldown', faltaMs };
  dados.repBonus[doadorId] = agora;
  saveDados(dados);
  const eco = ecoStore.getDados();
  eco.rep.totais[alvoId] = (eco.rep.totais[alvoId] ?? 0) + 1;
  ecoStore.saveDados(eco);
  return { ok: true, total: eco.rep.totais[alvoId] };
}

module.exports = {
  ARQUIVO,
  CUSTO_CASAMENTO,
  PEDIDO_EXPIRA_MS,
  REP_BONUS_COOLDOWN_MS,
  obterCasamento,
  saoCasados,
  obterPedido,
  criarPedido,
  aceitarPedido,
  recusarPedido,
  divorciar,
  faltaBonusRep,
  tentarRepBonus,
};
