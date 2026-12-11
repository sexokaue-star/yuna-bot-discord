// Evento: Kurova foi removida de um servidor.
const { Events } = require('discord.js');

module.exports = {
  name: Events.GuildDelete,
  execute(guild) {
    console.log(`➖ Saí do servidor "${guild.name}" (${guild.id})`);
  },
};
