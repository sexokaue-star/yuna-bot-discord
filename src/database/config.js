// Configurações por servidor (ex.: canal e mensagem de boas-vindas).
// Salvas em data/config.json: { guildId: { welcomeChannelId, welcomeMessage, welcomeEnabled, welcomeFormato, welcomeApagarEm } }
//
// O disco do Render é temporário: cada deploy apaga o data/config.json e
// as configurações sumiam. Por isso a Yuna também guarda uma cópia no
// GitHub (data/config.json no repositório): ao ligar, se não houver
// config local, ela baixa a cópia do GitHub; a cada mudança, ela envia
// a config atualizada para o GitHub (precisa da variável GITHUB_TOKEN
// no Render, um token só com acesso de escrita nesse repositório).
const fs = require('node:fs');
const path = require('node:path');
const { read, write } = require('./db');

const REPO = 'sexokaue-star/yuna-bot-discord';
const CONFIG_PATH = 'data/config.json';
let pushChain = Promise.resolve();

function caminhoLocal() {
  return path.join(__dirname, '..', 'data', 'config.json');
}

// Baixa a config do GitHub quando não há nenhuma salva localmente.
async function baixarDoGitHub() {
  if (fs.existsSync(caminhoLocal())) return false;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${CONFIG_PATH}`);
    if (!res.ok) {
      console.log(`[config] Backup no GitHub não encontrado (HTTP ${res.status}) — começando sem configurações salvas.`);
      return false;
    }
    const texto = await res.text();
    JSON.parse(texto);
    fs.writeFileSync(caminhoLocal(), texto);
    console.log('📥 Configurações de boas-vindas restauradas do GitHub.');
    return true;
  } catch {
    return false;
  }
}

// Envia a config atual para o GitHub (em fila, para não conflitar).
async function enviarParaGitHub() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error('[config] GITHUB_TOKEN não configurado — a config não será salva no GitHub e some a cada deploy.');
    return;
  }
  if (!fs.existsSync(caminhoLocal())) return;
  const conteudo = fs.readFileSync(caminhoLocal(), 'utf8');
  try {
    const atual = await fetch(`https://api.github.com/repos/${REPO}/contents/${CONFIG_PATH}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    const dados = atual.ok ? await atual.json() : null;
    const body = {
      message: 'Atualiza configurações de boas-vindas',
      content: Buffer.from(conteudo).toString('base64'),
    };
    if (dados?.sha) body.sha = dados.sha;
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${CONFIG_PATH}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) console.error('Não consegui salvar a config no GitHub:', res.status);
    else console.log('📤 Configurações de boas-vindas salvas no GitHub.');
  } catch (err) {
    console.error('Não consegui salvar a config no GitHub:', err.message);
  }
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
  pushChain = pushChain.then(enviarParaGitHub).catch(() => {});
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
