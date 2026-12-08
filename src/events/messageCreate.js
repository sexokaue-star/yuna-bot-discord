// Evento: XP por mensagem (níveis) + resposta quando mencionam a Yuna.
const { Events } = require('discord.js');
const { addXp } = require('../database/levels');

// Respostas quando alguém menciona @Yuna no chat
const RESPOSTAS_MENCAO = [
  'Oi! 👋 Eu sou a **Yuna**! Quer ver o que eu faço? Digita `/ajuda`!',
  'Oii! 😄 Você me chamou? Usa `/ajuda` pra ver meus comandos!',
  'Eae! ✨ Sou a Yuna — digita `/ajuda` e descobre tudo que eu sei fazer!',
  'Oi, oi! 👋 Tá precisando de mim? `/ajuda` mostra meus comandos!',
  'Fala comigo! 💜 Sou a Yuna — `/rank` mostra seu nível, `/saldo` suas moedas!',
];

module.exports = {
  name: Events.MessageCreate,
  async execute(message) {
    if (message.author.bot || !message.guild) return;

    // Responde quando mencionam a Yuna
    if (message.mentions.has(message.client.user)) {
      const resposta = RESPOSTAS_MENCAO[Math.floor(Math.random() * RESPOSTAS_MENCAO.length)];
      await message.reply(resposta);
    }

    // XP por mensagem
    const res = addXp(message.author.id);
    if (res?.subiu) {
      await message.channel.send(
        `🎉 Parabéns <@${message.author.id}>! Você subiu para o **nível ${res.perfil.nivel}**!`,
      );
    }
  },
};
