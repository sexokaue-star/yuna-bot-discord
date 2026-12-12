// Configurações por servidor (ex.: canal e mensagem de boas-vindas,
// nome da moeda). Salvas em data/config.json:
// { guildId: { welcomeChannelId, welcomeMessage, welcomeEnabled,
//   welcomeFormato, welcomeApagarEm, nomeMoeda } }
//
// O disco do Render é temporário: cada deploy apaga o data/config.json e
// as configurações sumiam. Por isso a Kurova também guarda uma cópia no
// GitHub (data/config.json no repositório): ao ligar, se não houver
// config local, ela baixa a cópia do GitHub; a cada mudança, ela envia
// a config atualizada para o GitHub (precisa da variável GITHUB_TOKEN
// no Render, um token só com acesso de escrita nesse repositório).
// O envio/baixa usa o módulo compartilhado src/utils/github.js.
const path = require('node:path');
const { read, write } = require('./db');
const {
  baixarDoGitHub: baixarGitHub,
  enviarParaGitHub: enviarGitHub,
  enfileirarEnvio,
} = require('../utils/github');

const CONFIG_PATH = 'data/config.json';

function caminhoLocal() {
  return path.join(__dirname, '..', 'data', 'config.json');
}

// Baixa a config do GitHub quando não há nenhuma salva localmente.
async function baixarDoGitHub() {
  return baixarGitHub(caminhoLocal(), CONFIG_PATH, 'config');
}

// Envia a config atual para o GitHub (em fila, para não conflitar).
function salvarNoGitHub() {
  enfileirarEnvio(async () => {
    await enviarGitHub(caminhoLocal(), CONFIG_PATH, 'Atualiza configurações de boas-vindas', 'config');
  });
}

const MENSAGEM_PADRAO = '👋 Bem-vindo(a), {usuario}! Você é o membro nº {membros} do **{servidor}**!';
const FORMATOS = ['container', 'embed', 'texto'];

function getConfig(guildId) {
  return read('config.json')[guildId] ?? {};
}

function setConfig(guildId, patch) {
  const all = read('config.json');
  all[guildId] = { ...getConfig(guildId), ...patch };
  write('config.json', all);
  console.log(`[config] ${guildId}: salvo ${Object.keys(patch).join(', ')}`);
  salvarNoGitHub();
  return all[guildId];
}

function getWelcomeChannelId(guildId) {
  return getConfig(guildId).welcomeChannelId ?? null;
}

function setWelcomeChannelId(guildId, channelId) {
  return setConfig(guildId, { welcomeChannelId: channelId });
}

function getWelcomeMessage(guildId) {
  return getConfig(guildId).welcomeMessage ?? MENSAGEM_PADRAO;
}

function setWelcomeMessage(guildId, message) {
  return setConfig(guildId, { welcomeMessage: message });
}

function isWelcomeEnabled(guildId) {
  return getConfig(guildId).welcomeEnabled ?? true;
}

function setWelcomeEnabled(guildId, enabled) {
  return setConfig(guildId, { welcomeEnabled: enabled });
}

// Formato da mensagem: 'container' | 'embed' | 'texto'
function getWelcomeFormato(guildId) {
  const f = getConfig(guildId).welcomeFormato;
  return FORMATOS.includes(f) ? f : 'container';
}

function setWelcomeFormato(guildId, formato) {
  if (!FORMATOS.includes(formato)) return getConfig(guildId);
  return setConfig(guildId, { welcomeFormato: formato });
}

// Apagar a mensagem depois de N segundos (0 = nunca apaga)
function getWelcomeApagarEm(guildId) {
  return getConfig(guildId).welcomeApagarEm ?? 0;
}

function setWelcomeApagarEm(guildId, segundos) {
  return setConfig(guildId, { welcomeApagarEm: segundos });
}

// ---- Nome da moeda do servidor ----
// O nome é só APRESENTAÇÃO: a economia (valores, débitos, créditos)
// não muda. Guild sem o campo usa "moedas"; DM (guildId null) também.
const NOME_MOEDA_PADRAO = 'moedas';
const NOME_MOEDA_MIN = 2;
const NOME_MOEDA_MAX = 20;

