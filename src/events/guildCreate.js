// Evento: Yuna entrou em um servidor novo.
const { Events } = require('discord.js'); const { emojiText } = require('../utils/emojis');

module.exports = {
  name: Events.GuildCreate,
  async execute(guild) {
    console.log(`➕ Entrei no servidor "${guild.name}" (${guild.id}) — ${guild.memberCount} membros`);
    const canal = guild.systemChannel;
    if (canal?.isTextBased()) {
      await canal
        .send(
          `Olá! ${emojiText('ola')} Eu sou a **Yuna**! Digita `/ajuda` pra ver tudo que eu faço: níveis, economia, moderação e muito mais!`,
        )
        .catch(() => {});
    }
  },
};
