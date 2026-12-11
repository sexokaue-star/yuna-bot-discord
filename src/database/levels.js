// XP e níveis POR SERVIDOR: cada servidor tem seu próprio ranking.
// Arquivo levels.json: { guildId: { userId: { xp, nivel, totalXp, mensagens } } }.
// Sem guildId (DM), usa o grupo 'DM'.
// Migração do formato antigo (global por usuário): na primeira leitura,
// os perfis antigos vão para `_legado`; quando o usuário ganha XP ou
// abre o /rank num servidor, o XP antigo dele é transferido para esse
// servidor (uma única vez) — no outro servidor ele começa do zero.
const { read, write } = require('./db');
const { xpLigadoNoServidor } = require('./config');

const XP_MIN = 15;
const XP_MAX = 25;
const COOLDOWN_MS = 60_000;
const GRUPO_DM = 'DM';
const CHAVE_LEGADO = '_legado';

function xpParaProximoNivel(nivel) {
  return 100 * nivel;
}

function ehLegado(dados) {
  return Object.keys(dados).some(
    (k) => k !== CHAVE_LEGADO && dados[k] && typeof dados[k].xp === 'number',
  );
}

// Lê o arquivo e converte o formato antigo (uma única vez).
function carregar() {
  let dados = read('levels.json');
  if (ehLegado(dados)) {
    dados = { [CHAVE_LEGADO]: dados };
    write('levels.json', dados);
    console.log('[níveis] Formato antigo convertido para XP por servidor.');
  }
  return dados;
}

function perfilPadrao() {
  return { xp: 0, nivel: 1, totalXp: 0, mensagens: 0 };
}

function subirNivel(perfil) {
  let subiu = false;
  while (perfil.xp >= xpParaProximoNivel(perfil.nivel)) {
    perfil.xp -= xpParaProximoNivel(perfil.nivel);
    perfil.nivel += 1;
    subiu = true;
  }
  return subiu;
}

// Perfil do usuário neste servidor (ou 'DM'). Se ele ainda tem XP do
// formato antigo, transfere para cá (só uma vez) e apaga do legado.
function getPerfil(guildId, userId) {
  const dados = carregar();
  const gid = guildId ?? GRUPO_DM;
  const mapa = dados[gid];
  if (mapa?.[userId]) return mapa[userId];
  const legado = dados[CHAVE_LEGADO]?.[userId];
  if (legado) {
    if (!dados[gid]) dados[gid] = {};
    dados[gid][userId] = { ...legado };
    delete dados[CHAVE_LEGADO][userId];
    if (Object.keys(dados[CHAVE_LEGADO]).length === 0) delete dados[CHAVE_LEGADO];
    write('levels.json', dados);
    return dados[gid][userId];
  }
  return perfilPadrao();
}

function savePerfil(guildId, userId, perfil) {
  const dados = carregar();
  const gid = guildId ?? GRUPO_DM;
  if (!dados[gid]) dados[gid] = {};
  dados[gid][userId] = perfil;
  write('levels.json', dados);
}

// Mapa de perfis de um servidor (objeto vazio quando ninguém tem XP).
function getPerfisDoServidor(guildId) {
  const dados = carregar();
  return dados[guildId ?? GRUPO_DM] ?? {};
}

function chaveCooldown(guildId, userId) {
  return `${guildId ?? GRUPO_DM}:${userId}`;
}

function addXp(guildId, userId) {
  // XP desligado no servidor (/config → Configurações gerais):
  // ninguém ganha XP novo aqui. O XP já salvo continua intacto.
  if (!xpLigadoNoServidor(guildId)) return null;
  const agora = Date.now();
  const cds = read('xp-cooldown.json');
  const chave = chaveCooldown(guildId, userId);
  if (cds[chave] && agora - cds[chave] < COOLDOWN_MS) return null;
  cds[chave] = agora;
  write('xp-cooldown.json', cds);

  const perfil = getPerfil(guildId, userId);
  const ganho = Math.floor(Math.random() * (XP_MAX - XP_MIN + 1)) + XP_MIN;
  perfil.xp += ganho;
  perfil.totalXp += ganho;
  // Mensagens NÃO são contadas aqui: o XP tem cooldown de 60s, mas
  // o contador de mensagens conta TODA mensagem (ver contarMensagem).
  const subiu = subirNivel(perfil);
  savePerfil(guildId, userId, perfil);
  return { perfil, ganho, subiu };
}

// Conta TODA mensagem do usuário neste servidor, sem cooldown.
function contarMensagem(guildId, userId) {
  const perfil = getPerfil(guildId, userId);
  perfil.mensagens += 1;
  savePerfil(guildId, userId, perfil);
  return perfil;
}

// Soma XP direto (ex.: recompensa do daily), com subida de nível.
// Com o XP desligado no servidor, não concede nada: devolve o perfil
// atual com ganho 0 (quem chama mostra o ganho real, sem mentir).
// Na DM (guildId null) não há interruptor e o XP entra normal.
function addXpQuantidade(guildId, userId, quantidade) {
  if (!xpLigadoNoServidor(guildId)) {
    return { perfil: getPerfil(guildId, userId), ganho: 0, subiu: false };
  }
  const perfil = getPerfil(guildId, userId);
  perfil.xp += quantidade;
  perfil.totalXp += quantidade;
  const subiu = subirNivel(perfil);
  savePerfil(guildId, userId, perfil);
  return { perfil, ganho: quantidade, subiu };
}

module.exports = { xpParaProximoNivel, getPerfil, getPerfisDoServidor, addXp, addXpQuantidade, contarMensagem };
