// Sistema de LOGS da Kurova — store (dados por servidor).
// Arquivo próprio src/data/logs.json, com backup no GitHub igual aos
// outros sistemas (persistencia.js). NADA global: cada guildId tem sua
// própria config e seu próprio histórico. Padrão: TUDO desligado até o
// servidor configurar (nenhum log é enviado sem canal + categoria ativa).
// Nunca logue conteúdo de DM: o dispatcher só aceita eventos com guild.
const { read, write } = require('../../database/db');

const ARQUIVO = 'logs.json';
const MAX_HISTORICO = 200;

// Categorias e seus eventos individuais (cada um ligável/desligável).
const CATEGORIAS = {
  membros: {
    nome: 'Membros',
    descricao: 'Entradas, saídas e mudanças de perfil',
    corPadrao: 0x111111,
    emoji: 'usuario',
    eventos: {
      entrada: 'Entrada no servidor',
      saida: 'Saída do servidor',
      apelido: 'Alteração de apelido',
      avatar: 'Alteração de avatar',
      cargo_adicionado: 'Cargo adicionado',
      cargo_removido: 'Cargo removido',
    },
  },
  mensagens: {
    nome: 'Mensagens',
    descricao: 'Edições, exclusões e anexos',
    corPadrao: 0x3498db,
    emoji: 'msg',
    eventos: {
      editada: 'Mensagem editada',
      excluida: 'Mensagem excluída',
      excluida_massa: 'Mensagens excluídas em massa',
      anexo_removido: 'Anexo removido',
    },
  },
  moderacao: {
    nome: 'Moderação',
    descricao: 'Banimentos, expulsões, advertências e canais trancados',
    corPadrao: 0xe74c3c,
    emoji: 'martelo',
    eventos: {
      banimento: 'Banimento',
      desbanimento: 'Desbanimento',
      expulsao: 'Expulsão (kick)',
      banimento_temporario: 'Banimento temporário',
      advertencia: 'Advertência (warn)',
      canal_trancado: 'Canal trancado',
      canal_destrancado: 'Canal destrancado',
      timeout_aplicado: 'Timeout aplicado',
      timeout_removido: 'Timeout removido',
      cargo_equipe: 'Cargo alterado pela equipe',
    },
  },
  servidor: {
    nome: 'Servidor',
    descricao: 'Canais, cargos e configurações',
    corPadrao: 0x2ecc71,
    emoji: 'engrenagem',
    eventos: {
      canal_criado: 'Canal criado',
      canal_excluido: 'Canal excluído',
      canal_editado: 'Canal editado',
      cargo_criado: 'Cargo criado',
      cargo_excluido: 'Cargo excluído',
      cargo_editado: 'Cargo editado',
      permissao_alterada: 'Permissões alteradas',
      config_alterada: 'Configurações do servidor',
    },
  },
  voz: {
    nome: 'Voz',
    descricao: 'Entradas, saídas e áudio em calls',
    corPadrao: 0x1abc9c,
    emoji: 'controle',
    eventos: {
      entrada: 'Entrada em canal de voz',
      saida: 'Saída de canal de voz',
      troca_canal: 'Mudança de canal de voz',
      microfone: 'Microfone ativado/desativado',
      audio: 'Áudio ativado/desativado',
      tela: 'Compartilhamento de tela',
    },
  },
  bot: {
    nome: 'Bot',
    descricao: 'Comandos, erros e configurações da Kurova',
    corPadrao: 0x95a5a6,
    emoji: 'robo',
    eventos: {
      comando_usado: 'Comando utilizado',
      comando_erro: 'Comando com erro',
      config_alterada: 'Configuração alterada',
      erro_interno: 'Erro interno',
    },
  },
};

// Cores personalizáveis por categoria (só cores escuras/legíveis).
const CORES = [
  { id: 'roxo', nome: 'Roxo', hex: 0x8b5cf6 },
  { id: 'azul', nome: 'Azul', hex: 0x3498db },
  { id: 'verde', nome: 'Verde', hex: 0x2ecc71 },
  { id: 'vermelho', nome: 'Vermelho', hex: 0xe74c3c },
  { id: 'amarelo', nome: 'Amarelo', hex: 0xf1c40f },
  { id: 'laranja', nome: 'Laranja', hex: 0xe67e22 },
  { id: 'rosa', nome: 'Rosa', hex: 0xe84393 },
  { id: 'ciano', nome: 'Ciano', hex: 0x1abc9c },
  { id: 'cinza', nome: 'Cinza', hex: 0x95a5a6 },
  { id: 'preto', nome: 'Preto', hex: 0x2b2d31 },
];

function corPorId(id) {
  return CORES.find((c) => c.id === id) ?? null;
}

function configPadraoCategoria(catId) {
  const cat = CATEGORIAS[catId];
  const eventos = {};
  for (const ev of Object.keys(cat.eventos)) eventos[ev] = false;
  return {
    ativo: false,
    canalId: null,
    eventos,
    formato: 'detalhado', // 'compacto' | 'detalhado'
    cor: cat.corPadrao,
  };
}

