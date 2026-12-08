// Evento: registra a última call de cada membro (para o /userinfo).
const { Events } = require('discord.js');
const { registrarCall } = require('../database/userinfo');

module.exports = {
  name: Events.VoiceStateUpdate,
  async execute(oldState, newState) {
    const member = newState.member ?? oldState.member;
    if (!member || member.user.bot) return;
    if (!oldState.channelId && newState.channelId) {
      registrarCall(member.id, {
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        entrouEm: new Date().toISOString(),
        saiuEm: null,
      });
    } else if (oldState.channelId && !newState.channelId) {
      registrarCall(member.id, {
        canalId: oldState.channelId,
        canalNome: oldState.channel?.name ?? 'Call',
        entrouEm: null,
        saiuEm: new Date().toISOString(),
      });
    } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
      registrarCall(member.id, {
        canalId: newState.channelId,
        canalNome: newState.channel?.name ?? 'Call',
        entrouEm: new Date().toISOString(),
        saiuEm: null,
      });
    }
  },
};
