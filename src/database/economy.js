// Economia: moedas, daily, trabalho, aposta e transferência.
const { read, write } = require('./db');

const DAILY_VALOR = 100;
const TRABALHO_MIN = 50;
const TRABALHO_MAX = 150;
const DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const TRABALHO_COOLDOWN_MS = 60 * 60 * 1000;

function getCarteira(userId) {
  const carteiras = read('economia.json');
  return carteiras[userId] ?? { moedas: 0 };
}

function saveCarteira(userId, carteira) {
  const carteiras = read('economia.json');
  carteiras[userId] = carteira;
  write('economia.json', carteiras);
}

function addMoedas(userId, valor) {
  const c = getCarteira(userId);
  c.moedas += valor;
  saveCarteira(userId, c);
  return c.moedas;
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

module.exports = {
  DAILY_VALOR,
  TRABALHO_MIN,
  TRABALHO_MAX,
  DAILY_COOLDOWN_MS,
  TRABALHO_COOLDOWN_MS,
  getCarteira,
  addMoedas,
  getCooldown,
  setCooldown,
  tempoRestante,
  rankingMoedas,
};
