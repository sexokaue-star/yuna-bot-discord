// Evento: XP por mensagem (níveis) + resposta quando mencionam a Yuna.
const { Events } = require('discord.js');
const { addXp, contarMensagem } = require('../database/levels');
const { registrarMensagem } = require('../database/userinfo');
const { emojiText } = require('../utils/emojis');

// Respostas quando alguém menciona @Yuna no chat
function respostasMencao() {
  return [
    `Oi! ${emojiText('ola')} Eu sou a **Yuna**! Quer ver o que eu faço? Digita \`/ajuda\`!`,
    `Oii! ${emojiText('sorriso')} Você me chamou? Usa \`/ajuda\` pra ver meus comandos!`,
    `Eae! ${emojiText('brilho')} Sou a Yuna — digita \`/ajuda\` e descobre tudo que eu sei fazer!`,
    `Oi, oi! ${emojiText('ola')} Tá precisando de mim? \`/ajuda\` mostra meus comandos!`,
    `Fala comigo! ${emojiText('coracao')} Sou a Yuna — \`/rank\` mostra seu nível, \`/saldo\` suas moedas!`,
  ];
}

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot || !message.guild) return;

    // Responde quando mencionam a Yuna
    if (message.mentions.has(message.client.user)) {
      const respostas = respostasMencao();
      const resposta = respostas[Math.floor(Math.random() * respostas.length)];
      await message.reply(resposta);
    }

    // Registra a mensagem para o /userinfo (últimas mensagens)
    registrarMensagem(message.author.id, {
      conteudo: message.content,
      canalId: message.channelId,
      canalNome: message.channel?.name ?? 'DM',
    });

    // Conta TODA mensagem (sem cooldown) e dá XP (com cooldown de 60s),
    // tudo por servidor: o XP de um servidor não aparece no outro.
    contarMensagem(message.guild.id, message.author.id);
    const res = addXp(message.guild.id, message.author.id);

    if (res?.subiu) {
      await message.channel.send(
        `${emojiText('festa')} Parabéns <@${message.author.id}>! Você subiu para o **nível ${res.perfil.nivel}**!`,
      );
    }
  },
};
