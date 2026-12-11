// Profissões do sistema de trabalho (RPG): nome, descrição, nível
// mínimo, recompensa e cenários. O nível é o nível POR SERVIDOR do
// sistema de XP existente (src/database/levels.js) — nada de XP novo
// aqui, só a consulta. Um usuário novo está no nível 1, então a
// primeira profissão (nível 0) está sempre liberada.
// `emoji` é o nome do emoji PERSONALIZADO da Kurova para a profissão
// (ver src/utils/emojis.js); quando não há um óbvio (ex.: cozinheiro),
// fica null e a exibição usa o `icone` unicode da profissão.
const { emojiText } = require('../../../utils/emojis');

const PROFISSOES = [
  {
    id: 'organizador',
    nome: 'Organizador de Estoque',
    icone: '📦',
    emoji: 'caixa',
    descricao: 'Organiza caixas, conta o estoque e deixa tudo no lugar.',
    nivelMin: 0,
    recompensaMin: 50,
    recompensaMax: 150,
    cooldownSegundos: 3600,
    cenarios: [
      'organizou o estoque e contou todas as caixas',
      'arrumou as prateleiras do depósito',
      'separou os pedidos para a entrega',
      'etiquetou os produtos novos que chegaram',
    ],
  },
  {
    id: 'atendente',
    nome: 'Atendente',
    icone: '🛎️',
    emoji: 'sorriso',
    descricao: 'Atende os clientes, anota pedidos e resolve dúvidas.',
    nivelMin: 5,
    recompensaMin: 80,
    recompensaMax: 200,
    cooldownSegundos: 3600,
    cenarios: [
      'atendeu os clientes com paciência e um sorriso',
      'anotou os pedidos do dia no balcão',
      'resolveu as dúvidas dos clientes',
      'serviu as mesas do salão',
    ],
  },
  {
    id: 'cozinheiro',
    nome: 'Cozinheiro',
    icone: '👨‍🍳',
    emoji: 'cozinheiro',
    descricao: 'Prepara os pratos do dia na cozinha do servidor.',
    nivelMin: 10,
    recompensaMin: 120,
    recompensaMax: 280,
    cooldownSegundos: 3600,
    cenarios: [
      'preparou o prato do dia na cozinha',
      'cortou os ingredientes e acendeu o fogão',
      'montou os lanches do almoço',
      'experimentou uma receita nova e deu certo',
    ],
  },
  {
    id: 'mecanico',
    nome: 'Mecânico',
    icone: '🔧',
    emoji: 'martelo',
    descricao: 'Conserta veículos e deixa tudo funcionando.',
    nivelMin: 15,
    recompensaMin: 180,
    recompensaMax: 380,
    cooldownSegundos: 3600,
    cenarios: [
      'trocou o óleo e revisou o motor',
      'consertou o freio do carro do cliente',
      'alinhou as rodas e calibrou os pneus',
      'diagnosticou o barulho estranho no motor',
    ],
  },
  {
    id: 'programador',
    nome: 'Programador',
    icone: '💻',
    emoji: 'tecnologia',
    descricao: 'Escreve código, corrige bugs e lança novidades.',
    nivelMin: 20,
    recompensaMin: 250,
    recompensaMax: 500,
    cooldownSegundos: 3600,
    cenarios: [
      'corrigiu um bug que ninguém achava',
      'escreveu uma função nova para o sistema',
      'fez o deploy da atualização',
      'otimizou o código e tudo ficou mais rápido',
    ],
  },
  {
    id: 'gerente',
    nome: 'Gerente',
    icone: '📊',
    emoji: 'grafico',
    descricao: 'Comanda a equipe, organiza as metas e fecha o mês.',
    nivelMin: 30,
    recompensaMin: 350,
    recompensaMax: 700,
    cooldownSegundos: 3600,
    cenarios: [
      'organizou a escala da equipe da semana',
      'fechou as metas do mês com o time',
      'resolveu um problema com um fornecedor',
      'apresentou os resultados na reunião',
    ],
  },
  {
    id: 'empresario',
    nome: 'Empresário',
    icone: '👔',
    emoji: 'maleta',
    descricao: 'Administra a empresa, fecha negócios e expande o império.',
    nivelMin: 50,
    recompensaMin: 500,
    recompensaMax: 1000,
    cooldownSegundos: 3600,
    cenarios: [
      'fechou um contrato importante',
      'abriu uma filial nova da empresa',
      'negociou com investidores',
      'aprovou a expansão do negócio',
    ],
  },
];

function getProfissao(id) {
  return PROFISSOES.find((p) => p.id === id) ?? null;
}

// Ícone de exibição da profissão: o emoji personalizado da Kurova
// quando a profissão tem um (`emoji`), senão o unicode (`icone`).
// Sem o emoji registrado, emojiText devolve o fallback unicode.
function iconeProfissao(p) {
  return p?.emoji ? emojiText(p.emoji) : p?.icone ?? '';
}

function listarProfissoes() {
  return PROFISSOES;
}

// Config efetiva da profissão: os padrões abaixo (sem override —
// não há comando de configuração de profissões).
function configEfetiva(guildId, profissaoId) {
  return getProfissao(profissaoId);
}

// Lista com o estado de cada profissão para um nível: desbloqueada ou
// bloqueada (com quantos níveis faltam).
function profissoesParaNivel(guildId, nivel) {
  return PROFISSOES.map((p) => {
    const cfg = configEfetiva(guildId, p.id);
    const desbloqueada = nivel >= cfg.nivelMin;
    return { ...cfg, desbloqueada, faltam: desbloqueada ? 0 : cfg.nivelMin - nivel };
  });
}

module.exports = { PROFISSOES, getProfissao, iconeProfissao, listarProfissoes, configEfetiva, profissoesParaNivel };
