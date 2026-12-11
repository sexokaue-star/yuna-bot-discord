// Duelos da Kurova Arena: desafio → convite → partida (melhor de 5
// perguntas, 20s por pergunta) → resultado. Tudo por habilidade e
// conhecimento — sem moedas, sem apostas.
// Regras:
// - Um duelo por vez entre os mesmos dois jogadores (convite ou em
//   andamento). Não dá para desafiar a si mesmo.
// - Cada jogador responde cada pergunta uma única vez: a segunda
//   tentativa é ignorada (resposta duplicada impossível).
// - A pergunta só avança quando os dois responderam ou quando o
//   tempo (20s) acaba — quem não respondeu erra aquela pergunta.
// - Empate no fim das 5 perguntas = pergunta extra de desempate
//   (repete até desempatar; no máximo 11 perguntas no total).
// - Recompensas em XP (por servidor, via addXpQuantidade): vencedor
//   +50, perdedor +10, empate +25 para cada.
// - Finalizar é idempotente: um duelo já finalizado não paga XP nem
//   muda estatísticas de novo.
// - Duelo parado por 10 min sem resposta = abandonado: quem sumiu
//   leva a derrota e o outro leva a vitória.
// As funções aqui são puras sobre o banco (arena.json); quem mexe em
// mensagem/botão é o listener (src/events/arenaInteractions.js).
const { addXpQuantidade } = require('../../database/levels');
const store = require('./store');
const perguntas = require('./perguntas');
const conquistas = require('./conquistas');

const PERGUNTAS_POR_DUELO = 5;
const MAX_PERGUNTAS = 11; // 5 + até 6 de desempate
const TEMPO_PERGUNTA_MS = 20_000;
const CONVITE_EXPIRA_MS = 10 * 60_000;
const INATIVIDADE_MAX_MS = 10 * 60_000;
const XP_VENCEDOR = 50;
const XP_PERDEDOR = 10;
const XP_EMPATE = 25;
const PONTOS_VITORIA = 3;
const PONTOS_EMPATE = 1;

