// Lembretes do daily: o usuário aperta "Definir lembrete" e a Yuna
// avisa por DM quando o daily dele estiver disponível de novo.
// Fica em src/data/lembretes.json: { userId: { remindAt } }.
//
// O disco do Render é temporário: cada deploy apagava o lembretes.json
// e o lembrete sumia sem avisar ninguém — foi por isso que o botão
// "não funcionava". Por isso a Yuna também guarda uma cópia no GitHub
// (data/lembretes.json no repositório): ao ligar, se não houver nada
// salvo localmente, ela baixa a cópia; a cada mudança, envia a atualizada.
const fs = require('node:fs');
const path = require('node:path');
const { read, write } = require('../database/db');
const { emojiText } = require('./emojis');

const REPO = 'sexokaue-star/yuna-bot-discord';
const LEMBRETES_PATH = 'data/lembretes.json';
let pushChain = Promise.resolve();

function caminhoLocal() {
  return path.join(__dirname, '..', 'data', 'lembretes.json');
}

// Baixa os lembretes do GitHub quando não há nenhum salvo localmente.
async function baixarDoGitHub() {
  if (fs.existsSync(caminhoLocal())) return false;
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${LEMBRETES_PATH}`);
    if (!res.ok) {
      console.log(`[lembrete] Backup no GitHub não encontrado (HTTP ${res.status}) — começando sem lembretes.`);
      return false;
    }
    const texto = await res.text();
    JSON.parse(texto);
    fs.writeFileSync(caminhoLocal(), texto);
    console.log('📥 Lembretes do daily restaurados do GitHub.');
    return true;
  } catch {
    return false;
  }
}

// Envia os lembretes atuais para o GitHub (em fila, para não conflitar).
async function enviarParaGitHub() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error('[lembrete] GITHUB_TOKEN não configurado — o lembrete não será salvo no GitHub e some a cada deploy.');
    return;
  }
  if (!fs.existsSync(caminhoLocal())) return;
  const conteudo = fs.readFileSync(caminhoLocal(), 'utf8');
  try {
    const atual = await fetch(`https://api.github.com/repos/${REPO}/contents/${LEMBRETES_PATH}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    const dados = atual.ok ? await atual.json() : null;
    const body = {
      message: 'Atualiza lembretes do daily',
      content: Buffer.from(conteudo).toString('base64'),
    };
    if (dados?.sha) body.sha = dados.sha;
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${LEMBRETES_PATH}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) console.error('Não consegui salvar o lembrete no GitHub:', res.status);
    else console.log('📤 Lembretes do daily salvos no GitHub.');
  } catch (err) {
    console.error('Não consegui salvar o lembrete no GitHub:', err.message);
  }
}

function salvarNoGitHub() {
  pushChain = pushChain.then(enviarParaGitHub).catch(() => {});
}

function getLembretes() {
  return read('lembretes.json');
}

function temLembrete(userId) {
  return !!getLembretes()[userId];
}

function setLembrete(userId, remindAt) {
  const all = getLembretes();
  all[userId] = { remindAt };
  write('lembretes.json', all);
  salvarNoGitHub();
}

function removerLembrete(userId) {
  const all = getLembretes();
  delete all[userId];
  write('lembretes.json', all);
  salvarNoGitHub();
}

// Verifica os lembretes vencidos e avisa por DM (chamado a cada minuto).
// Mensagem normal, só o usuário vê (é DM), texto pequeno com -#.
async function verificarLembretes(client) {
  const agora = Date.now();
  for (const [userId, l] of Object.entries(getLembretes())) {
    if (agora < l.remindAt) continue;
    removerLembrete(userId);
    try {
      const user = await client.users.fetch(userId);
      await user.send(`-# ${emojiText('alarme')} Seu **daily** já está disponível!\n-# Use /daily para coletar sua recompensa. 💜`);
    } catch (err) {
      console.error(`[lembrete] Não consegui avisar ${userId} por DM:`, err.message);
    }
  }
}

module.exports = { getLembretes, temLembrete, setLembrete, removerLembrete, verificarLembretes, baixarDoGitHub };
