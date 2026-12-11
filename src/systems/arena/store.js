// Dados da Kurova Arena, POR SERVIDOR (mesma separação do XP):
// arena.json: { guildId: {
//   usuarios: { userId: {
//     vitorias, derrotas, empates, partidas, pontos,
//     acertos, totalPerguntas, sequencia, melhorSequencia,
//     campeonatosVencidos, conquistas: [id...],
//     acertosPorCategoria: { categoriaId: n }
//   } },
//   duelos: { dueloId: {
//     id, canalId, mensagemId, desafiante, desafiado,
//     categoria, dificuldade, estado, perguntas, perguntaAtual,
//     placar: { userId: n }, respostas: { idx: { userId: { opcao, correta } } },
//     vencedor, motivoFim, campeonatoId, confrontoId,
//     criadoEm, expiraEm, ultimaAtividade
//   } },
//   campeonatos: { campId: {
//     id, nome, maxParticipantes, criadorId, canalId, mensagemId,
//     estado, participantes: [userId], rodadas, rodadaAtual,
//     campeao, criadoEm, finalizadoEm
//   } },
//   historico: [ { tipo, ts, ... } ]  // últimos 100 eventos
// } }
// O arquivo entra no backup do GitHub (persistencia.js): o disco do
// Render é temporário, e nada pode se perder num deploy.
const { read, write } = require('../../database/db');

const ARQUIVO_ARENA = 'arena.json';
const MAX_HISTORICO = 100;

function perfilPadrao() {
  return {
    vitorias: 0,
    derrotas: 0,
    empates: 0,
    partidas: 0,
    pontos: 0,
    acertos: 0,
    totalPerguntas: 0,
    sequencia: 0,
    melhorSequencia: 0,
    campeonatosVencidos: 0,
    conquistas: [],
    acertosPorCategoria: {},
  };
}

function guildaPadrao() {
  return { usuarios: {}, duelos: {}, campeonatos: {}, historico: [] };
}

function lerTudo() {
  return read(ARQUIVO_ARENA);
}

function salvarTudo(dados) {
  write(ARQUIVO_ARENA, dados);
}

function getGuilda(guildId) {
  const dados = lerTudo();
  if (!dados[guildId]) {
    dados[guildId] = guildaPadrao();
    salvarTudo(dados);
  }
  return dados[guildId];
}

function saveGuilda(guildId, guilda) {
  const dados = lerTudo();
  dados[guildId] = guilda;
  salvarTudo(dados);
  return guilda;
}

function getUsuario(guildId, userId) {
  const guilda = getGuilda(guildId);
  if (!guilda.usuarios[userId]) {
    guilda.usuarios[userId] = perfilPadrao();
    saveGuilda(guildId, guilda);
  }
  return guilda.usuarios[userId];
}

function saveUsuario(guildId, userId, perfil) {
  const guilda = getGuilda(guildId);
  guilda.usuarios[userId] = perfil;
  saveGuilda(guildId, guilda);
  return perfil;
}

function registrarHistorico(guildId, evento) {
  const guilda = getGuilda(guildId);
  guilda.historico.push({ ts: Date.now(), ...evento });
  if (guilda.historico.length > MAX_HISTORICO) {
    guilda.historico = guilda.historico.slice(-MAX_HISTORICO);
  }
  saveGuilda(guildId, guilda);
}

module.exports = {
  ARQUIVO_ARENA,
  MAX_HISTORICO,
  perfilPadrao,
  guildaPadrao,
  lerTudo,
  salvarTudo,
  getGuilda,
  saveGuilda,
  getUsuario,
  saveUsuario,
  registrarHistorico,
};
