// AFK por servidor: /afk marca o usuário como ausente NESTE servidor
// (não é global). Fica em afk.json, com backup no GitHub
// (persistencia.js) — sobrevive a restart e deploy, e a expiração
// por tempo continua valendo depois do restart porque ela é
// preguiçosa: toda leitura confere o voltaEm e remove o vencido
// (sem mensagem, sem timer).
//
// afk.json: { guildId: { userId: {
//   motivo,   // texto curto ou null
//   desde,    // timestamp de quando entrou no AFK
//   voltaEm,  // timestamp da volta automática ou null (manual)
//   mencoes,  // quantas mensagens mencionaram ele enquanto AFK
// } } }
const { read, write } = require('../../database/db');

const ARQUIVO = 'afk.json';
const MOTIVO_MAX = 100;
const TEMPO_MIN_MS = 60 * 1000; // 1m
const TEMPO_MAX_MS = 7 * 24 * 60 * 60 * 1000; // 7d

function getDados() {
  return read(ARQUIVO);
}

function saveDados(dados) {
  for (const [guildId, porUsuario] of Object.entries(dados)) {
    if (!porUsuario || !Object.keys(porUsuario).length) delete dados[guildId];
  }
  write(ARQUIVO, dados);
  return dados;
}

// AFK atual do usuário no servidor, ou null. Expirado pelo tempo é
// removido aqui mesmo (preguiçoso) e conta como "não está AFK" —
// inclusive na primeira leitura depois de um restart.
function getAfk(guildId, userId, agora = Date.now()) {
  const dados = getDados();
  const afk = dados[guildId]?.[userId] ?? null;
  if (!afk) return null;
  if (afk.voltaEm && agora >= afk.voltaEm) {
    delete dados[guildId][userId];
    saveDados(dados);
    return null;
  }
  return afk;
}

function setAfk(guildId, userId, { motivo = null, voltaEm = null, agora = Date.now() } = {}) {
  const dados = getDados();
  if (!dados[guildId]) dados[guildId] = {};
  dados[guildId][userId] = { motivo, desde: agora, voltaEm, mencoes: 0 };
  saveDados(dados);
  return dados[guildId][userId];
}

// Remove e devolve o AFK que existia (para o aviso de volta com
// tempo e contagem de menções), ou null se não estava AFK/expirou.
function removerAfk(guildId, userId, agora = Date.now()) {
  const afk = getAfk(guildId, userId, agora);
  if (!afk) return null;
  const dados = getDados();
  delete dados[guildId][userId];
  saveDados(dados);
  return afk;
}

// +1 menção enquanto AFK. Conta mesmo quando o aviso é suprimido
// pelo anti-spam — quem chama decide o aviso, a contagem é sempre.
function registrarMencao(guildId, userId, agora = Date.now()) {
  const afk = getAfk(guildId, userId, agora);
  if (!afk) return null;
  const dados = getDados();
  dados[guildId][userId].mencoes = (dados[guildId][userId].mencoes ?? 0) + 1;
  saveDados(dados);
  return dados[guildId][userId];
}

// Motivo curto e seguro: sem @everyone/@here, sem menção a usuário
// ou cargo e sem link (o motivo é repetido pela Kurova no aviso —
// não pode virar vetor de ping nem de spam). Devolve
// { ok: true, motivo } (null quando vazio) ou { ok: false, erro }.
function validarMotivo(texto) {
  if (texto == null) return { ok: true, motivo: null };
  const motivo = String(texto).replace(/\s+/g, ' ').trim();
  if (!motivo) return { ok: true, motivo: null };
  if (motivo.length > MOTIVO_MAX) {
    return { ok: false, erro: `O motivo precisa ter no máximo ${MOTIVO_MAX} caracteres.` };
  }
  if (/@everyone|@here|<@[!&]?\d+>/i.test(motivo)) {
    return { ok: false, erro: 'O motivo não pode ter menções (@everyone, @here ou @usuário).' };
  }
  if (/https?:\/\/|www\.|discord\.gg\//i.test(motivo)) {
    return { ok: false, erro: 'O motivo não pode ter links.' };
  }
  return { ok: true, motivo };
}

// Duração simples: 30m, 2h, 1d (também aceita min/hora/dia por
// extenso e espaço entre número e unidade). Limites: 1m a 7d.
// Devolve ms ou null quando o formato/limite não vale.
function parseDuracao(texto) {
  if (texto == null) return null;
  const m = String(texto).trim().toLowerCase()
    .match(/^(\d+)\s*(m|min|minuto|minutos|h|hora|horas|d|dia|dias)$/);
  if (!m) return null;
  const valor = Number(m[1]);
  const unidade = m[2];
  const fator = unidade.startsWith('d') ? 24 * 60 * 60 * 1000
    : unidade.startsWith('h') ? 60 * 60 * 1000
      : 60 * 1000;
  const ms = valor * fator;
  if (ms < TEMPO_MIN_MS || ms > TEMPO_MAX_MS) return null;
  return ms;
}

// "2h 15min", "3 dias", "45min", "30s" — para o aviso de volta.
function formatarDuracao(ms) {
  const totalSeg = Math.max(0, Math.floor(ms / 1000));
  const dias = Math.floor(totalSeg / 86400);
  const horas = Math.floor((totalSeg % 86400) / 3600);
  const minutos = Math.floor((totalSeg % 3600) / 60);
  const segundos = totalSeg % 60;
  if (dias > 0) return horas > 0 ? `${dias} ${dias === 1 ? 'dia' : 'dias'} e ${horas}h` : `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  if (horas > 0) return minutos > 0 ? `${horas}h ${minutos}min` : `${horas}h`;
  if (minutos > 0) return `${minutos}min`;
  return `${segundos}s`;
}

module.exports = {
  ARQUIVO,
  MOTIVO_MAX,
  TEMPO_MIN_MS,
  TEMPO_MAX_MS,
  getDados,
  getAfk,
  setAfk,
  removerAfk,
  registrarMencao,
  validarMotivo,
  parseDuracao,
  formatarDuracao,
};
