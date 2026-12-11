// Dados dos comandos novos de economia (2026-12-11): /semanal,
// /mensal, /crime, /roubar, /roleta, /pescar, /caçar, /minerar,
// /caixa e /rep. Fica em eco-novos.json, com backup no GitHub
// (persistencia.js) — cooldowns, prisão e reputação sobrevivem a
// restart e deploy, igual ao resto da economia.
//
// eco-novos.json: {
//   cooldowns: { "<tipo>:<userId>": timestamp do último uso },
//   prisao:    { "<userId>": timestamp até quando está preso },
//   rep: {
//     totais:       { "<userId>": reputação recebida },
//     ultimaDoacao: { "<doadorId>": timestamp da última doação },
//   },
// }
const { read, write } = require('../../database/db');

const ARQUIVO = 'eco-novos.json';

function novoDados() {
  return { cooldowns: {}, prisao: {}, rep: { totais: {}, ultimaDoacao: {} } };
}

function getDados() {
  const d = read(ARQUIVO);
  const base = novoDados();
  return {
    cooldowns: { ...base.cooldowns, ...(d.cooldowns ?? {}) },
    prisao: { ...base.prisao, ...(d.prisao ?? {}) },
    rep: {
      totais: { ...(d.rep?.totais ?? {}) },
      ultimaDoacao: { ...(d.rep?.ultimaDoacao ?? {}) },
    },
  };
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

// Último uso de um comando com cooldown próprio (0 = nunca usou).
function getUltimoUso(tipo, userId) {
  return getDados().cooldowns[`${tipo}:${userId}`] ?? 0;
}

function setUltimoUso(tipo, userId, agora = Date.now()) {
  const dados = getDados();
  dados.cooldowns[`${tipo}:${userId}`] = agora;
  // Limpeza ocasional: cooldowns com mais de 31 dias não servem mais
  // (o maior é o do /mensal, 30 dias).
  const corte = agora - 31 * 24 * 60 * 60 * 1000;
  for (const [chave, ts] of Object.entries(dados.cooldowns)) {
    if (ts < corte) delete dados.cooldowns[chave];
  }
  saveDados(dados);
  return agora;
}

// Prisão do /crime e do /roubar: até quando o usuário está preso
// (0 = livre). Preso não usa crime nem roubar.
function presoAte(userId) {
  return getDados().prisao[userId] ?? 0;
}

function prender(userId, ate) {
  const dados = getDados();
  dados.prisao[userId] = ate;
  saveDados(dados);
  return ate;
}

// Reputação (/rep): total recebido e última doação de cada doador.
function getRep(userId) {
  return getDados().rep.totais[userId] ?? 0;
}

function ultimaDoacaoRep(doadorId) {
  return getDados().rep.ultimaDoacao[doadorId] ?? 0;
}

// Registra a doação e devolve o novo total de quem recebeu.
function registrarRep(doadorId, alvoId, agora = Date.now()) {
  const dados = getDados();
  dados.rep.totais[alvoId] = (dados.rep.totais[alvoId] ?? 0) + 1;
  dados.rep.ultimaDoacao[doadorId] = agora;
  saveDados(dados);
  return dados.rep.totais[alvoId];
}

module.exports = {
  ARQUIVO,
  getDados,
  saveDados,
  getUltimoUso,
  setUltimoUso,
  presoAte,
  prender,
  getRep,
  ultimaDoacaoRep,
  registrarRep,
};
