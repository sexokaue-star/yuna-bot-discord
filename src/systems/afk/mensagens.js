// AFK nas mensagens do servidor (chamado pelo messageCreate depois
// do automod — mensagem apagada pelo automod não tira ninguém do
// AFK nem conta menção):
// - Quem está AFK e manda qualquer mensagem sai do AFK e a Kurova
//   avisa curto no canal (tempo fora + menções recebidas).
// - Quem menciona um usuário AFK recebe um aviso curto (desde
//   quando, motivo e previsão de volta), com anti-spam de 1 aviso
//   por canal a cada 60s por usuário AFK. A contagem de menções
//   sobe sempre, mesmo com o aviso suprimido.
// - Só menção direta (<@id> no texto) conta: @everyone/@here,
//   menção de cargo e reply sem menção não disparam nada. Bot
//   mencionando e o próprio AFK se mencionando também não.
// - Vários AFK na mesma mensagem: um único aviso listando todos
//   (o anti-spam continua por usuário).
// - Sem permissão no canal: falha em silêncio. Em manutenção, o
//   estado continua certo (sai do AFK, conta menção), mas a Kurova
//   não manda aviso nenhum.
const { emojiText } = require('../../utils/emojis');
const store = require('./store');

const ANTI_SPAM_MS = 60 * 1000;

// Último aviso por servidor:canal:usuário AFK. Só memória: depois
// de um restart o pior caso é um aviso a mais, sem problema.
const ultimosAvisos = new Map();

function limparAntiSpam() {
  ultimosAvisos.clear();
}

function podeAvisar(guildId, channelId, userId, agora) {
  const chave = `${guildId}:${channelId}:${userId}`;
  const ultimo = ultimosAvisos.get(chave) ?? 0;
  if (agora - ultimo < ANTI_SPAM_MS) return false;
  ultimosAvisos.set(chave, agora);
  return true;
}

// IDs mencionados diretamente no texto, sem repetir.
function mencoesDiretas(conteudo) {
  const ids = [];
  for (const m of String(conteudo ?? '').matchAll(/<@!?(\d+)>/g)) {
    if (!ids.includes(m[1])) ids.push(m[1]);
  }
  return ids;
}

function linhaAviso(userId, afk) {
  let linha = `-# ${emojiText('relogio')} <@${userId}> está AFK desde <t:${Math.floor(afk.desde / 1000)}:R>`;
  if (afk.motivo) linha += ` — "${afk.motivo}"`;
  if (afk.voltaEm) linha += ` • volta <t:${Math.floor(afk.voltaEm / 1000)}:R>`;
  return linha;
}

function textoVolta(userId, afk, agora) {
  let texto = `-# ${emojiText('ola')} <@${userId}> voltou depois de **${store.formatarDuracao(agora - afk.desde)}**`;
  if (afk.mencoes > 0) {
    texto += ` e foi mencionado **${afk.mencoes}** ${afk.mencoes === 1 ? 'vez' : 'vezes'} enquanto estava AFK`;
  }
  return `${texto}.`;
}

// Processa uma mensagem do servidor. Nunca lança: qualquer falha
// (sem permissão, canal sumiu) é silenciosa para não quebrar o
// resto do messageCreate (XP, menção à Kurova).
async function processarMensagemAfk(message, agora = Date.now()) {
  try {
    if (!message?.guild || message.author?.bot) return;
    const guildId = message.guild.id;
    const autorId = message.author.id;

    let emManutencao = false;
    try {
      emManutencao = require('../dono/store').manutencaoLigada();
    } catch { /* sem painel do dono, segue normal */ }
    const enviar = async (texto) => {
      if (emManutencao) return;
      // allowedMentions vazio: o aviso cita o AFK sem pingar ele de
      // novo (e o motivo nunca pinga ninguém).
      await message.channel.send({ content: texto, allowedMentions: { parse: [] } }).catch(() => {});
    };

    // Autor AFK falando = voltou.
    const afkAutor = store.removerAfk(guildId, autorId, agora);
    if (afkAutor) await enviar(textoVolta(autorId, afkAutor, agora));

    // Menções diretas a outros usuários AFK.
    const avisos = [];
    for (const userId of mencoesDiretas(message.content)) {
      if (userId === autorId) continue;
      const afk = store.registrarMencao(guildId, userId, agora);
      if (!afk) continue;
      if (podeAvisar(guildId, message.channelId, userId, agora)) {
        avisos.push(linhaAviso(userId, afk));
      }
    }
    if (avisos.length) await enviar(avisos.join('\n'));
  } catch (err) {
    console.error('[afk] Falha ao processar mensagem:', err.message);
  }
}

module.exports = {
  ANTI_SPAM_MS,
  mencoesDiretas,
  linhaAviso,
  textoVolta,
  processarMensagemAfk,
  limparAntiSpam,
};
