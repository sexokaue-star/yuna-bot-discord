// Posições da bolsa fictícia (/investir): cotas fracionárias das
// cotas da Kurova, compradas com moedas da carteira (mín. 10) e
// vendidas por valor em moedas ou tudo. Sem alavancagem (nunca
// perde mais que o aplicado) e sem taxa.
//
// Dados em src/data/investimento.json via database/db.js:
//   { posicoes: { userId: { cotas, custoTotal } } }
// cotas com 4 casas; custoTotal é o total aplicado ainda em aberto
// (na venda parcial sai proporcionalmente, então o preço médio do
// restante não muda).
//
// A carteira é mexida via database/economy (getCarteira para ler e
// addMoedas com valor negativo para debitar — economy.js não
// exporta saveCarteira). Comprar/vender são síncronos do início ao
// fim: saldo e posição são relidos e revalidados no clique, sem
// await entre conferir e debitar/creditar, então um clique duplo
// nunca debita além do saldo nem vende a mesma posição duas vezes.
const { read, write } = require('../../database/db');
const { getCarteira, addMoedas } = require('../../database/economy');
const { precoEm } = require('./mercado');

const ARQUIVO = 'investimento.json';
const COMPRA_MINIMA = 10;

function arredondar4(valor) {
  return Math.round(valor * 10000) / 10000;
}

function lerDados() {
  const dados = read(ARQUIVO, { posicoes: {} });
  if (!dados || typeof dados !== 'object' || !dados.posicoes || typeof dados.posicoes !== 'object') {
    return { posicoes: {} };
  }
  return dados;
}

function posicaoBruta(dados, userId) {
  const p = dados.posicoes[userId];
  if (!p || !(Number(p.cotas) > 0)) return null;
  return { cotas: arredondar4(Number(p.cotas)), custoTotal: Math.max(0, Number(p.custoTotal) || 0) };
}

// Posição do usuário já valorada no preço de `agora`. Sem posição,
// devolve zeros (cotas 0) para o painel tratar num lugar só.
function posicao(userId, agora = Date.now()) {
  const bruta = posicaoBruta(lerDados(), userId);
  const precoAtual = precoEm(agora);
  if (!bruta) {
    return {
      cotas: 0, custoTotal: 0, precoMedio: 0, precoAtual,
      valorAtual: 0, lucro: 0, lucroPct: 0,
    };
  }
  const valorAtual = bruta.cotas * precoAtual;
  const lucro = valorAtual - bruta.custoTotal;
  return {
    cotas: bruta.cotas,
    custoTotal: bruta.custoTotal,
    precoMedio: bruta.custoTotal / bruta.cotas,
    precoAtual,
    valorAtual,
    lucro,
    lucroPct: bruta.custoTotal > 0 ? (lucro / bruta.custoTotal) * 100 : 0,
  };
}

// Compra `valor` moedas em cotas. Resultados:
// { ok: true, valor, cotas, preco, posicao, saldo }
// { ok: false, motivo: 'valor_invalido'|'valor_minimo'|'sem_saldo', saldo? }
function comprar(userId, valor, agora = Date.now()) {
  const moedas = Math.floor(Number(valor));
  if (!Number.isFinite(moedas) || moedas <= 0) return { ok: false, motivo: 'valor_invalido' };
  if (moedas < COMPRA_MINIMA) return { ok: false, motivo: 'valor_minimo', minimo: COMPRA_MINIMA };

  const saldo = getCarteira(userId).moedas;
  if (saldo < moedas) return { ok: false, motivo: 'sem_saldo', saldo };

  const preco = precoEm(agora);
  const cotasCompradas = arredondar4(moedas / preco);

  // Débito e posição no mesmo bloco síncrono, depois da revalidação.
  const saldoDepois = addMoedas(userId, -moedas);
  const dados = lerDados();
  const atual = posicaoBruta(dados, userId) ?? { cotas: 0, custoTotal: 0 };
  dados.posicoes[userId] = {
    cotas: arredondar4(atual.cotas + cotasCompradas),
    custoTotal: arredondar4(atual.custoTotal + moedas),
  };
  write(ARQUIVO, dados);

  return {
    ok: true, valor: moedas, cotas: cotasCompradas, preco,
    posicao: posicao(userId, agora), saldo: saldoDepois,
  };
}

// Vende `valor` moedas da posição, ou 'tudo'. Resultados:
// { ok: true, credito, cotas, preco, posicao, saldo }
// { ok: false, motivo: 'valor_invalido'|'sem_posicao'|'posicao_insuficiente', valorAtual? }
function vender(userId, valor, agora = Date.now()) {
  const dados = lerDados();
  const atual = posicaoBruta(dados, userId);
  if (!atual) return { ok: false, motivo: 'sem_posicao' };

  const preco = precoEm(agora);
  const valorAtual = atual.cotas * preco;
  const tudo = valor === 'tudo';

  let credito;
  let cotasVendidas;
  if (tudo) {
    // Moedas são inteiras: credita o piso do valor (mín. 1 para uma
    // posição que ainda vale alguma coisa não sair por zero).
    credito = Math.max(1, Math.floor(valorAtual));
    cotasVendidas = atual.cotas;
  } else {
    const moedas = Math.floor(Number(valor));
    if (!Number.isFinite(moedas) || moedas <= 0) return { ok: false, motivo: 'valor_invalido' };
    if (moedas > valorAtual) {
      return { ok: false, motivo: 'posicao_insuficiente', valorAtual: Math.floor(valorAtual) };
    }
    credito = moedas;
    cotasVendidas = Math.min(atual.cotas, arredondar4(moedas / preco));
  }

  const cotasRestantes = arredondar4(atual.cotas - cotasVendidas);
  if (cotasRestantes <= 0) {
    delete dados.posicoes[userId];
  } else {
    dados.posicoes[userId] = {
      cotas: cotasRestantes,
      custoTotal: arredondar4(atual.custoTotal * (cotasRestantes / atual.cotas)),
    };
  }
  write(ARQUIVO, dados);
  const saldoDepois = addMoedas(userId, credito);

  return {
    ok: true, credito, cotas: cotasVendidas, preco,
    posicao: posicao(userId, agora), saldo: saldoDepois,
  };
}

module.exports = { COMPRA_MINIMA, posicao, comprar, vender };
