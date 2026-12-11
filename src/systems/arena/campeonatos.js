// Campeonatos da Kurova Arena: mata-mata por servidor.
// - Criação: nome + máx. participantes (4, 8 ou 16).
// - Inscrição por botão; duplicada é bloqueada; lotado não aceita mais.
// - Mínimo de 4 inscritos para começar (o criador inicia, ou começa
//   sozinho quando lota). Participantes ímpares ganham "bye" (avançam
//   direto para a próxima rodada).
// - Confrontos gerados automaticamente por sorteio; cada confronto é
//   um duelo (categoria sorteada, dificuldade média) iniciado por
//   botão por um dos dois jogadores.
// - Semifinal e final são as duas últimas rodadas; o campeão ganha
//   +200 XP e a conquista de campeão.
// - O histórico de campeonatos fica em arena.json (guilda.historico).
const { addXpQuantidade } = require('../../database/levels');
const store = require('./store');
const duelos = require('./duelos');
const perguntas = require('./perguntas');
const conquistas = require('./conquistas');

const MAX_PARTICIPANTES_OPCOES = [4, 8, 16];
const MIN_PARTICIPANTES = 4;
const XP_CAMPEAO = 200;

function gerarId(prefixo) {
  return `${prefixo}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function embaralhar(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function proximaPotenciaDe2(n) {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

function nomeRodada(totalRodadas, indice) {
  const restantes = totalRodadas - indice;
  if (restantes === 1) return 'Final';
  if (restantes === 2) return 'Semifinal';
  if (restantes === 3) return 'Quartas de final';
  return 'Oitavas de final';
}

function campPorId(guildId, campId) {
  return store.getGuilda(guildId).campeonatos[campId] ?? null;
}

function salvarCamp(guildId, camp) {
  const guilda = store.getGuilda(guildId);
  guilda.campeonatos[camp.id] = camp;
  store.saveGuilda(guildId, guilda);
  return camp;
}

function criarCampeonato(guildId, { nome, maxParticipantes, criadorId, canalId, agora = Date.now() }) {
  if (!nome || nome.trim().length < 3 || nome.trim().length > 40) {
    return { ok: false, erro: 'nome-invalido' };
  }
  if (!MAX_PARTICIPANTES_OPCOES.includes(maxParticipantes)) {
    return { ok: false, erro: 'max-invalido' };
  }
  const camp = {
    id: gerarId('c'),
    nome: nome.trim(),
    maxParticipantes,
    criadorId,
    canalId,
    mensagemId: null,
    estado: 'inscricao',
    participantes: [],
    rodadas: [],
    rodadaAtual: 0,
    campeao: null,
    criadoEm: agora,
    finalizadoEm: null,
  };
  salvarCamp(guildId, camp);
  return { ok: true, camp };
}

function inscrever(guildId, campId, userId) {
  const camp = campPorId(guildId, campId);
  if (!camp) return { ok: false, erro: 'nao-encontrado' };
  if (camp.estado !== 'inscricao') return { ok: false, erro: 'inscricao-encerrada' };
  if (camp.participantes.includes(userId)) return { ok: false, erro: 'ja-inscrito' };
  if (camp.participantes.length >= camp.maxParticipantes) return { ok: false, erro: 'lotado' };
  camp.participantes.push(userId);
  salvarCamp(guildId, camp);
  return { ok: true, camp, lotou: camp.participantes.length >= camp.maxParticipantes };
}

// Monta uma rodada com os jogadores que avançaram: sorteia os pares.
// Devolve a rodada { nome, confrontos, isentos }.
function montarRodada(jogadores, totalRodadas, indice) {
  const sorteados = embaralhar(jogadores);
  const confrontos = [];
  for (let i = 0; i + 1 < sorteados.length; i += 2) {
    confrontos.push({
      id: gerarId('m'),
      a: sorteados[i],
      b: sorteados[i + 1],
      vencedor: null,
      dueloId: null,
      estado: 'aguardando',
    });
  }
  return {
    nome: nomeRodada(totalRodadas, indice),
    confrontos,
    isentos: sorteados.length % 2 === 1 ? [sorteados[sorteados.length - 1]] : [],
  };
}

function iniciarCampeonato(guildId, campId, userId) {
  const camp = campPorId(guildId, campId);
  if (!camp) return { ok: false, erro: 'nao-encontrado' };
  if (camp.estado !== 'inscricao') return { ok: false, erro: 'ja-iniciado' };
  if (camp.criadorId !== userId) return { ok: false, erro: 'nao-criador' };
  if (camp.participantes.length < MIN_PARTICIPANTES) {
    return { ok: false, erro: 'minimo-4', inscritos: camp.participantes.length };
  }
  const tamanho = proximaPotenciaDe2(camp.participantes.length);
  const totalRodadas = Math.log2(tamanho);
  const byes = tamanho - camp.participantes.length;
  const sorteados = embaralhar(camp.participantes);
  const isentos = sorteados.slice(0, byes);
  const emJogo = sorteados.slice(byes);
  const rodada = montarRodada(emJogo, totalRodadas, 0);
  rodada.isentos = isentos;
  camp.rodadas = [rodada];
  camp.totalRodadas = totalRodadas;
  camp.rodadaAtual = 0;
  camp.estado = 'em_andamento';
  salvarCamp(guildId, camp);
  return { ok: true, camp };
}

// Um dos dois jogadores do confronto inicia a partida: cria o duelo
// (categoria sorteada, dificuldade média) já em andamento.
function iniciarPartida(guildId, campId, confrontoId, userId) {
  const camp = campPorId(guildId, campId);
  if (!camp) return { ok: false, erro: 'nao-encontrado' };
  if (camp.estado !== 'em_andamento') return { ok: false, erro: 'campeonato-encerrado' };
  const rodada = camp.rodadas[camp.rodadaAtual];
  const confronto = rodada?.confrontos.find((c) => c.id === confrontoId);
  if (!confronto) return { ok: false, erro: 'confronto-invalido' };
  if (confronto.a !== userId && confronto.b !== userId) return { ok: false, erro: 'nao-jogador' };
  if (confronto.estado !== 'aguardando') return { ok: false, erro: 'partida-ja-iniciada', dueloId: confronto.dueloId };
  const categoria = perguntas.CATEGORIAS[Math.floor(Math.random() * perguntas.CATEGORIAS.length)].id;
  const { duelo } = duelos.criarDueloDireto({
    guildId,
    canalId: camp.canalId,
    jogadorA: confronto.a,
    jogadorB: confronto.b,
    categoria,
    dificuldade: 'medio',
    campeonatoId: camp.id,
    confrontoId: confronto.id,
  });
  confronto.estado = 'em_andamento';
  confronto.dueloId = duelo.id;
  salvarCamp(guildId, camp);
  return { ok: true, camp, confronto, duelo };
}

// Registra o vencedor de um confronto e, se a rodada acabou, monta a
// próxima (ou coroa o campeão). Devolve { ok, avancou, campeao? }.
function registrarResultadoPartida(guildId, campId, confrontoId, vencedorId) {
  const camp = campPorId(guildId, campId);
  if (!camp) return { ok: false, erro: 'nao-encontrado' };
  const rodada = camp.rodadas[camp.rodadaAtual];
  const confronto = rodada?.confrontos.find((c) => c.id === confrontoId);
  if (!confronto) return { ok: false, erro: 'confronto-invalido' };
  if (confronto.estado === 'finalizado') return { ok: false, erro: 'ja-registrado' };
  let vencedor = vencedorId;
  if (vencedor === 'empate') {
    // Desempate por sorteio (o duelo de mata-mata precisa de um vencedor).
    vencedor = Math.random() < 0.5 ? confronto.a : confronto.b;
  }
  confronto.vencedor = vencedor;
  confronto.estado = 'finalizado';
  const rodadaCompleta = rodada.confrontos.every((c) => c.estado === 'finalizado');
  if (!rodadaCompleta) {
    salvarCamp(guildId, camp);
    return { ok: true, camp, avancou: false };
  }
  const avancaram = [
    ...rodada.confrontos.map((c) => c.vencedor),
    ...(rodada.isentos ?? []),
  ];
  if (avancaram.length === 1) {
    camp.campeao = avancaram[0];
    camp.estado = 'finalizado';
    camp.finalizadoEm = Date.now();
    salvarCamp(guildId, camp);
    const perfil = store.getUsuario(guildId, camp.campeao);
    perfil.campeonatosVencidos += 1;
    store.saveUsuario(guildId, camp.campeao, perfil);
    addXpQuantidade(guildId, camp.campeao, XP_CAMPEAO);
    const conquistasNovas = conquistas.verificarConquistas(guildId, camp.campeao);
    store.registrarHistorico(guildId, {
      tipo: 'campeonato',
      campId: camp.id,
      nome: camp.nome,
      campeao: camp.campeao,
      participantes: camp.participantes.length,
    });
    return { ok: true, camp, avancou: true, campeao: camp.campeao, conquistasNovas };
  }
  const proxima = montarRodada(avancaram, camp.totalRodadas, camp.rodadaAtual + 1);
  camp.rodadas.push(proxima);
  camp.rodadaAtual += 1;
  salvarCamp(guildId, camp);
  return { ok: true, camp, avancou: true };
}

function listarCampeonatos(guildId) {
  const guilda = store.getGuilda(guildId);
  const todos = Object.values(guilda.campeonatos).sort((a, b) => b.criadoEm - a.criadoEm);
  return {
    abertos: todos.filter((c) => c.estado === 'inscricao'),
    emAndamento: todos.filter((c) => c.estado === 'em_andamento'),
    recentes: todos.filter((c) => c.estado === 'finalizado').slice(0, 5),
  };
}

module.exports = {
  MAX_PARTICIPANTES_OPCOES,
  MIN_PARTICIPANTES,
  XP_CAMPEAO,
  gerarId,
  embaralhar,
  proximaPotenciaDe2,
  nomeRodada,
  campPorId,
  salvarCamp,
  criarCampeonato,
  inscrever,
  montarRodada,
  iniciarCampeonato,
  iniciarPartida,
  registrarResultadoPartida,
  listarCampeonatos,
};
