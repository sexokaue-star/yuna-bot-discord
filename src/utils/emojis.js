// Sistema de emojis personalizados da Kurova — emojis DA APLICAÇÃO.
// Diferente dos emojis de servidor, os emojis da aplicação pertencem à
// própria Kurova: funcionam em qualquer servidor onde ela está, sem precisar
// criar nada por servidor e sem permissão de gerenciar emojis.
// O bot cria os que faltam sozinho quando liga (ensureAppEmojis) e, se o
// arquivo do emoji mudar, atualiza a imagem dele (comparando o hash).
// Arte atual: ícones monocromáticos cinza-claro (Lucide, licença ISC)
// em PNG 128×128 transparente, combinando com a identidade black.
// O mapa fica em data/app-emojis.json e os hashes em data/app-emoji-hashes.json.
// Sem emoji personalizado, usa o emoji padrão.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Routes } = require('discord.js');
const { read, write } = require('../database/db');

const EMOJIS = {
  status_on: { file: 'yuna_status_on.png', fallback: '🟢', animated: false },
  status_off: { file: 'yuna_status_off.png', fallback: '🔴', animated: false },
  canal: { file: 'yuna_canal.png', fallback: '📺', animated: false },
  msg: { file: 'yuna_msg.png', fallback: '💬', animated: false },
  formato: { file: 'yuna_formato.png', fallback: '🎨', animated: false },
  apagar: { file: 'yuna_apagar.png', fallback: '⏱️', animated: false },
  toggle: { file: 'yuna_toggle.png', fallback: '🔛', animated: false },
  testar: { file: 'yuna_testar.png', fallback: '🧪', animated: false },
  coracao: { file: 'yuna_coracao.png', fallback: '🖤', animated: false },
  loading: { file: 'yuna_loading.png', fallback: '⏳', animated: false },
  ola: { file: 'yuna_ola.png', fallback: '👋', animated: false },
  moeda: { file: 'yuna_moeda.png', fallback: '🪙', animated: false },
  dinheiro: { file: 'yuna_dinheiro.png', fallback: '💸', animated: false },
  banco: { file: 'yuna_banco.png', fallback: '🏦', animated: false },
  trofeu: { file: 'yuna_trofeu.png', fallback: '🏆', animated: false },
  medalha_ouro: { file: 'yuna_medalha_ouro.png', fallback: '🥇', animated: false },
  medalha_prata: { file: 'yuna_medalha_prata.png', fallback: '🥈', animated: false },
  medalha_bronze: { file: 'yuna_medalha_bronze.png', fallback: '🥉', animated: false },
  presente: { file: 'yuna_presente.png', fallback: '🎁', animated: false },
  festa: { file: 'yuna_festa.png', fallback: '🎉', animated: false },
  estrela: { file: 'yuna_estrela.png', fallback: '⭐', animated: false },
  escudo: { file: 'yuna_escudo.png', fallback: '🛡️', animated: false },
  lista: { file: 'yuna_lista.png', fallback: '📋', animated: false },
  robo: { file: 'yuna_robo.png', fallback: '🤖', animated: false },
  lampada: { file: 'yuna_lampada.png', fallback: '💡', animated: false },
  megafone: { file: 'yuna_megafone.png', fallback: '📢', animated: false },
  grafico: { file: 'yuna_grafico.png', fallback: '📊', animated: false },
  raquete: { file: 'yuna_raquete.png', fallback: '🏓', animated: false },
  martelo: { file: 'yuna_martelo.png', fallback: '🔨', animated: false },
  bota: { file: 'yuna_bota.png', fallback: '👢', animated: false },
  vassoura: { file: 'yuna_vassoura.png', fallback: '🧹', animated: false },
  maleta: { file: 'yuna_maleta.png', fallback: '💼', animated: false },
  controle: { file: 'yuna_controle.png', fallback: '🎮', animated: false },
  sorriso: { file: 'yuna_sorriso.png', fallback: '😄', animated: false },
  brilho: { file: 'yuna_brilho.png', fallback: '✨', animated: false },
  caixa: { file: 'yuna_caixa.png', fallback: '📦', animated: false },
  quadro: { file: 'yuna_quadro.png', fallback: '🖼️', animated: false },
  alfinete: { file: 'yuna_alfinete.png', fallback: '📌', animated: false },
  calendario: { file: 'yuna_calendario.png', fallback: '📅', animated: false },
  mais: { file: 'yuna_mais.png', fallback: '➕', animated: false },
  alvo: { file: 'yuna_alvo.png', fallback: '🎯', animated: false },
  relogio: { file: 'yuna_relogio.png', fallback: '⏱️', animated: false },
  alarme: { file: 'yuna_alarme.png', fallback: '⏰', animated: false },
  // Insígnias do Discord — ícones monocromáticos próprios (não é a arte oficial)
  badge_staff: { file: 'yuna_badge_staff.png', fallback: 'Equipe do Discord', animated: false },
  badge_partner: { file: 'yuna_badge_partner.png', fallback: 'Parceiro do Discord', animated: false },
  badge_hypesquad: { file: 'yuna_badge_hypesquad.png', fallback: 'HypeSquad Events', animated: false },
  badge_bughunter1: { file: 'yuna_badge_bughunter1.png', fallback: 'Caçador de Bugs', animated: false },
  badge_bughunter2: { file: 'yuna_badge_bughunter2.png', fallback: 'Caçador de Bugs (nível 2)', animated: false },
  badge_bravery: { file: 'yuna_badge_bravery.png', fallback: 'HypeSquad Bravery', animated: false },
  badge_brilliance: { file: 'yuna_badge_brilliance.png', fallback: 'HypeSquad Brilliance', animated: false },
  badge_balance: { file: 'yuna_badge_balance.png', fallback: 'HypeSquad Balance', animated: false },
  badge_early_supporter: { file: 'yuna_badge_early_supporter.png', fallback: 'Apoiador Inicial', animated: false },
  badge_verified_developer: { file: 'yuna_badge_verified_developer.png', fallback: 'Desenvolvedor Verificado', animated: false },
  badge_certified_moderator: { file: 'yuna_badge_certified_moderator.png', fallback: 'Moderador Certificado', animated: false },
  badge_active_developer: { file: 'yuna_badge_active_developer.png', fallback: 'Desenvolvedor Ativo', animated: false },
  badge_nitro: { file: 'yuna_badge_nitro.png', fallback: 'Nitro', animated: false },
  // Rótulos do /userinfo
  mencao: { file: 'yuna_mencao.png', fallback: '@', animated: false },
  usuario: { file: 'yuna_usuario.png', fallback: '👤', animated: false },
  id: { file: 'yuna_id.png', fallback: '🪪', animated: false },
  calendario_mais: { file: 'yuna_calendario_mais.png', fallback: '📅', animated: false },
  aviso: { file: 'yuna_aviso.png', fallback: '⚠️', animated: false },
  avatar: { file: 'yuna_avatar.png', fallback: '👤', animated: false },
  engrenagem: { file: 'yuna_engrenagem.png', fallback: '⚙️', animated: false },
  // Novos (varredura de emojis 09/12): Arena, transferências, trabalhos e paginação
  espada: { file: 'yuna_espada.png', fallback: '⚔️', animated: false },
  coroa: { file: 'yuna_coroa.png', fallback: '👑', animated: false },
  fogo: { file: 'yuna_fogo.png', fallback: '🔥', animated: false },
  cerebro: { file: 'yuna_cerebro.png', fallback: '🧠', animated: false },
  medalha: { file: 'yuna_medalha.png', fallback: '🎖️', animated: false },
  cadeado: { file: 'yuna_cadeado.png', fallback: '🔒', animated: false },
  cadeado_aberto: { file: 'yuna_cadeado_aberto.png', fallback: '🔓', animated: false },
  seta_esq: { file: 'yuna_seta_esq.png', fallback: '◀️', animated: false },
  seta_dir: { file: 'yuna_seta_dir.png', fallback: '▶️', animated: false },
  atualizar: { file: 'yuna_atualizar.png', fallback: '🔄', animated: false },
  cozinheiro: { file: 'yuna_cozinheiro.png', fallback: '👨‍🍳', animated: false },
  mundo: { file: 'yuna_mundo.png', fallback: '🌍', animated: false },
  matematica: { file: 'yuna_matematica.png', fallback: '🔢', animated: false },
  historia: { file: 'yuna_historia.png', fallback: '📜', animated: false },
  geografia: { file: 'yuna_geografia.png', fallback: '🗺️', animated: false },
  ciencias: { file: 'yuna_ciencias.png', fallback: '🔬', animated: false },
  tecnologia: { file: 'yuna_tecnologia.png', fallback: '💻', animated: false },
  cultura: { file: 'yuna_cultura.png', fallback: '🎬', animated: false },
  portugues: { file: 'yuna_portugues.png', fallback: '📖', animated: false },
  ponto_verde: { file: 'yuna_ponto_verde.png', fallback: '🟢', animated: false },
  ponto_amarelo: { file: 'yuna_ponto_amarelo.png', fallback: '🟡', animated: false },
  ponto_vermelho: { file: 'yuna_ponto_vermelho.png', fallback: '🔴', animated: false },
  // Coleta (11/12): /pescar, /caçar e /minerar
  peixe: { file: 'yuna_peixe.png', fallback: '🐟', animated: false },
  pata: { file: 'yuna_pata.png', fallback: '🐾', animated: false },
  picareta: { file: 'yuna_picareta.png', fallback: '⛏️', animated: false },
  // Espécies do /pet (12/12): cachorro e fênix do Lucide (ISC);
  // dragão do Font Awesome Free (CC BY 4.0, fontawesome.com).
  cachorro: { file: 'yuna_cachorro.png', fallback: '🐶', animated: false },
  dragao: { file: 'yuna_dragao.png', fallback: '🐉', animated: false },
  fenix: { file: 'yuna_fenix.png', fallback: '🐦', animated: false },
};

