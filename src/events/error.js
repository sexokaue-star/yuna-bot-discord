// Evento: erros do cliente Discord (não derruba o bot).
// Sem contexto de servidor, o erro do cliente não pode ir para um
// canal de logs por-guild — por isso ele fica no console e na lista
// de falhas do painel (os "erros internos" por servidor são os de
// comando, via interactionCreate, e as falhas de envio de logs).
const { Events } = require('discord.js');

module.exports = {
  name: Events.Error,
  execute(error) {
    console.error('❌ Erro do Discord:', error);
  },
};
