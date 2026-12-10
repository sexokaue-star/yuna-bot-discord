// Evento: anúncio quando um evento agendado é criado no servidor.
// Liga o helper pronto em src/systems/config/eventos.js; o anúncio só
// sai se a seção Eventos (e os anúncios do bot) estiverem ligados.
const { Events } = require('discord.js');
const { anunciarEvento } = require('../systems/config/eventos');

module.exports = {
  name: Events.GuildScheduledEventCreate,
  async execute(evento) {
    await anunciarEvento(evento.guild, 'criacao', evento).catch(() => {});
  },
};