// Caminho dos arquivos PNG (vão junto no repositório, em assets/emojis/)
// O nome do emoji no Discord é o nome do arquivo sem a extensão
// (yuna_<chave>) — mantido do nome antigo para a troca de arte ser só um
// PATCH de imagem no mesmo emoji, sem mudar ID nem quebrar mensagens.
function nomeEmoji(def) {
  return def.file.replace(/\.(gif|png)$/, '');
}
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
    const key = Object.keys(EMOJIS).find((k) => nomeEmoji(EMOJIS[k]) === e.name);
    if (key) mapa[key] = `<${e.animated ? 'a' : ''}:${e.name}:${e.id}>`;
  }
  for (const [key, def] of Object.entries(EMOJIS)) {
    const nome = nomeEmoji(def);
    const buf = fs.readFileSync(emojiFilePath(key));
    const atual = crypto.createHash('sha256').update(buf).digest('hex');
    const mime = def.file.endsWith('.gif') ? 'image/gif' : 'image/png';
    const img = `data:${mime};base64,${buf.toString('base64')}`;
    if (mapa[key]) {
      if (hashes[key] === atual) continue;
      const m = mapa[key].match(/^<a?:(\w+):(\d+)>$/);
      if (!m) continue;
      try {
        const e = await client.rest.patch(Routes.applicationEmoji(appId, m[2]), { body: { image: img } });
        // Arte nova pode mudar animado→estático: o mapa acompanha já neste boot
        mapa[key] = `<${e?.animated ? 'a' : ''}:${nome}:${m[2]}>`;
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