// Valida um nome de moeda. Devolve { ok: true, nome } (nome aparado)
// ou { ok: false, motivo } — 'vazio' | 'tamanho' | 'mencao' | 'link'
// | 'quebra-linha'. Não tenta flexionar singular/plural: o nome
// configurado é usado como está em todos os lugares.
function validarNomeMoeda(nome) {
  const n = typeof nome === 'string' ? nome.trim() : '';
  if (!n) return { ok: false, motivo: 'vazio' };
  if (n.length < NOME_MOEDA_MIN || n.length > NOME_MOEDA_MAX) return { ok: false, motivo: 'tamanho' };
  if (/[\r\n]/.test(n)) return { ok: false, motivo: 'quebra-linha' };
  if (/@everyone|@here/i.test(n)) return { ok: false, motivo: 'mencao' };
  if (/https?:\/\/|www\.|discord\.gg|discord\.com\/invite/i.test(n)) return { ok: false, motivo: 'link' };
  return { ok: true, nome: n };
}

function nomeMoeda(guildId) {
  if (!guildId) return NOME_MOEDA_PADRAO;
  const n = getConfig(guildId).nomeMoeda;
  if (typeof n !== 'string') return NOME_MOEDA_PADRAO;
  const valido = validarNomeMoeda(n);
  return valido.ok ? valido.nome : NOME_MOEDA_PADRAO;
}

function setNomeMoeda(guildId, nome) {
  const valido = validarNomeMoeda(nome);
  if (!valido.ok) return { ok: false, motivo: valido.motivo };
  const anterior = nomeMoeda(guildId);
  setConfig(guildId, { nomeMoeda: valido.nome });
  return { ok: true, nome: valido.nome, anterior };
}

// ---- Central de Configurações (/config) ----
// Campos novos, todos por guildId, no MESMO data/config.json (que já
// tem backup no GitHub via setConfig/salvarNoGitHub). Nada aqui mexe
// em economia/XP: os toggles só ligam/desligam o GANHO de XP por
// mensagem e o envio das mensagens automáticas; valores, débitos e
// fórmulas continuam onde sempre estiveram.
//
// O que NÃO vive aqui (para não duplicar): logs ficam no store
// próprio (src/systems/logs/store.js, data logs.json); cor de fundo
// do /perfil é POR USUÁRIO (src/systems/loja/store.js) e não é
// config de servidor — a central só mostra a cor atual de quem abriu.
const MENSAGEM_DESPEDIDA_PADRAO = '👋 {nome} saiu do servidor. Agora somos **{membros}** membros. Até mais!';
const FORMATOS_DESPEDIDA = ['container', 'embed', 'texto'];
const MAX_PALAVRAS_AUTOMOD = 50;
const MAX_PALAVRA_AUTOMOD = 40;

function ehBool(v, padrao) {
  return typeof v === 'boolean' ? v : padrao;
}

function listaIds(v) {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((x) => typeof x === 'string' && x.length > 0))];
}

