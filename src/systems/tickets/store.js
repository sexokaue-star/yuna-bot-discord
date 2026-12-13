// Tickets (por servidor): painel público configurável, categorias
// editáveis, canais privados com staff, fechar com transcrição,
// reabrir e assumir (claim). Tudo com a cara de cada servidor:
// textos, cargos, canais e limite são configuráveis no /ticket.
// Fica em tickets.json via database/db.js (backup em
// persistencia.js) — config e tickets abertos sobrevivem a restart,
// e os botões funcionam pelo estado gravado, não por memória.
//
// tickets.json: {
//   guilds: { guildId: {
//     enabled: false,
//     canalPainelId, mensagemPainelId,   // onde o painel público vive
//     categoriaDiscordId,                // categoria onde os tickets nascem
//     cargosStaff: [],                   // cargos que veem/atendem
//     limitePorUsuario: 1,               // 1–5 tickets abertos por usuário
//     tituloPainel, descricaoPainel,     // textos do painel público
//     mensagemBoasVindas,                // texto dentro do ticket
//     canalTranscricaoId,                // canal que recebe a transcrição
//     transcricaoDm: true,               // enviar transcrição na DM do dono
//     categorias: [{ id, nome, descricao, emoji, cargoStaffId }],
//     contador: 0,                       // número sequencial do ticket
//     tickets: { canalId: {
//       numero, donoId, categoriaId, categoriaNome, status:
//       'aberto'|'fechado', assumidoPor, abertoEm, fechadoEm,
//       fechadoPor, motivoFechamento, mensagemBoasVindasId,
//     } },
//   } },
// }
const { read, write } = require('../../database/db');

const ARQUIVO = 'tickets.json';
const MAX_CARGOS_STAFF = 10;
const MAX_CATEGORIAS = 10;
const LIMITE_MIN = 1;
const LIMITE_MAX = 5;

// Textos padrão do visual premium (botão por categoria + banner).
// Quem já tinha os textos antigos gravados migra sozinho na
// normalização — só troca se o texto for exatamente o padrão velho,
// nunca apaga personalização do servidor.
const TITULO_PADRAO = 'Central de Atendimento';
const DESCRICAO_PADRAO = [
  'Precisa de ajuda, quer denunciar algo ou fechar uma parceria?',
  'Clique em uma das categorias abaixo e um **canal privado** será criado só para você falar com a nossa equipe. 🖤',
  '',
  '• Descreva seu caso com detalhes (prints ajudam muito)',
  '• Não abra vários tickets para o mesmo assunto',
  '• A equipe responde por aqui assim que possível',
].join('\n');
const BOAS_VINDAS_PADRAO = 'Olá, {usuario}! 👋 Seu atendimento foi aberto e a equipe já foi avisada. Conte pra gente, com o máximo de detalhes, o que você precisa — quanto mais informação, mais rápido resolvemos. 🖤';
const TEXTOS_ANTIGOS = {
  tituloPainel: 'Atendimento',
  descricaoPainel: 'Precisa de ajuda? Escolha uma categoria abaixo e um canal privado será criado para você falar com a equipe.',
  mensagemBoasVindas: 'Olá, {usuario}! Descreva o que você precisa com o máximo de detalhes. A equipe já foi avisada e responde por aqui.',
};

// Estilos de botão que o admin pode escolher por categoria.
const ESTILOS_BOTAO = ['primary', 'secondary', 'success', 'danger'];
const ESTILO_PADRAO = 'secondary';

function categoriasPadrao() {
  return [
    { id: 'suporte', nome: 'Suporte', descricao: 'Dúvidas e ajuda geral', emoji: '🛟', estilo: 'primary', cargoStaffId: null },
    { id: 'denuncia', nome: 'Denúncia', descricao: 'Denuncie um membro ou problema', emoji: '🚨', estilo: 'danger', cargoStaffId: null },
    { id: 'parceria', nome: 'Parceria', descricao: 'Propostas de parceria', emoji: '🤝', estilo: 'success', cargoStaffId: null },
  ];
}

function texto(valor, padrao, max) {
  const t = typeof valor === 'string' ? valor.trim() : '';
  return (t || padrao).slice(0, max);
}

function idOuNull(valor) {
  return typeof valor === 'string' && valor ? valor : null;
}

function listaIds(valor, max) {
  if (!Array.isArray(valor)) return [];
  return [...new Set(valor.filter((id) => typeof id === 'string' && id))].slice(0, max);
}

