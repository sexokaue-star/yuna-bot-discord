// Advertências (/warn) por servidor, persistentes em
// src/data/warn.json via database/db.js (mesmo padrão do pet).
// warn.json: { guildId: { userId: [ { id, motivo, moderadorId,
// timestamp } ] } } — lista em ordem cronológica (#1 é a mais
// antiga). Sem punição automática: o warn só registra e avisa.
// O registro do warn.json na persistência/GitHub é do coordenador;
// aqui só lemos e escrevemos o arquivo.
const { read, write } = require('../../database/db');

const ARQUIVO = 'warn.json';

let sequencia = 0;

function gerarId(timestamp) {
  sequencia += 1;
  return `w${timestamp.toString(36)}${sequencia.toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
}

function getDados() {
  const dados = read(ARQUIVO);
  return dados && typeof dados === 'object' && !Array.isArray(dados) ? dados : {};
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

// Cópia da lista de warns do usuário no servidor (nunca a referência
// interna: quem chama não altera o arquivo sem passar pelas funções).
function listarWarns(guildId, userId) {
  const lista = getDados()?.[guildId]?.[userId];
  return Array.isArray(lista) ? lista.map((w) => ({ ...w })) : [];
}

function contarWarns(guildId, userId) {
  return listarWarns(guildId, userId).length;
}

// Grava uma advertência e devolve { warn, total }.
function adicionarWarn(guildId, userId, { motivo, moderadorId, timestamp = Date.now() } = {}) {
  const dados = getDados();
  if (!dados[guildId] || typeof dados[guildId] !== 'object') dados[guildId] = {};
  if (!Array.isArray(dados[guildId][userId])) dados[guildId][userId] = [];
  const warn = {
    id: gerarId(timestamp),
    motivo: String(motivo ?? '').trim().slice(0, 200),
    moderadorId: String(moderadorId),
    timestamp,
  };
  dados[guildId][userId].push(warn);
  saveDados(dados);
  return { warn: { ...warn }, total: dados[guildId][userId].length };
}

// Remove só o warn do id informado. Devolve { removido, total } —
// removido é null quando o id não existe mais (clique repetido ou
// outro moderador removeu antes): nada é apagado nesse caso.
// Limpa as chaves vazias de usuário/servidor.
function removerWarn(guildId, userId, warnId) {
  const dados = getDados();
  const lista = dados?.[guildId]?.[userId];
  if (!Array.isArray(lista)) return { removido: null, total: 0 };
  const indice = lista.findIndex((w) => w.id === warnId);
  if (indice < 0) return { removido: null, total: lista.length };
  const [removido] = lista.splice(indice, 1);
  if (lista.length === 0) delete dados[guildId][userId];
  if (Object.keys(dados[guildId]).length === 0) delete dados[guildId];
  saveDados(dados);
  return { removido: { ...removido }, total: lista.length };
}

module.exports = {
  ARQUIVO,
  listarWarns,
  contarWarns,
  adicionarWarn,
  removerWarn,
};
