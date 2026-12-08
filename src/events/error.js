// Evento: erros do cliente Discord (não derruba o bot).
const { Events } = require('discord.js');

module.exports = {
  name: Events.Error,
  execute(error) {
    console.error('❌ Erro do Discord:', error);
  },
};