// Normaliza a config da central, completando o que falta (migração
// suave: guilds antigas ganham os padrões sem perder o que já têm).
function getCentral(guildId) {
  const c = getConfig(guildId);
  const desp = c.despedidas ?? {};
  const auto = c.automod ?? {};
  const cargos = c.cargosAuto ?? {};
  const cblock = c.cblock ?? {};
  const antiraid = c.antiraid ?? {};
  const ev = c.eventos ?? {};
  const autom = c.automacoes ?? {};
  const notif = c.notificacoes ?? {};
  const gerais = c.gerais ?? {};
  return {
    despedidas: {
      enabled: ehBool(desp.enabled, true),
      channelId: typeof desp.channelId === 'string' ? desp.channelId : null,
      message: typeof desp.message === 'string' && desp.message.trim() ? desp.message : MENSAGEM_DESPEDIDA_PADRAO,
      formato: FORMATOS_DESPEDIDA.includes(desp.formato) ? desp.formato : 'embed',
    },
    automod: {
      enabled: ehBool(auto.enabled, false),
      bloquearConvites: ehBool(auto.bloquearConvites, false),
      bloquearLinks: ehBool(auto.bloquearLinks, false),
      bloquearPalavras: ehBool(auto.bloquearPalavras, false),
      palavras: listaIds(auto.palavras),
      canalAvisosId: typeof auto.canalAvisosId === 'string' ? auto.canalAvisosId : null,
      cargosMod: listaIds(auto.cargosMod),
    },
    cargosAuto: {
      enabled: ehBool(cargos.enabled, false),
      roleIds: listaIds(cargos.roleIds),
    },
    cblock: {
      enabled: ehBool(cblock.enabled, false),
      channelIds: listaIds(cblock.channelIds).slice(0, 25),
      categoryIds: listaIds(cblock.categoryIds).slice(0, 25),
      roleIds: listaIds(cblock.roleIds).slice(0, 25),
      memberIds: listaIds(cblock.memberIds).slice(0, 25),
    },
    // Anti-raid (/antiraid): desligado por padrão; 0 numa regra =
    // regra desligada. Valores fora das opções do painel voltam
    // ao padrão (nunca um limite inventado por dado velho).
    antiraid: {
      enabled: ehBool(antiraid.enabled, false),
      idadeMinDias: [0, 1, 3, 7, 14, 30].includes(antiraid.idadeMinDias) ? antiraid.idadeMinDias : 0,
      maxEntradasMin: [0, 5, 10, 20, 30].includes(antiraid.maxEntradasMin) ? antiraid.maxEntradasMin : 0,
      mencoesMax: [0, 5, 10, 15].includes(antiraid.mencoesMax) ? antiraid.mencoesMax : 0,
      timeoutMin: [5, 10, 30, 60].includes(antiraid.timeoutMin) ? antiraid.timeoutMin : 10,
    },
    eventos: {
      canalId: typeof ev.canalId === 'string' ? ev.canalId : null,
      anunciarCriacao: ehBool(ev.anunciarCriacao, true),
      anunciarInicio: ehBool(ev.anunciarInicio, true),
      anunciarFim: ehBool(ev.anunciarFim, true),
    },
    automacoes: {
      levelUpEnabled: ehBool(autom.levelUpEnabled, true),
      levelUpChannelId: typeof autom.levelUpChannelId === 'string' ? autom.levelUpChannelId : null,
      mencaoEnabled: ehBool(autom.mencaoEnabled, true),
    },
    notificacoes: {
      canalId: typeof notif.canalId === 'string' ? notif.canalId : null,
      anunciosBot: ehBool(notif.anunciosBot, true),
    },
    gerais: {
      xpEnabled: ehBool(gerais.xpEnabled, true),
    },
    corPainel: Number.isInteger(c.corPainel) ? c.corPainel : null,
  };
}

// Mescla um patch da central (só as chaves de primeiro nível
// passadas) e salva. Devolve a config normalizada.
function setCentral(guildId, patch) {
  const atual = getCentral(guildId);
  const novo = { ...atual };
  for (const [chave, valor] of Object.entries(patch)) {
    if (!(chave in atual) || valor == null || typeof valor !== 'object') continue;
    novo[chave] = { ...atual[chave], ...valor };
  }
  if ('corPainel' in patch) novo.corPainel = patch.corPainel;
  const { corPainel, ...resto } = novo;
  setConfig(guildId, { ...resto, corPainel });
  return getCentral(guildId);
}

// Atalhos por seção (usados pelos painéis e pelos testes).
function getDespedidas(guildId) { return getCentral(guildId).despedidas; }
function setDespedidas(guildId, patch) { return setCentral(guildId, { despedidas: patch }).despedidas; }
function getAutomod(guildId) { return getCentral(guildId).automod; }
function setAutomod(guildId, patch) { return setCentral(guildId, { automod: patch }).automod; }
function getCargosAuto(guildId) { return getCentral(guildId).cargosAuto; }
function setCargosAuto(guildId, patch) { return setCentral(guildId, { cargosAuto: patch }).cargosAuto; }
function getCblock(guildId) { return getCentral(guildId).cblock; }
function setCblock(guildId, patch) { return setCentral(guildId, { cblock: patch }).cblock; }
function getAntiraid(guildId) { return getCentral(guildId).antiraid; }
function setAntiraid(guildId, patch) { return setCentral(guildId, { antiraid: patch }).antiraid; }
function limparCblock(guildId) {
  return setCblock(guildId, {
    enabled: false,
    channelIds: [],
    categoryIds: [],
    roleIds: [],
    memberIds: [],
  });
}
function getEventosCfg(guildId) { return getCentral(guildId).eventos; }
function setEventosCfg(guildId, patch) { return setCentral(guildId, { eventos: patch }).eventos; }
function getAutomacoes(guildId) { return getCentral(guildId).automacoes; }
function setAutomacoes(guildId, patch) { return setCentral(guildId, { automacoes: patch }).automacoes; }
function getNotificacoes(guildId) { return getCentral(guildId).notificacoes; }
function setNotificacoes(guildId, patch) { return setCentral(guildId, { notificacoes: patch }).notificacoes; }
function getGerais(guildId) { return getCentral(guildId).gerais; }
function setGerais(guildId, patch) { return setCentral(guildId, { gerais: patch }).gerais; }

