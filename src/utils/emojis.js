// Sistema de emojis personalizados da Kurova — emojis DA APLICAÇÃO.
// Diferente dos emojis de servidor, os emojis da aplicação pertencem à
// própria Kurova: funcionam em qualquer servidor onde ela está, sem precisar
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
  coracao: { file: 'yuna_coracao.gif', fallback: '🖤', animated: true },
  loading: { file: 'yuna_loading.gif', fallback: '⏳', animated: true },
  ola: { file: 'yuna_ola.gif', fallback: '👋', animated: true },
  moeda: { file: 'yuna_moeda.gif', fallback: '🪙', animated: true },
  dinheiro: { file: 'yuna_dinheiro.gif', fallback: '💸', animated: true },
  banco: { file: 'yuna_banco.gif', fallback: '🏦', animated: true },
  trofeu: { file: 'yuna_trofeu.gif', fallback: '🏆', animated: true },
  medalha_ouro: { file: 'yuna_medalha_ouro.gif', fallback: '🥇', animated: true },
  medalha_prata: { file: 'yuna_medalha_prata.gif', fallback: '🥈', animated: true },
  medalha_bronze: { file: 'yuna_medalha_bronze.gif', fallback: '🥉', animated: true },
  presente: { file: 'yuna_presente.gif', fallback: '🎁', animated: true },
  festa: { file: 'yuna_festa.gif', fallback: '🎉', animated: true },
  estrela: { file: 'yuna_estrela.gif', fallback: '⭐', animated: true },
  escudo: { file: 'yuna_escudo.gif', fallback: '🛡️', animated: true },
  lista: { file: 'yuna_lista.gif', fallback: '📋', animated: true },
  robo: { file: 'yuna_robo.gif', fallback: '🤖', animated: true },
  lampada: { file: 'yuna_lampada.gif', fallback: '💡', animated: true },
  megafone: { file: 'yuna_megafone.gif', fallback: '📢', animated: true },
  grafico: { file: 'yuna_grafico.gif', fallback: '📊', animated: true },
  raquete: { file: 'yuna_raquete.gif', fallback: '🏓', animated: true },
  martelo: { file: 'yuna_martelo.gif', fallback: '🔨', animated: true },
  bota: { file: 'yuna_bota.gif', fallback: '👢', animated: true },
  vassoura: { file: 'yuna_vassoura.gif', fallback: '🧹', animated: true },
  maleta: { file: 'yuna_maleta.gif', fallback: '💼', animated: true },
  controle: { file: 'yuna_controle.gif', fallback: '🎮', animated: true },
  sorriso: { file: 'yuna_sorriso.gif', fallback: '😄', animated: true },
  brilho: { file: 'yuna_brilho.gif', fallback: '✨', animated: true },
  caixa: { file: 'yuna_caixa.gif', fallback: '📦', animated: true },
  quadro: { file: 'yuna_quadro.gif', fallback: '🖼️', animated: true },
  alfinete: { file: 'yuna_alfinete.gif', fallback: '📌', animated: true },
  num1: { file: 'yuna_num1.gif', fallback: '1️⃣', animated: true },
  num2: { file: 'yuna_num2.gif', fallback: '2️⃣', animated: true },
  calendario: { file: 'yuna_calendario.gif', fallback: '📅', animated: true },
  mais: { file: 'yuna_mais.gif', fallback: '➕', animated: true },
  alvo: { file: 'yuna_alvo.gif', fallback: '🎯', animated: true },
  relogio: { file: 'yuna_relogio.gif', fallback: '⏱️', animated: true },
  alarme: { file: 'yuna_alarme.gif', fallback: '⏰', animated: true },
  // Insígnias do Discord (arte oficial) — sem emoji criado, mostra o nome
  badge_staff: { file: 'yuna_badge_staff.gif', fallback: 'Equipe do Discord', animated: true },
  badge_partner: { file: 'yuna_badge_partner.gif', fallback: 'Parceiro do Discord', animated: true },
  badge_hypesquad: { file: 'yuna_badge_hypesquad.gif', fallback: 'HypeSquad Events', animated: true },
  badge_bughunter1: { file: 'yuna_badge_bughunter1.gif', fallback: 'Caçador de Bugs', animated: true },
  badge_bughunter2: { file: 'yuna_badge_bughunter2.gif', fallback: 'Caçador de Bugs (nível 2)', animated: true },
  badge_bravery: { file: 'yuna_badge_bravery.gif', fallback: 'HypeSquad Bravery', animated: true },
  badge_brilliance: { file: 'yuna_badge_brilliance.gif', fallback: 'HypeSquad Brilliance', animated: true },
  badge_balance: { file: 'yuna_badge_balance.gif', fallback: 'HypeSquad Balance', animated: true },
  badge_early_supporter: { file: 'yuna_badge_early_supporter.gif', fallback: 'Apoiador Inicial', animated: true },
  badge_verified_developer: { file: 'yuna_badge_verified_developer.gif', fallback: 'Desenvolvedor Verificado', animated: true },
  badge_certified_moderator: { file: 'yuna_badge_certified_moderator.gif', fallback: 'Moderador Certificado', animated: true },
  badge_active_developer: { file: 'yuna_badge_active_developer.gif', fallback: 'Desenvolvedor Ativo', animated: true },
  badge_nitro: { file: 'yuna_badge_nitro.gif', fallback: 'Nitro', animated: true },
  // Rótulos do /userinfo
  mencao: { file: 'yuna_mencao.gif', fallback: '@', animated: true },
  usuario: { file: 'yuna_usuario.gif', fallback: '👤', animated: true },
  id: { file: 'yuna_id.gif', fallback: '🪪', animated: true },
  calendario_mais: { file: 'yuna_calendario_mais.gif', fallback: '📅', animated: true },
  aviso: { file: 'yuna_aviso.gif', fallback: '⚠️', animated: true },
  avatar: { file: 'yuna_avatar.gif', fallback: '👤', animated: true },
  engrenagem: { file: 'yuna_engrenagem.gif', fallback: '⚙️', animated: true },
  // Novos (varredura de emojis 09/12): Arena, transferências, trabalhos e paginação
  espada: { file: 'yuna_espada.gif', fallback: '⚔️', animated: true },
  coroa: { file: 'yuna_coroa.gif', fallback: '👑', animated: true },
  fogo: { file: 'yuna_fogo.gif', fallback: '🔥', animated: true },
  cerebro: { file: 'yuna_cerebro.gif', fallback: '🧠', animated: true },
  medalha: { file: 'yuna_medalha.gif', fallback: '🎖️', animated: true },
  cadeado: { file: 'yuna_cadeado.gif', fallback: '🔒', animated: true },
  cadeado_aberto: { file: 'yuna_cadeado_aberto.gif', fallback: '🔓', animated: true },
  seta_esq: { file: 'yuna_seta_esq.gif', fallback: '◀️', animated: true },
  seta_dir: { file: 'yuna_seta_dir.gif', fallback: '▶️', animated: true },
  atualizar: { file: 'yuna_atualizar.gif', fallback: '🔄', animated: true },
  cozinheiro: { file: 'yuna_cozinheiro.gif', fallback: '👨‍🍳', animated: true },
  mundo: { file: 'yuna_mundo.gif', fallback: '🌍', animated: true },
  matematica: { file: 'yuna_matematica.gif', fallback: '🔢', animated: true },
  historia: { file: 'yuna_historia.gif', fallback: '📜', animated: true },
  geografia: { file: 'yuna_geografia.gif', fallback: '🗺️', animated: true },
  ciencias: { file: 'yuna_ciencias.gif', fallback: '🔬', animated: true },
  tecnologia: { file: 'yuna_tecnologia.gif', fallback: '💻', animated: true },
  cultura: { file: 'yuna_cultura.gif', fallback: '🎬', animated: true },
  portugues: { file: 'yuna_portugues.gif', fallback: '📖', animated: true },
  ponto_verde: { file: 'yuna_ponto_verde.gif', fallback: '🟢', animated: true },
  ponto_amarelo: { file: 'yuna_ponto_amarelo.gif', fallback: '🟡', animated: true },
  ponto_vermelho: { file: 'yuna_ponto_vermelho.gif', fallback: '🔴', animated: true },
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
// Roda quando a Kurova liga; se falhar, só registra o erro e segue com os fallbacks.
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
    console.error('❌ Não consegui listar os emojis da Kurova:', err.message);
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
        console.log(`🔄 Emoji da Kurova atualizado: ${nome}`);
      } catch (err) {
        // O PATCH do Discord às vezes devolve 500 — apaga e cria de novo
        try {
          await client.rest.delete(Routes.applicationEmoji(appId, m[2]));
          const e = await client.rest.post(Routes.applicationEmojis(appId), {
            body: { name: nome, image: img },
          });
          mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
          hashes[key] = atual;
          console.log(`🔄 Emoji da Kurova recriado: ${nome}`);
        } catch (err2) {
          console.error(`❌ Não consegui atualizar o emoji ${nome}:`, err2.message);
        }
      }
      continue;
    }
    try {
      const e = await client.rest.post(Routes.applicationEmojis(appId), {
        body: { name: nome, image: img },
      });
      mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
      hashes[key] = atual;
      console.log(`✨ Emoji da Kurova criado: ${nome}`);
    } catch (err) {
      console.error(`❌ Não consegui criar o emoji ${nome}:`, err.message);
    }
  }
  setAppEmojiMap(mapa);
  setAppEmojiHashes(hashes);
  console.log(`😀 Emojis da Kurova prontos: ${Object.keys(mapa).length}/${Object.keys(EMOJIS).length}`);
  return mapa;
}

module.exports = { EMOJIS, emojiFilePath, getAppEmojiMap, setAppEmojiMap, emojiText, emojiOption, ensureAppEmojis };
