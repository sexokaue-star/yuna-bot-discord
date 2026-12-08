// Sistema de emojis personalizados da Yuna.
// Cada emoji é um GIF animado com o rosto da Yuna + um selo que dá o sentido.
// Os emojis vivem no servidor (criados com /configurar emojis ou pelo script
// scripts/setup-emojis.js) e o mapa por servidor fica em data/emojis.json.
// Sem emoji personalizado, usa o emoji padrão (fallback).
const path = require('path');
const { read, write } = require('../database/db');

const EMOJIS = {
  status_on: { file: 'yuna_status_on.gif', fallback: '🟢', animated: true },
  status_off: { file: 'yuna_status_off.gif', fallback: '🔴', animated: true },
  canal: { file: 'yuna_canal.gif', fallback: '📺', animated: true },
  msg: { file: 'yuna_msg.gif', fallback: '💬', animated: true },
  formato: { file: 'yuna_formato.gif', fallback: '🎨', animated: true },
  apagar: { file: 'yuna_apagar.gif', fallback: '⏱️', animated: true },
  toggle: { file: 'yuna_toggle.gif', fallback: '🔛', animated: true },
  testar: { file: 'yuna_testar.gif', fallback: '🧪', animated: true },
  coracao: { file: 'yuna_coracao.gif', fallback: '💜', animated: true },
  loading: { file: 'yuna_loading.gif', fallback: '⏳', animated: true },
};

// Emojis já criados em servidores conhecidos: { guildId: { chave: '<a:nome:id>' } }
// Preenchido pelo script scripts/setup-emojis.js (o Render apaga data/ a cada
// deploy, então o padrão gravado aqui sobrevive).
const DEFAULTS = {};

// Caminho dos arquivos GIF (vão junto no repositório, em assets/emojis/)
function emojiFilePath(key) {
  return path.join(__dirname, '..', '..', 'assets', 'emojis', EMOJIS[key].file);
}

function getEmojiMap(guildId) {
  const all = read('emojis.json');
  return { ...(DEFAULTS[guildId] ?? {}), ...(all[guildId] ?? {}) };
}

function setEmojiMap(guildId, map) {
  const all = read('emojis.json');
  all[guildId] = { ...(all[guildId] ?? {}), ...map };
  write('emojis.json', all);
  return all[guildId];
}

// Texto do emoji para usar dentro de mensagens: "<a:yuna_status_on:123...>" ou o fallback
function emojiText(guildId, key) {
  const def = EMOJIS[key];
  if (!def) return '';
  return getEmojiMap(guildId)[key] ?? def.fallback;
}

// Emoji para opção de select menu: objeto { id, name, animated } ou string unicode
function emojiOption(guildId, key) {
  const def = EMOJIS[key];
  if (!def) return undefined;
  const custom = getEmojiMap(guildId)[key];
  if (!custom) return def.fallback;
  const m = custom.match(/^<a?:(\w+):(\d+)>$/);
  if (!m) return def.fallback;
  return { id: m[2], name: m[1], animated: custom.startsWith('<a:') };
}

module.exports = { EMOJIS, DEFAULTS, emojiFilePath, getEmojiMap, setEmojiMap, emojiText, emojiOption };
