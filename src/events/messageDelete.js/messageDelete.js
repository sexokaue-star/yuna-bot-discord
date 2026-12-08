// Evento: log quando uma mensagem é apagada.
const { Events } = require('discord.js');

module.exports = {
  name: Events.MessageDelete,
  execute(message) {
    if (!message.guild || message.author?.bot) return;
    console.log(
      `🗑️ Mensagem apagada de ${message.author.tag} em #${message.channel.name}: "${message.content?.slice(0, 200) ?? '(sem texto)'}"`,
    );
  },
};
