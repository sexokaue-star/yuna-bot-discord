// Configurações por servidor (ex.: canal e mensagem de boas-vindas).
// Salvas em data/config.json: { guildId: { welcomeChannelId, welcomeMessage, welcomeEnabled, welcomeFormato, welcomeApagarEm } }
const { read, write } = require('./db');

const MENSAGEM_PADRAO = '👋 Bem-vindo(a), {usuario}! Você é o membro nº {membros} do **{servidor}**!';
const FORMATOS = ['container', 'embed', 'texto'];

function getConfig(guildId) {
  return read('config.json')[guildId] ?? {};
}

function setConfig(guildId, patch) {
  const all = read('config.json');
  all[guildId] = { ...getConfig(guildId), ...patch };
  write('config.json', all);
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
