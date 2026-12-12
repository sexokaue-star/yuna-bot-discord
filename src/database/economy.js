// Economia: moedas, daily, trabalho, aposta e transferência.
const { read, write } = require('./db');

const DAILY_VALOR = 100;
const TRABALHO_MIN = 50;
const TRABALHO_MAX = 150;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const TRABALHO_COOLDOWN_MS = 60 * 60 * 1000;

function getCarteira(userId) {
  const carteiras = read('economia.json');
  return { moedas: 0, banco: 0, ...(carteiras[userId] ?? {}) };
}

function saveCarteira(userId, carteira) {
  const carteiras = read('economia.json');
  carteiras[userId] = carteira;
  write('economia.json', carteiras);
}

// Formata valores como o Zany: 1350 vira "1.35K", 2500000 vira "2.50M"
function formatar(valor) {
  if (valor >= 1_000_000_000) return `${(valor / 1_000_000_000).toFixed(2)}B`;
  if (valor >= 1_000_000) return `${(valor / 1_000_000).toFixed(2)}M`;
  if (valor >= 1000) return `${(valor / 1000).toFixed(2)}K`;
  return String(valor);
}

function addMoedas(userId, valor) {
  const c = getCarteira(userId);
  c.moedas += valor;
  saveCarteira(userId, c);
  return c.moedas;
}

// Banco: moedas guardadas (não entram nas apostas nem nas transferências)
function addBanco(userId, valor) {
  const c = getCarteira(userId);
  c.banco += valor;
  saveCarteira(userId, c);
  return c.banco;
}

// Sequência do daily: { ultimo, sequencia }. Fica em daily.json.
function getDailyInfo(userId) {
  const all = read('daily.json');
  return all[userId] ?? { ultimo: 0, sequencia: 0 };
}

function setDailyInfo(userId, info) {
  const all = read('daily.json');
  all[userId] = info;
  write('daily.json', all);
}

function getCooldown(tipo, userId) {
  const cds = read('eco-cooldown.json');
  return cds[`${tipo}:${userId}`] ?? 0;
}

function setCooldown(tipo, userId) {
  const cds = read('eco-cooldown.json');
  cds[`${tipo}:${userId}`] = Date.now();
  write('eco-cooldown.json', cds);
}

function tempoRestante(ms) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h}h ${m}min` : `${m}min`;
}

function rankingMoedas(limit = 10) {
  const carteiras = read('economia.json');
  return Object.entries(carteiras)
    .map(([userId, c]) => ({ userId, moedas: c.moedas }))
    .sort((a, b) => b.moedas - a.moedas)
    .slice(0, limit);
}

// Todas as carteiras (para o ranking de riqueza por servidor).
function todasCarteiras() {
  return read('economia.json');
}

module.exports = {
  DAILY_VALOR,
  TRABALHO_MIN,
  TRABALHO_MAX,
  DAILY_COOLDOWN_MS,
  TRABALHO_COOLDOWN_MS,
  getCarteira,
  saveCarteira,
  addMoedas,
  addBanco,
  formatar,
  getDailyInfo,
  setDailyInfo,
  getCooldown,
  setCooldown,
  tempoRestante,
  rankingMoedas,
  todasCarteiras,
};
