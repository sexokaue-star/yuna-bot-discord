// Conquistas (medalhas) da Kurova Arena. Ficam salvas no perfil do
// usuário em arena.json (conquistas: [id...]) e nunca são perdidas.
// verificarConquistas lê o perfil, desbloqueia o que foi alcançado e
// devolve só as NOVAS (para o bot avisar no chat).
const store = require('./store');

const CONQUISTAS = [
  {
    id: 'primeira_vitoria',
    nome: 'Primeira Vitória',
    descricao: 'Vença seu primeiro duelo na Arena.',
    icone: 'trofeu',
  },
  {
    id: 'vitorias_10',
    nome: 'Veterano da Arena',
    descricao: 'Vença 10 duelos.',
    icone: 'medalha_ouro',
  },
  {
    id: 'vitorias_50',
    nome: 'Lenda da Arena',
    descricao: 'Vença 50 duelos.',
    icone: 'coroa',
  },
  {
    id: 'campeao',
    nome: 'Campeão',
    descricao: 'Vença um campeonato.',
    icone: 'medalha',
  },
  {
    id: 'sequencia_5',
    nome: 'Em Chamas',
    descricao: 'Vença 5 duelos seguidos.',
    icone: 'fogo',
  },
  {
    id: 'especialista_geral',
    nome: 'Especialista em Conhecimentos Gerais',
    descricao: 'Acerte 20 perguntas de Conhecimentos gerais.',
    icone: 'cerebro',
  },
];

function getConquista(id) {
  return CONQUISTAS.find((c) => c.id === id) ?? null;
}

function listarConquistas() {
  return CONQUISTAS;
}

// Condições de cada conquista sobre o perfil do usuário.
function alcancou(perfil, id) {
  switch (id) {
    case 'primeira_vitoria': return perfil.vitorias >= 1;
    case 'vitorias_10': return perfil.vitorias >= 10;
    case 'vitorias_50': return perfil.vitorias >= 50;
    case 'campeao': return perfil.campeonatosVencidos >= 1;
    case 'sequencia_5': return perfil.melhorSequencia >= 5;
    case 'especialista_geral': return (perfil.acertosPorCategoria?.geral ?? 0) >= 20;
    default: return false;
  }
}

// Desbloqueia as conquistas alcançadas e ainda não registradas.
// Devolve a lista das novas (vazia quando não há novidade).
function verificarConquistas(guildId, userId) {
  const perfil = store.getUsuario(guildId, userId);
  const novas = [];
  for (const c of CONQUISTAS) {
    if (!perfil.conquistas.includes(c.id) && alcancou(perfil, c.id)) {
      perfil.conquistas.push(c.id);
      novas.push(c);
    }
  }
  if (novas.length > 0) store.saveUsuario(guildId, userId, perfil);
  return novas;
}

module.exports = { CONQUISTAS, getConquista, listarConquistas, alcancou, verificarConquistas };