function gerarId(prefixo) {
  return `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function jogadoresDoDuelo(duelo) {
  return [duelo.desafiante, duelo.desafiado];
}

function dueloPorId(guildId, dueloId) {
  return store.getGuilda(guildId).duelos[dueloId] ?? null;
}

function salvarDuelo(guildId, duelo) {
  const guilda = store.getGuilda(guildId);
  guilda.duelos[duelo.id] = duelo;
  store.saveGuilda(guildId, guilda);
  return duelo;
}

// Duelo ativo (convite ou em andamento) entre dois jogadores.
function dueloAtivoEntre(guildId, a, b) {
  const guilda = store.getGuilda(guildId);
  return Object.values(guilda.duelos).find(
    (d) =>
      (d.estado === 'convite' || d.estado === 'em_andamento')
      && ((d.desafiante === a && d.desafiado === b) || (d.desafiante === b && d.desafiado === a)),
  ) ?? null;
}

function criarDesafio({ guildId, canalId, desafiante, desafiado, categoria = 'geral', dificuldade = 'medio', agora = Date.now() }) {
  if (desafiante === desafiado) return { ok: false, erro: 'proprio-desafio' };
  if (!perguntas.getCategoria(categoria)) return { ok: false, erro: 'categoria-invalida' };
  if (!perguntas.getDificuldade(dificuldade)) return { ok: false, erro: 'dificuldade-invalida' };
  const existente = dueloAtivoEntre(guildId, desafiante, desafiado);
  if (existente) return { ok: false, erro: 'duelo-existente', dueloId: existente.id };
  const duelo = {
    id: gerarId('d'),
    canalId,
    mensagemId: null,
    desafiante,
    desafiado,
    categoria,
    dificuldade,
    estado: 'convite',
    perguntas: [],
    perguntaAtual: 0,
    placar: { [desafiante]: 0, [desafiado]: 0 },
    respostas: {},
    vencedor: null,
    motivoFim: null,
    campeonatoId: null,
    confrontoId: null,
    criadoEm: agora,
    expiraEm: agora + CONVITE_EXPIRA_MS,
    ultimaAtividade: agora,
  };
  salvarDuelo(guildId, duelo);
  return { ok: true, duelo };
}

// Duelo de campeonato: já nasce em andamento (sem convite), com
// categoria sorteada pelo campeonato.
function criarDueloDireto({ guildId, canalId, jogadorA, jogadorB, categoria, dificuldade, campeonatoId, confrontoId, agora = Date.now() }) {
  const duelo = {
    id: gerarId('d'),
    canalId,
    mensagemId: null,
    desafiante: jogadorA,
    desafiado: jogadorB,
    categoria,
    dificuldade,
    estado: 'em_andamento',
    perguntas: perguntas.sortearPerguntas(categoria, dificuldade, PERGUNTAS_POR_DUELO),
    perguntaAtual: 0,
    placar: { [jogadorA]: 0, [jogadorB]: 0 },
    respostas: {},
    vencedor: null,
    motivoFim: null,
    campeonatoId,
    confrontoId,
    criadoEm: agora,
    expiraEm: null,
    ultimaAtividade: agora,
  };
  salvarDuelo(guildId, duelo);
  return { ok: true, duelo };
}

function aceitarDesafio(guildId, dueloId, userId, agora = Date.now()) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo) return { ok: false, erro: 'nao-encontrado' };
  if (duelo.estado !== 'convite') return { ok: false, erro: 'duelo-encerrado' };
  if (userId !== duelo.desafiado) return { ok: false, erro: 'nao-desafiado' };
  if (agora > duelo.expiraEm) {
    duelo.estado = 'expirado';
    duelo.motivoFim = 'expirado';
    salvarDuelo(guildId, duelo);
    return { ok: false, erro: 'expirado' };
  }
  duelo.perguntas = perguntas.sortearPerguntas(duelo.categoria, duelo.dificuldade, PERGUNTAS_POR_DUELO);
  duelo.estado = 'em_andamento';
  duelo.ultimaAtividade = agora;
  duelo.expiraEm = null;
  salvarDuelo(guildId, duelo);
  return { ok: true, duelo };
}

function recusarDesafio(guildId, dueloId, userId, agora = Date.now()) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo) return { ok: false, erro: 'nao-encontrado' };
  if (duelo.estado !== 'convite') return { ok: false, erro: 'duelo-encerrado' };
  if (userId !== duelo.desafiado) return { ok: false, erro: 'nao-desafiado' };
  duelo.estado = 'finalizado';
  duelo.motivoFim = 'recusado';
  salvarDuelo(guildId, duelo);
  store.registrarHistorico(guildId, {
    tipo: 'duelo-recusado',
    dueloId: duelo.id,
    desafiante: duelo.desafiante,
    desafiado: duelo.desafiado,
  });
  return { ok: true, duelo };
}

// Responde a pergunta atual. Segunda tentativa do mesmo jogador na
// mesma pergunta é ignorada (erro 'ja-respondeu').
function responder(guildId, dueloId, userId, perguntaIdx, opcaoIdx, agora = Date.now()) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo) return { ok: false, erro: 'nao-encontrado' };
  if (duelo.estado !== 'em_andamento') return { ok: false, erro: 'duelo-encerrado' };
  if (perguntaIdx !== duelo.perguntaAtual) return { ok: false, erro: 'pergunta-expirada' };
  if (!jogadoresDoDuelo(duelo).includes(userId)) return { ok: false, erro: 'nao-jogador' };
  if (!Number.isInteger(opcaoIdx) || opcaoIdx < 0 || opcaoIdx > 3) return { ok: false, erro: 'opcao-invalida' };
  const pergunta = duelo.perguntas[perguntaIdx];
  if (!pergunta) return { ok: false, erro: 'pergunta-invalida' };
  if (!duelo.respostas[perguntaIdx]) duelo.respostas[perguntaIdx] = {};
  if (duelo.respostas[perguntaIdx][userId]) return { ok: false, erro: 'ja-respondeu' };
  const correta = opcaoIdx === pergunta.c;
  duelo.respostas[perguntaIdx][userId] = { opcao: opcaoIdx, correta };
  if (correta) duelo.placar[userId] += 1;
  duelo.ultimaAtividade = agora;
  salvarDuelo(guildId, duelo);
  const ambosResponderam = jogadoresDoDuelo(duelo).every((j) => duelo.respostas[perguntaIdx][j]);
  return { ok: true, correta, ambosResponderam, placar: { ...duelo.placar }, duelo };
}

// Sorteia uma pergunta de desempate: mesma categoria e dificuldade
// primeiro; se o banco acabou, outra dificuldade da mesma categoria;
// depois, qualquer categoria. Nunca repete uma pergunta do duelo.
function sortearDesempate(duelo) {
  const usadas = new Set(duelo.perguntas.map((p) => p.chave));
  let sorteadas = perguntas.sortearPerguntas(duelo.categoria, duelo.dificuldade, 1, usadas);
  if (sorteadas.length === 0) {
    for (const d of perguntas.DIFICULDADES) {
      if (d.id === duelo.dificuldade) continue;
      sorteadas = perguntas.sortearPerguntas(duelo.categoria, d.id, 1, usadas);
      if (sorteadas.length > 0) break;
    }
  }
  if (sorteadas.length === 0) {
    for (const cat of perguntas.CATEGORIAS) {
      if (cat.id === duelo.categoria) continue;
      sorteadas = perguntas.sortearPerguntas(cat.id, 'medio', 1, usadas);
      if (sorteadas.length > 0) break;
    }
  }
  if (sorteadas.length === 0) return null;
  return { ...sorteadas[0], desempate: true };
}

// Avança para a próxima pergunta. No fim da lista, desempatar ou
// finalizar. Devolve { finalizado, desempate, resultado? }.
function avancarPergunta(guildId, dueloId) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo || duelo.estado !== 'em_andamento') return { finalizado: false };
  duelo.perguntaAtual += 1;
  if (duelo.perguntaAtual < duelo.perguntas.length) {
    salvarDuelo(guildId, duelo);
    return { finalizado: false, perguntaAtual: duelo.perguntaAtual };
  }
  const [a, b] = jogadoresDoDuelo(duelo);
  if (duelo.placar[a] === duelo.placar[b] && duelo.perguntas.length < MAX_PERGUNTAS) {
    const extra = sortearDesempate(duelo);
    if (extra) {
      duelo.perguntas.push(extra);
      salvarDuelo(guildId, duelo);
      return { finalizado: false, perguntaAtual: duelo.perguntaAtual, desempate: true };
    }
  }
  const resultado = finalizarDuelo(guildId, dueloId, 'concluido');
  return { finalizado: true, resultado };
}

// O tempo da pergunta atual acabou: quem não respondeu erra, e a
// partida avança.
function expirarPergunta(guildId, dueloId, agora = Date.now()) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo || duelo.estado !== 'em_andamento') return { ok: false };
  const idx = duelo.perguntaAtual;
  if (!duelo.respostas[idx]) duelo.respostas[idx] = {};
  for (const j of jogadoresDoDuelo(duelo)) {
    if (!duelo.respostas[idx][j]) duelo.respostas[idx][j] = { opcao: null, correta: false };
  }
  duelo.ultimaAtividade = agora;
  salvarDuelo(guildId, duelo);
  const avancou = avancarPergunta(guildId, dueloId);
  return { ok: true, ...avancou };
}

// Aplica o resultado nas estatísticas dos dois jogadores + XP +
// conquistas + histórico. Roda uma única vez por duelo (o estado
// muda para 'finalizado' antes de qualquer escrita).
function finalizarDuelo(guildId, dueloId, motivo, abandonadores = []) {
  const duelo = dueloPorId(guildId, dueloId);
  if (!duelo) return { ok: false, erro: 'nao-encontrado' };
  if (duelo.estado === 'finalizado' || duelo.estado === 'expirado' || duelo.estado === 'abandonado') {
    return { ok: false, erro: 'ja-finalizado', duelo };
  }
  const [a, b] = jogadoresDoDuelo(duelo);
  let vencedor = null;
  if (motivo === 'concluido') {
    vencedor = duelo.placar[a] > duelo.placar[b] ? a : duelo.placar[b] > duelo.placar[a] ? b : 'empate';
  } else {
    // Abandono: quem sumiu perde. Se os dois sumiram, vence quem
    // estava na frente; se empatados, fica 'empate'.
    const abandonouA = abandonadores.includes(a);
    const abandonouB = abandonadores.includes(b);
    if (abandonouA && !abandonouB) vencedor = b;
    else if (abandonouB && !abandonouA) vencedor = a;
    else vencedor = duelo.placar[a] > duelo.placar[b] ? a : duelo.placar[b] > duelo.placar[a] ? b : 'empate';
  }

  // Contagem de acertos por jogador (só respostas registradas).
  const contagem = {};
  for (const j of [a, b]) {
    let acertos = 0;
    let respondidas = 0;
    for (const idx of Object.keys(duelo.respostas)) {
      const r = duelo.respostas[idx][j];
      if (!r) continue;
      respondidas += 1;
      if (r.correta) acertos += 1;
    }
    contagem[j] = { acertos, respondidas };
  }

  const xpGanhos = {};
  const conquistasNovas = {};
  for (const j of [a, b]) {
    const perfil = store.getUsuario(guildId, j);
    perfil.partidas += 1;
    perfil.acertos += contagem[j].acertos;
    perfil.totalPerguntas += contagem[j].respondidas;
    perfil.acertosPorCategoria[duelo.categoria] = (perfil.acertosPorCategoria[duelo.categoria] ?? 0) + contagem[j].acertos;
    let xp = XP_PERDEDOR;
    if (vencedor === 'empate') {
      perfil.empates += 1;
      perfil.sequencia = 0;
      perfil.pontos += PONTOS_EMPATE;
      xp = XP_EMPATE;
    } else if (vencedor === j) {
      perfil.vitorias += 1;
      perfil.sequencia += 1;
      perfil.melhorSequencia = Math.max(perfil.melhorSequencia, perfil.sequencia);
      perfil.pontos += PONTOS_VITORIA;
      xp = XP_VENCEDOR;
    } else {
      perfil.derrotas += 1;
      perfil.sequencia = 0;
    }
    store.saveUsuario(guildId, j, perfil);
    // XP desligado no servidor: addXpQuantidade concede 0 e o
    // xpGanhos reflete o ganho real (o resultado não promete XP).
    xpGanhos[j] = addXpQuantidade(guildId, j, xp).ganho;
    conquistasNovas[j] = conquistas.verificarConquistas(guildId, j);
  }

  duelo.estado = motivo === 'abandonado' ? 'abandonado' : 'finalizado';
  duelo.motivoFim = motivo;
  duelo.vencedor = vencedor;
  salvarDuelo(guildId, duelo);
  store.registrarHistorico(guildId, {
    tipo: 'duelo',
    dueloId: duelo.id,
    desafiante: a,
    desafiado: b,
    vencedor,
    placar: { ...duelo.placar },
    categoria: duelo.categoria,
    motivo,
    campeonatoId: duelo.campeonatoId,
    confrontoId: duelo.confrontoId,
  });
  return { ok: true, duelo, vencedor, placar: { ...duelo.placar }, xpGanhos, conquistasNovas };
}

// Varredura de expiração (chamada a cada interação da Arena e após
// reinicialização): convites vencidos expiram sem estatísticas;
// duelos parados há 10 min são abandonados (quem sumiu leva a derrota).
function verificarExpirados(guildId, agora = Date.now()) {
  const guilda = store.getGuilda(guildId);
  const afetados = [];
  for (const duelo of Object.values(guilda.duelos)) {
    if (duelo.estado === 'convite' && agora > duelo.expiraEm) {
      duelo.estado = 'expirado';
      duelo.motivoFim = 'expirado';
      salvarDuelo(guildId, duelo);
      afetados.push({ dueloId: duelo.id, acao: 'expirado' });
    } else if (duelo.estado === 'em_andamento' && agora - duelo.ultimaAtividade > INATIVIDADE_MAX_MS) {
      const idx = duelo.perguntaAtual;
      const respondidos = duelo.respostas[idx] ?? {};
      const ambosResponderam = jogadoresDoDuelo(duelo).every((j) => respondidos[j]);
      if (ambosResponderam) {
        // Os dois responderam e o bot caiu antes de avançar: avança.
        const avancou = avancarPergunta(guildId, duelo.id);
        afetados.push({ dueloId: duelo.id, acao: avancou.finalizado ? 'finalizado' : 'avancado' });
      } else {
        const abandonadores = jogadoresDoDuelo(duelo).filter((j) => !respondidos[j]);
        finalizarDuelo(guildId, duelo.id, 'abandonado', abandonadores);
        afetados.push({ dueloId: duelo.id, acao: 'abandonado', abandonadores });
      }
    }
  }
  return afetados;
}

module.exports = {
  PERGUNTAS_POR_DUELO,
  MAX_PERGUNTAS,
  TEMPO_PERGUNTA_MS,
  CONVITE_EXPIRA_MS,
  INATIVIDADE_MAX_MS,
  XP_VENCEDOR,
  XP_PERDEDOR,
  XP_EMPATE,
  PONTOS_VITORIA,
  PONTOS_EMPATE,
  gerarId,
  jogadoresDoDuelo,
  dueloPorId,
  salvarDuelo,
  dueloAtivoEntre,
  criarDesafio,
  criarDueloDireto,
  aceitarDesafio,
  recusarDesafio,
  responder,
  sortearDesempate,
  avancarPergunta,
  expirarPergunta,
  finalizarDuelo,
  verificarExpirados,
};
