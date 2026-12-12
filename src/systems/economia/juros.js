// Juros do banco: 1% ao dia sobre o saldo guardado, teto de 500
// moedas/dia, creditado no banco na primeira interação do dia do
// usuário (sem cron). O estado mora na própria carteira
// (economia.json): jurosDia, jurosBase, jurosUltimo, jurosTotal.
//
// Anti-abuso: a base é o saldo do banco registrado no início do dia
// anterior (primeira interação daquele dia). Depósito feito hoje não
// rende hoje — ele só entra na base registrada hoje e rende a partir
// do próximo crédito. Saque reduz a base efetiva:
// baseEfetiva = min(base, banco atual). Primeiro contato só registra
// a base de hoje, sem rendimento. Vários dias sem interagir rendem
// só 1 dia na volta. O dia é o de America/Recife.
const { getCarteira, saveCarteira } = require('../../database/economy');

const TAXA_JUROS_DIA = 0.01;
const TETO_JUROS_DIA = 500;

// Dia (YYYY-MM-DD) em America/Recife para um instante dado.
function diaRecife(agora = Date.now()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(agora));
  const y = partes.find((p) => p.type === 'year').value;
  const m = partes.find((p) => p.type === 'month').value;
  const d = partes.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

// Aplica o rendimento do dia (se houver) e registra a base de hoje.
// Retorna { rendimento, banco, base, dia }: rendimento creditado
// agora (0 no primeiro contato e em interações repetidas no mesmo
// dia), banco já com o crédito, base registrada para hoje e o dia.
function aplicarJuros(userId, agora = Date.now()) {
  const dia = diaRecife(agora);
  const c = getCarteira(userId);
  c.banco = Number(c.banco) || 0;

  // Já passou por aqui hoje: nada a creditar de novo.
  if (c.jurosDia === dia) {
    return { rendimento: 0, banco: c.banco, base: Number(c.jurosBase) || 0, dia };
  }

  // Primeiro contato: só registra a base de hoje, sem rendimento.
  if (!c.jurosDia) {
    c.jurosDia = dia;
    c.jurosBase = Math.max(0, c.banco);
    c.jurosUltimo = 0;
    c.jurosTotal = Number(c.jurosTotal) || 0;
    saveCarteira(userId, c);
    return { rendimento: 0, banco: c.banco, base: c.jurosBase, dia };
  }

  // Novo dia (um ou vários depois): 1 dia de rendimento sobre a base
  // registrada, limitada pelo banco atual (saque reduz a base).
  const baseAnterior = Math.max(0, Number(c.jurosBase) || 0);
  const baseEfetiva = Math.min(baseAnterior, Math.max(0, c.banco));
  const rendimento = Math.min(TETO_JUROS_DIA, Math.floor(baseEfetiva * TAXA_JUROS_DIA));
  c.banco += rendimento;
  c.jurosDia = dia;
  c.jurosBase = Math.max(0, c.banco);
  c.jurosUltimo = rendimento;
  c.jurosTotal = (Number(c.jurosTotal) || 0) + rendimento;
  saveCarteira(userId, c);
  return { rendimento, banco: c.banco, base: c.jurosBase, dia };
}

module.exports = {
  TAXA_JUROS_DIA,
  TETO_JUROS_DIA,
  diaRecife,
  aplicarJuros,
};
