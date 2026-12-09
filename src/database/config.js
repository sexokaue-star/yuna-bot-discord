// Configurações por servidor (ex.: canal e mensagem de boas-vindas).
// Salvas em data/config.json: { guildId: { welcomeChannelId, welcomeMessage, welcomeEnabled, welcomeFormato, welcomeApagarEm } }
//
// O disco do Render é temporário: cada deploy apaga o data/config.json e
// as configurações sumiam. Por isso a Yuna também guarda uma cópia no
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

module.exports = {
  MENSAGEM_PADRAO,
  FORMATOS,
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
};
