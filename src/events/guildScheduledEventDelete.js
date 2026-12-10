// Evento: anúncio quando um evento agendado é apagado do servidor.
// Apagar = cancelado: anuncia como fim do evento.
const { Events } = require('discord.js');
const { anunciarEvento } = require('../systems/config/eventos');

module.exports = {
  name: Events.GuildScheduledEventDelete,
  async execute(evento) {
    await anunciarEvento(evento.guild, 'fim', evento).catch(() => {});
  },
};
