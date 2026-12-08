// Evento: log quando uma mensagem é editada.
const { Events } = require('discord.js');

module.exports = {
  name: Events.MessageUpdate,
  execute(oldMessage, newMessage) {
    if (!newMessage.guild || newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;
    console.log(
      `✏️ Mensagem editada de ${newMessage.author.tag} em #${newMessage.channel.name}: "${oldMessage.content?.slice(0, 100) ?? ''}" → "${newMessage.content?.slice(0, 100) ?? ''}"`,
    );
  },
};
