// Configurações por servidor (ex.: canal de boas-vindas).
// Salvas em data/config.json: { guildId: { welcomeChannelId } }
const { read, write } = require('./db');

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

module.exports = { getConfig, setConfig, getWelcomeChannelId, setWelcomeChannelId };