function normalizarCategoria(bruta, indice) {
  const c = bruta && typeof bruta === 'object' ? bruta : {};
  const id = typeof c.id === 'string' && /^[a-z0-9_-]{1,40}$/.test(c.id) ? c.id : `cat${indice + 1}`;
  return {
    id,
    nome: texto(c.nome, 'Categoria', 80),
    descricao: texto(c.descricao, '', 100),
    emoji: typeof c.emoji === 'string' ? c.emoji.trim().slice(0, 32) : '',
    estilo: ESTILOS_BOTAO.includes(c.estilo) ? c.estilo : ESTILO_PADRAO,
    cargoStaffId: idOuNull(c.cargoStaffId),
  };
}

function normalizarTicket(bruto) {
  const t = bruto && typeof bruto === 'object' ? bruto : {};
  if (!idOuNull(t.donoId)) return null;
  return {
    numero: Number(t.numero) || 0,
    donoId: t.donoId,
    categoriaId: typeof t.categoriaId === 'string' ? t.categoriaId : '',
    categoriaNome: texto(t.categoriaNome, 'Ticket', 80),
    status: t.status === 'fechado' ? 'fechado' : 'aberto',
    assumidoPor: idOuNull(t.assumidoPor),
    abertoEm: Number(t.abertoEm) || 0,
    fechadoEm: Number(t.fechadoEm) || null,
    fechadoPor: idOuNull(t.fechadoPor),
    motivoFechamento: typeof t.motivoFechamento === 'string' ? t.motivoFechamento.slice(0, 500) : '',
    mensagemBoasVindasId: idOuNull(t.mensagemBoasVindasId),
  };
}

function normalizar(bruto) {
  const cfg = bruto && typeof bruto === 'object' ? bruto : {};
  const categoriasBrutas = Array.isArray(cfg.categorias) && cfg.categorias.length > 0
    ? cfg.categorias.slice(0, MAX_CATEGORIAS)
    : categoriasPadrao();
  const vistos = new Set();
  const categorias = categoriasBrutas.map((c, i) => {
    const cat = normalizarCategoria(c, i);
    if (vistos.has(cat.id)) cat.id = `${cat.id}-${i + 1}`;
    vistos.add(cat.id);
    return cat;
  });
  const tickets = {};
  if (cfg.tickets && typeof cfg.tickets === 'object') {
    for (const [canalId, brutoTicket] of Object.entries(cfg.tickets)) {
      const ticket = normalizarTicket(brutoTicket);
      if (ticket) tickets[canalId] = ticket;
    }
  }
  const limite = Math.round(Number(cfg.limitePorUsuario));
  return {
    enabled: cfg.enabled === true,
    canalPainelId: idOuNull(cfg.canalPainelId),
    mensagemPainelId: idOuNull(cfg.mensagemPainelId),
    categoriaDiscordId: idOuNull(cfg.categoriaDiscordId),
    cargosStaff: listaIds(cfg.cargosStaff, MAX_CARGOS_STAFF),
    limitePorUsuario: Number.isFinite(limite)
      ? Math.min(LIMITE_MAX, Math.max(LIMITE_MIN, limite))
      : 1,
    tituloPainel: texto(cfg.tituloPainel === TEXTOS_ANTIGOS.tituloPainel ? '' : cfg.tituloPainel, TITULO_PADRAO, 100),
    descricaoPainel: texto(cfg.descricaoPainel === TEXTOS_ANTIGOS.descricaoPainel ? '' : cfg.descricaoPainel, DESCRICAO_PADRAO, 1000),
    mensagemBoasVindas: texto(cfg.mensagemBoasVindas === TEXTOS_ANTIGOS.mensagemBoasVindas ? '' : cfg.mensagemBoasVindas, BOAS_VINDAS_PADRAO, 1500),
    canalTranscricaoId: idOuNull(cfg.canalTranscricaoId),
    transcricaoDm: cfg.transcricaoDm !== false,
    categorias,
    contador: Math.max(0, Math.round(Number(cfg.contador) || 0)),
    tickets,
  };
}

