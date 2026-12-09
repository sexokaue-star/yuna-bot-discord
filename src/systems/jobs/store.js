// Dados dos trabalhos, POR SERVIDOR (mesma separação do XP):
// jobs.json: { guildId: { userId: {
//   profissao,          // profissão escolhida (padrão: 'organizador')
//   ultimoTrabalho,     // timestamp do último trabalho (cooldown de 1h, compartilhado)
//   ultimoGif,          // nome do último GIF mostrado (evita repetir)
//   historico,          // últimos trabalhos [{ ts, profissao, recompensa, interactionId }]
// } } }
// O arquivo entra no backup do GitHub (persistencia.js): o disco do
// Render é temporário, e nada pode se perder num deploy.
const { read, write } = require('../../database/db');

const ARQUIVO_JOBS = 'jobs.json';
const MAX_HISTORICO = 50;

function novoRegistro() {
  return {
    profissao: 'organizador',
    ultimoTrabalho: 0,
    ultimoGif: null,
    historico: [],
  };
}

function getRegistro(guildId, userId) {
  const all = read(ARQUIVO_JOBS);
  return all[guildId]?.[userId] ?? null;
}

function getRegistroOuNovo(guildId, userId) {
  return getRegistro(guildId, userId) ?? novoRegistro();
}

function saveRegistro(guildId, userId, registro) {
  const all = read(ARQUIVO_JOBS);
  if (!all[guildId]) all[guildId] = {};
  all[guildId][userId] = registro;
  write(ARQUIVO_JOBS, all);
  return registro;
}

module.exports = {
  ARQUIVO_JOBS,
  MAX_HISTORICO,
  novoRegistro,
  getRegistro,
  getRegistroOuNovo,
  saveRegistro,
};
