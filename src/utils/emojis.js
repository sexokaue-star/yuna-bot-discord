// Sistema de emojis personalizados da Yuna — emojis DA APLICAÇÃO.
// Diferente dos emojis de servidor, os emojis da aplicação pertencem à
// própria Yuna: funcionam em qualquer servidor onde ela está, sem precisar
// criar nada por servidor e sem permissão de gerenciar emojis.
// O bot cria os que faltam sozinho quando liga (ensureAppEmojis) e, se o
// arquivo do emoji mudar, atualiza a imagem dele (comparando o hash).
// O mapa fica em data/app-emojis.json e os hashes em data/app-emoji-hashes.json.
// Sem emoji personalizado, usa o emoji padrão.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Routes } = require('discord.js');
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

// Caminho dos arquivos GIF (vão junto no repositório, em assets/emojis/)
function emojiFilePath(key) {
  return path.join(__dirname, '..', '..', 'assets', 'emojis', EMOJIS[key].file);
}

function getAppEmojiMap() {
  return read('app-emojis.json');
}

function setAppEmojiMap(map) {
  write('app-emojis.json', map);
  return map;
}

function getAppEmojiHashes() {
  return read('app-emoji-hashes.json');
}

function setAppEmojiHashes(map) {
  write('app-emoji-hashes.json', map);
  return map;
}

// Texto do emoji para usar dentro de mensagens: "<a:yuna_status_on:123...>" ou o fallback
function emojiText(key) {
  const def = EMOJIS[key];
  if (!def) return '';
  return getAppEmojiMap()[key] ?? def.fallback;
}

// Emoji para opção de select menu: objeto { id, name, animated } ou string unicode
function emojiOption(key) {
  const def = EMOJIS[key];
  if (!def) return undefined;
  const custom = getAppEmojiMap()[key];
  if (!custom) return def.fallback;
  const m = custom.match(/^<a?:(\w+):(\d+)>$/);
  if (!m) return def.fallback;
  return { id: m[2], name: m[1], animated: custom.startsWith('<a:') };
}

// Garante que os emojis da aplicação existem (cria os que faltam) e que a
// imagem de cada um está igual ao arquivo (atualiza quando o arquivo muda).
// Roda quando a Yuna liga; se falhar, só registra o erro e segue com os fallbacks.
async function ensureAppEmojis(client) {
  const appId = client.application.id;
  const mapa = getAppEmojiMap();
  const hashes = getAppEmojiHashes();
  let existentes = [];
  try {
    // A lista de emojis da aplicação vem dentro de { items: [...] }
    const res = await client.rest.get(Routes.applicationEmojis(appId));
    existentes = res.items ?? [];
  } catch (err) {
    console.error('❌ Não consegui listar os emojis da Yuna:', err.message);
    return mapa;
  }
  for (const e of existentes) {
    const key = Object.keys(EMOJIS).find((k) => EMOJIS[k].file.replace('.gif', '') === e.name);
    if (key) mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
  }
  for (const [key, def] of Object.entries(EMOJIS)) {
    const nome = def.file.replace('.gif', '');
    const buf = fs.readFileSync(emojiFilePath(key));
    const atual = crypto.createHash('sha256').update(buf).digest('hex');
    const img = `data:image/gif;base64,${buf.toString('base64')}`;
    if (mapa[key]) {
      if (hashes[key] === atual) continue;
      const m = mapa[key].match(/^<a?:(\w+):(\d+)>$/);
      if (!m) continue;
      try {
        await client.rest.patch(Routes.applicationEmoji(appId, m[2]), { body: { image: img } });
        hashes[key] = atual;
        console.log(`🔄 Emoji da Yuna atualizado: ${nome}`);
      } catch (err) {
        console.error(`❌ Não consegui atualizar o emoji ${nome}:`, err.message);
      }
      continue;
    }
    try {
      const e = await client.rest.post(Routes.applicationEmojis(appId), {
        body: { name: nome, image: img },
      });
      mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
      hashes[key] = atual;
      console.log(`✨ Emoji da Yuna criado: ${nome}`);
    } catch (err) {
      console.error(`❌ Não consegui criar o emoji ${nome}:`, err.message);
    }
  }
  setAppEmojiMap(mapa);
  setAppEmojiHashes(hashes);
  console.log(`😀 Emojis da Yuna prontos: ${Object.keys(mapa).length}/${Object.keys(EMOJIS).length}`);
  return mapa;
}

module.exports = { EMOJIS, emojiFilePath, getAppEmojiMap, setAppEmojiMap, emojiText, emojiOption, ensureAppEmojis };