function configPadraoGuild() {
  const categorias = {};
  for (const catId of Object.keys(CATEGORIAS)) categorias[catId] = configPadraoCategoria(catId);
  return {
    categorias,
    ignorarCargos: [],
    ignorarCanais: [],
    historicoMax: MAX_HISTORICO,
  };
}

function lerTudo() {
  const all = read(ARQUIVO, {});
  return all && typeof all === 'object' ? all : {};
}

function salvarTudo(all) {
  write(ARQUIVO, all);
}

// Devolve a config da guild, completando campos que faltam (migração
// suave quando novas categorias/eventos forem adicionados depois).
function getConfig(guildId) {
  const all = lerTudo();
  const salvo = all[guildId]?.config ?? {};
  const padrao = configPadraoGuild();
  const config = {
    categorias: {},
    ignorarCargos: Array.isArray(salvo.ignorarCargos) ? salvo.ignorarCargos : [],
    ignorarCanais: Array.isArray(salvo.ignorarCanais) ? salvo.ignorarCanais : [],
    historicoMax: Number.isInteger(salvo.historicoMax) && salvo.historicoMax > 0
      ? Math.min(salvo.historicoMax, 500)
      : MAX_HISTORICO,
  };
  for (const catId of Object.keys(CATEGORIAS)) {
    const s = salvo.categorias?.[catId] ?? {};
    const base = padrao.categorias[catId];
    const eventos = {};
    for (const ev of Object.keys(CATEGORIAS[catId].eventos)) {
      eventos[ev] = s.eventos?.[ev] === true;
    }
    config.categorias[catId] = {
      ativo: s.ativo === true,
      canalId: typeof s.canalId === 'string' ? s.canalId : null,
      eventos,
      formato: s.formato === 'compacto' ? 'compacto' : 'detalhado',
      cor: Number.isInteger(s.cor) ? s.cor : base.cor,
    };
  }
  return config;
}

function setConfig(guildId, config) {
  const all = lerTudo();
  if (!all[guildId]) all[guildId] = { config, historico: [] };
  else all[guildId].config = config;
  salvarTudo(all);
  return config;
}

function getCategoria(guildId, catId) {
  if (!CATEGORIAS[catId]) return null;
  return getConfig(guildId).categorias[catId];
}

function atualizarCategoria(guildId, catId, patch) {
  const config = getConfig(guildId);
  if (!config.categorias[catId]) return null;
  Object.assign(config.categorias[catId], patch);
  setConfig(guildId, config);
  return config.categorias[catId];
}

function atualizarEvento(guildId, catId, evento, ativo) {
  const config = getConfig(guildId);
  if (!config.categorias[catId] || !(evento in config.categorias[catId].eventos)) return null;
  config.categorias[catId].eventos[evento] = ativo === true;
  setConfig(guildId, config);
  return config.categorias[catId];
}

function resetarGuild(guildId) {
  const all = lerTudo();
  const padrao = configPadraoGuild();
  all[guildId] = { config: padrao, historico: [] };
  salvarTudo(all);
  return padrao;
}

// ---------- Histórico (últimos registros por guild, com limite) ----------

function getHistorico(guildId) {
  const all = lerTudo();
  const hist = all[guildId]?.historico;
  return Array.isArray(hist) ? hist : [];
}

function adicionarHistorico(guildId, registro) {
  const all = lerTudo();
  if (!all[guildId]) all[guildId] = { config: configPadraoGuild(), historico: [] };
  const config = all[guildId].config ?? configPadraoGuild();
  const max = Number.isInteger(config.historicoMax) ? config.historicoMax : MAX_HISTORICO;
  const hist = Array.isArray(all[guildId].historico) ? all[guildId].historico : [];
  hist.unshift({ ...registro, em: registro.em ?? Date.now() });
  all[guildId].historico = hist.slice(0, max);
  salvarTudo(all);
  return all[guildId].historico;
}

function limparHistorico(guildId) {
  const all = lerTudo();
  if (all[guildId]) {
    all[guildId].historico = [];
    salvarTudo(all);
  }
}

// Filtros: categoria, evento, usuarioId (responsável ou afetado),
// de (timestamp ms), ate (timestamp ms). Devolve mais recentes primeiro.
function buscarHistorico(guildId, filtros = {}) {
  let lista = getHistorico(guildId);
  if (filtros.categoria) lista = lista.filter((r) => r.categoria === filtros.categoria);
  if (filtros.evento) lista = lista.filter((r) => r.evento === filtros.evento);
  if (filtros.usuarioId) {
    lista = lista.filter(
      (r) => r.responsavelId === filtros.usuarioId || r.afetadoId === filtros.usuarioId,
    );
  }
  if (filtros.de) lista = lista.filter((r) => (r.em ?? 0) >= filtros.de);
  if (filtros.ate) lista = lista.filter((r) => (r.em ?? 0) <= filtros.ate);
  return lista;
}

module.exports = {
  ARQUIVO,
  CATEGORIAS,
  CORES,
  MAX_HISTORICO,
  corPorId,
  configPadraoCategoria,
  configPadraoGuild,
  getConfig,
  setConfig,
  getCategoria,
  atualizarCategoria,
  atualizarEvento,
  resetarGuild,
  getHistorico,
  adicionarHistorico,
  limparHistorico,
  buscarHistorico,
};
