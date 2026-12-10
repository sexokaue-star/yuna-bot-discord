// Evento: anúncio quando um evento agendado muda de estado.
// Só a transição importa: virar Active = começou ('inicio'),
// virar Completed/Canceled = terminou ('fim'). Edição de
// nome/descrição (mesmo status) não anuncia nada.
const { Events, GuildScheduledEventStatus } = require('discord.js');
const { anunciarEvento } = require('../systems/config/eventos');

module.exports = {
  name: Events.GuildScheduledEventUpdate,
  async execute(eventoAntigo, eventoNovo) {
    const antes = eventoAntigo?.status;
    if (eventoNovo.status === GuildScheduledEventStatus.Active && antes !== GuildScheduledEventStatus.Active) {
      await anunciarEvento(eventoNovo.guild, 'inicio', eventoNovo).catch(() => {});
    } else if (
      (eventoNovo.status === GuildScheduledEventStatus.Completed && antes !== GuildScheduledEventStatus.Completed)
      || (eventoNovo.status === GuildScheduledEventStatus.Canceled && antes !== GuildScheduledEventStatus.Canceled)
    ) {
      await anunciarEvento(eventoNovo.guild, 'fim', eventoNovo).catch(() => {});
    }
  },
};
