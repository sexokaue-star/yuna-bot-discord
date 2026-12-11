// Ajuste de moedas pelo dono (/dono → Moedas): adicionar ou remover
// moedas da carteira ou do banco de um usuário, reusando a economia
// existente (addMoedas/addBanco) e registrando no extrato do usuário
// (yunapay.json, origem 'dono') quando o ajuste é feito num servidor.
// Remover nunca deixa o saldo negativo: remove só até zerar (clamp) e
// o painel avisa quanto foi removido de verdade.
const { addBanco, addMoedas, getCarteira } = require('../../database/economy');
const yunapayStore = require('../yunapay/store');

const VALOR_MAX = 1_000_000_000;
const DESTINOS = { carteira: 'Carteira', banco: 'Banco' };
const ACOES = { adicionar: 'Adicionar', remover: 'Remover' };

// Aceita "1000", "1.000" e "1 000". Devolve inteiro positivo ou null.
function parseValor(bruto) {
  const limpo = String(bruto ?? '').trim().replace(/[.\s]/g, '');
  if (!/^\d+$/.test(limpo)) return null;
  const valor = Number(limpo);
  if (!Number.isSafeInteger(valor) || valor < 1 || valor > VALOR_MAX) return null;
  return valor;
}

function saldoDe(carteira, destino) {
  return destino === 'banco' ? carteira.banco : carteira.moedas;
}

// Prévia do ajuste (antes/depois) sem aplicar nada.
function previaAjuste(alvoId, destino, acao, valor) {
  const carteira = getCarteira(alvoId);
  const antes = saldoDe(carteira, destino);
  const aplicado = acao === 'remover' ? Math.min(valor, antes) : valor;
  const depois = acao === 'remover' ? antes - aplicado : antes + aplicado;
  return { antes, depois, aplicado, clamp: aplicado < valor };
}

// Aplica o ajuste e registra no extrato (se houver servidor).
// Devolve { antes, depois, aplicado, clamp, transacao }.
function aplicarAjuste({ donoId, alvoId, destino, acao, valor, guildId = null, agora = Date.now() }) {
  const previa = previaAjuste(alvoId, destino, acao, valor);
  if (previa.aplicado > 0) {
    const delta = acao === 'remover' ? -previa.aplicado : previa.aplicado;
    if (destino === 'banco') addBanco(alvoId, delta);
    else addMoedas(alvoId, delta);
  }
  let transacao = null;
  if (guildId && previa.aplicado > 0) {
    transacao = {
      id: `DONO-${agora.toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      guildId,
      // Adicionar: dono → usuário (entrada no extrato dele).
      // Remover: usuário → dono (saída no extrato dele).
      remetenteId: acao === 'remover' ? alvoId : donoId,
      destinatarioId: acao === 'remover' ? donoId : alvoId,
      valor: previa.aplicado,
      taxa: 0,
      descricao: `Ajuste do dono (${DESTINOS[destino].toLowerCase()})`,
      data: agora,
      status: 'concluida',
      origem: 'dono',
    };
    yunapayStore.adicionarTransacao(guildId, transacao);
  }
  return { ...previa, transacao };
}

module.exports = { VALOR_MAX, DESTINOS, ACOES, parseValor, previaAjuste, aplicarAjuste };