// XP ligado neste servidor? Sem guildId (DM) não há interruptor:
// o XP da DM funciona sempre. Com o XP desligado, o servidor não
// concede XP novo (mensagem, daily, trabalhar, arena) e os comandos
// de XP (/rank, /leaderboard) ficam desligados — ver levels.js e os
// comandos. O estado vive em config.json (gerais.xpEnabled) e sobe
// para o GitHub via setConfig, então sobrevive a restart/deploy.
function xpLigadoNoServidor(guildId) {
  if (!guildId) return true;
  return getCentral(guildId).gerais.xpEnabled;
}

// Aviso padrão dos comandos de XP desligados: texto simples com -#,
// sem embed e sem container (pedido do Vitor).
const AVISO_XP_DESLIGADO = '-# O sistema de XP está desligado neste servidor. Um administrador pode ligar em /config → Configurações gerais.';

// Palavras do automod: texto separado por vírgula ou quebra de linha.
// Minúsculas, sem duplicata, no máximo 50 palavras de até 40 letras.
// @everyone/@here são descartados (não viram filtro de menção).
function parsePalavrasAutomod(texto) {
  if (typeof texto !== 'string') return [];
  const palavras = texto
    .split(/[,\n]/)
    .map((p) => p.trim().toLowerCase())
    .filter((p) => p.length > 0 && p.length <= MAX_PALAVRA_AUTOMOD)
    .filter((p) => !p.includes('@everyone') && !p.includes('@here'));
  return [...new Set(palavras)].slice(0, MAX_PALAVRAS_AUTOMOD);
}

// Reseta SÓ os campos da central (despedidas, automod,
// eventos, automações, notificações, gerais).
// Boas-vindas, nome da moeda, cargosAuto e cblock NÃO são tocados:
// autorole e bloqueio de comandos têm comandos próprios
// (/autorole e /cblock) e o reset da central não apaga o que é de
// outro painel.
function resetCentral(guildId) {
  const all = read('config.json');
  const cfg = all[guildId] ?? {};
  delete cfg.despedidas;
  delete cfg.automod;
  delete cfg.eventos;
  delete cfg.automacoes;
  delete cfg.notificacoes;
  delete cfg.gerais;
  delete cfg.corPainel;
  all[guildId] = cfg;
  write('config.json', all);
  salvarNoGitHub();
  return getCentral(guildId);
}

module.exports = {
  MENSAGEM_PADRAO,
  FORMATOS,
  NOME_MOEDA_PADRAO,
  NOME_MOEDA_MIN,
  NOME_MOEDA_MAX,
  validarNomeMoeda,
  nomeMoeda,
  setNomeMoeda,
  baixarDoGitHub,
  getConfig,
  setConfig,
  getWelcomeChannelId,
  setWelcomeChannelId,
  getWelcomeMessage,
  setWelcomeMessage,
  isWelcomeEnabled,
  setWelcomeEnabled,
  getWelcomeFormato,
  setWelcomeFormato,
  getWelcomeApagarEm,
  setWelcomeApagarEm,
  MENSAGEM_DESPEDIDA_PADRAO,
  FORMATOS_DESPEDIDA,
  MAX_PALAVRAS_AUTOMOD,
  getCentral,
  setCentral,
  getDespedidas,
  setDespedidas,
  getAutomod,
  setAutomod,
  getCargosAuto,
  setCargosAuto,
  getCblock,
  setCblock,
  limparCblock,
  getAntiraid,
  setAntiraid,
  getEventosCfg,
  setEventosCfg,
  getAutomacoes,
  setAutomacoes,
  getNotificacoes,
  setNotificacoes,
  getGerais,
  setGerais,
  xpLigadoNoServidor,
  AVISO_XP_DESLIGADO,
  parsePalavrasAutomod,
  resetCentral,
};