function getDados() {
  const d = read(ARQUIVO);
  const guilds = {};
  if (d && typeof d === 'object' && d.guilds && typeof d.guilds === 'object') {
    for (const [guildId, cfg] of Object.entries(d.guilds)) guilds[guildId] = normalizar(cfg);
  }
  return { guilds };
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

function getConfig(guildId) {
  return normalizar(getDados().guilds[guildId]);
}

// Grava só campos de configuração, preservando tickets e contador
// (a menos que o patch os traga explicitamente).
function setConfig(guildId, patch) {
  const dados = getDados();
  const anterior = normalizar(dados.guilds[guildId]);
  const atual = normalizar({
    ...anterior,
    ...patch,
    tickets: patch.tickets ?? anterior.tickets,
    contador: patch.contador ?? anterior.contador,
  });
  dados.guilds[guildId] = atual;
  saveDados(dados);
  return { anterior, atual };
}

function categoriaPorId(cfg, categoriaId) {
  return cfg.categorias.find((c) => c.id === categoriaId) ?? null;
}

// Tickets abertos do usuário no servidor: [{ canalId, ...ticket }].
function ticketsAbertosDoUsuario(cfg, userId) {
  return Object.entries(cfg.tickets)
    .filter(([, t]) => t.donoId === userId && t.status === 'aberto')
    .map(([canalId, t]) => ({ canalId, ...t }));
}

function ticketDoCanal(guildId, canalId) {
  const ticket = getConfig(guildId).tickets[canalId] ?? null;
  return ticket ? { canalId, ...ticket } : null;
}

// Staff = administrador/Gerenciar Servidor, cargo da lista geral ou
// cargo específico da categoria do ticket.
function ehStaff(cfg, { userId, roleIds = [], ehAdmin = false, categoriaId = null } = {}) {
  if (ehAdmin) return true;
  if (roleIds.some((id) => cfg.cargosStaff.includes(id))) return true;
  const categoria = categoriaId ? categoriaPorId(cfg, categoriaId) : null;
  return !!categoria?.cargoStaffId && roleIds.includes(categoria.cargoStaffId);
}

// Valida abrir sem gravar. Recusas: desativado, categoria-invalida,
// limite (com os tickets abertos para a mensagem apontar o canal).
function validarAbrir({ guildId, userId, categoriaId }) {
  const cfg = getConfig(guildId);
  if (!cfg.enabled) return { ok: false, motivo: 'desativado', cfg };
  const categoria = categoriaPorId(cfg, categoriaId);
  if (!categoria) return { ok: false, motivo: 'categoria-invalida', cfg };
  const abertos = ticketsAbertosDoUsuario(cfg, userId);
  if (abertos.length >= cfg.limitePorUsuario) {
    return { ok: false, motivo: 'limite', cfg, categoria, abertos };
  }
  return { ok: true, cfg, categoria, abertos };
}

// Registra o ticket depois do canal criado; devolve o número.
function registrarTicket({ guildId, canalId, donoId, categoria, agora = Date.now() }) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  cfg.contador += 1;
  const ticket = normalizarTicket({
    numero: cfg.contador,
    donoId,
    categoriaId: categoria.id,
    categoriaNome: categoria.nome,
    status: 'aberto',
    abertoEm: agora,
  });
  cfg.tickets[canalId] = ticket;
  dados.guilds[guildId] = cfg;
  saveDados(dados);
  return { canalId, ...ticket };
}

function atualizarTicket(guildId, canalId, patch) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  const atual = cfg.tickets[canalId];
  if (!atual) return null;
  const novo = normalizarTicket({ ...atual, ...patch });
  cfg.tickets[canalId] = novo;
  dados.guilds[guildId] = cfg;
  saveDados(dados);
  return { canalId, ...novo };
}

function removerTicket(guildId, canalId) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  const existia = canalId in cfg.tickets;
  delete cfg.tickets[canalId];
  if (existia) {
    dados.guilds[guildId] = cfg;
    saveDados(dados);
  }
  return existia;
}

// Nome do canal do ticket: ticket-<usuario>-<numero>, no formato que
// o Discord aceita (minúsculas, hífens, sem acento).
function nomeCanalTicket(username, numero) {
  const base = String(username ?? 'usuario')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'usuario';
  return `ticket-${base}-${numero}`;
}

function nomeCanalFechado(nomeAtual) {
  const nome = String(nomeAtual ?? 'ticket');
  return nome.startsWith('fechado-') ? nome : `fechado-${nome}`.slice(0, 100);
}

function nomeCanalReaberto(nomeAtual) {
  return String(nomeAtual ?? 'ticket').replace(/^fechado-/, '');
}

// ID novo e único para categoria criada pelo admin.
function novoIdCategoria(cfg, nome) {
  const base = String(nome ?? 'categoria')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'categoria';
  let id = base;
  let n = 2;
  while (cfg.categorias.some((c) => c.id === id)) {
    id = `${base}-${n}`;
    n += 1;
  }
  return id;
}

module.exports = {
  ARQUIVO,
  MAX_CARGOS_STAFF,
  MAX_CATEGORIAS,
  LIMITE_MIN,
  LIMITE_MAX,
  TITULO_PADRAO,
  DESCRICAO_PADRAO,
  BOAS_VINDAS_PADRAO,
  ESTILOS_BOTAO,
  ESTILO_PADRAO,
  categoriasPadrao,
  normalizar,
  getConfig,
  setConfig,
  categoriaPorId,
  ticketsAbertosDoUsuario,
  ticketDoCanal,
  ehStaff,
  validarAbrir,
  registrarTicket,
  atualizarTicket,
  removerTicket,
  nomeCanalTicket,
  nomeCanalFechado,
  nomeCanalReaberto,
  novoIdCategoria,
};
