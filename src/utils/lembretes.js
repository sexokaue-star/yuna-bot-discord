// Lembretes do daily: o usuário aperta "Definir lembrete" e a Kurova
// avisa NO CANAL onde ele apertou o botão quando o daily dele estiver
// disponível de novo (mencionando ele). Sem canal salvo (lembrete antigo
// ou comando usado na DM), cai para DM como antes.
// Fica em src/data/lembretes.json: { userId: { remindAt, channelId } }.
//
// O disco do Render é temporário: cada deploy apagava o lembretes.json
// e o lembrete sumia sem avisar ninguém — foi por isso que o botão
// "não funcionava". Por isso a Kurova também guarda uma cópia no GitHub
// (data/lembretes.json no repositório): ao ligar, se não houver nada
// salvo localmente, ela baixa a cópia; a cada mudança, envia a atualizada.
const path = require('node:path');
const { read, write } = require('../database/db');
const { emojiText } = require('./emojis');
const {
  baixarDoGitHub: baixarGitHub,
  enviarParaGitHub: enviarGitHub,
  enfileirarEnvio,
} = require('./github');

const LEMBRETES_PATH = 'data/lembretes.json';

function caminhoLocal() {
  return path.join(__dirname, '..', 'data', 'lembretes.json');
}

// Baixa os lembretes do GitHub quando não há nenhum salvo localmente.
async function baixarDoGitHub() {
  return baixarGitHub(caminhoLocal(), LEMBRETES_PATH, 'lembrete');
}

// Envia os lembretes atuais para o GitHub (em fila, para não conflitar).
function salvarNoGitHub() {
  enfileirarEnvio(async () => {
    await enviarGitHub(caminhoLocal(), LEMBRETES_PATH, 'Atualiza lembretes do daily', 'lembrete');
  });
}

function getLembretes() {
  return read('lembretes.json');
}

function temLembrete(userId) {
  return !!getLembretes()[userId];
}

function setLembrete(userId, remindAt, channelId = null) {
  const all = getLembretes();
  all[userId] = { remindAt, channelId };
  write('lembretes.json', all);
  salvarNoGitHub();
}

function removerLembrete(userId) {
  const all = getLembretes();
  delete all[userId];
  write('lembretes.json', all);
  salvarNoGitHub();
}

// Verifica os lembretes vencidos e avisa no canal onde o botão foi
// apertado (chamado a cada minuto). Mensagem normal, texto pequeno
// com -#, mencionando o usuário. Se não der para mandar no canal
// (sem permissão, canal apagado), registra o erro e não tenta DM.
// Só usa DM quando não há canal salvo (lembrete de antes da mudança).
async function verificarLembretes(client) {
  const agora = Date.now();
  for (const [userId, l] of Object.entries(getLembretes())) {
    if (agora < l.remindAt) continue;
    removerLembrete(userId);
    const texto = `-# ${emojiText('alarme')} <@${userId}> Seu **daily** já está disponível!\n-# Use /daily para coletar sua recompensa. ${emojiText('coracao')}`;
    if (l.channelId) {
      try {
        const canal = await client.channels.fetch(l.channelId);
        await canal.send(texto);
      } catch (err) {
        console.error(`[lembrete] Não consegui avisar ${userId} no canal ${l.channelId}:`, err.message);
      }
      continue;
    }
    try {
      const user = await client.users.fetch(userId);
      await user.send(texto.replace(`<@${userId}> `, ''));
    } catch (err) {
      console.error(`[lembrete] Não consegui avisar ${userId} por DM:`, err.message);
    }
  }
}

module.exports = { getLembretes, temLembrete, setLembrete, removerLembrete, verificarLembretes, baixarDoGitHub };
