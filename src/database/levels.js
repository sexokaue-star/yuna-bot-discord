// XP e níveis: 15-25 XP por mensagem, com cooldown de 60s por usuário.
// Nível N precisa de 100 * N XP acumulados no nível (ex.: nível 1 = 100 XP).
const { read, write } = require('./db');

const XP_MIN = 15;
const XP_MAX = 25;
const COOLDOWN_MS = 60_000;

function xpParaProximoNivel(nivel) {
  return 100 * nivel;
}

function getPerfil(userId) {
  const perfis = read('levels.json');
  return perfis[userId] ?? { xp: 0, nivel: 1, totalXp: 0, mensagens: 0 };
}

function savePerfil(userId, perfil) {
  const perfis = read('levels.json');
  perfis[userId] = perfil;
  write('levels.json', perfis);
}

function addXp(userId) {
  const agora = Date.now();
  const cds = read('xp-cooldown.json');
  if (cds[userId] && agora - cds[userId] < COOLDOWN_MS) return null;
  cds[userId] = agora;
  write('xp-cooldown.json', cds);

  const perfil = getPerfil(userId);
  const ganho = Math.floor(Math.random() * (XP_MAX - XP_MIN + 1)) + XP_MIN;
  perfil.xp += ganho;
  perfil.totalXp += ganho;
  // Mensagens NÃO são contadas aqui: o XP tem cooldown de 60s, mas
  // o contador de mensagens conta TODA mensagem (ver contarMensagem).

  let subiu = false;
  while (perfil.xp >= xpParaProximoNivel(perfil.nivel)) {
    perfil.xp -= xpParaProximoNivel(perfil.nivel);
    perfil.nivel += 1;
    subiu = true;
  }
  savePerfil(userId, perfil);
  return { perfil, ganho, subiu };
}

// Conta TODA mensagem do usuário, sem cooldown: o contador do /rank
// mostra quantas mensagens a pessoa mandou de verdade, não só as que
// deram XP (o XP continua com 60s de cooldown em addXp).
function contarMensagem(userId) {
  const perfil = getPerfil(userId);
  perfil.mensagens += 1;
  savePerfil(userId, perfil);
  return perfil;
}

function ranking(limit = 10) {
  const perfis = read('levels.json');
  return Object.entries(perfis)
    .map(([userId, p]) => ({ userId, ...p }))
    .sort((a, b) => b.totalXp - a.totalXp)
    .slice(0, limit);
}

// Soma XP direto (ex.: recompensa do daily), com subida de nível.
function addXpQuantidade(userId, quantidade) {
  const perfil = getPerfil(userId);
  perfil.xp += quantidade;
  perfil.totalXp += quantidade;
  let subiu = false;
  while (perfil.xp >= xpParaProximoNivel(perfil.nivel)) {
    perfil.xp -= xpParaProximoNivel(perfil.nivel);
    perfil.nivel += 1;
    subiu = true;
  }
  savePerfil(userId, perfil);
  return { perfil, ganho: quantidade, subiu };
}

module.exports = { xpParaProximoNivel, getPerfil, addXp, addXpQuantidade, contarMensagem, ranking };
