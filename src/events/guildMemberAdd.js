// Evento: boas-vindas quando alguém entra no servidor.
const { Events } = require('discord.js');
const { getWelcomeChannelId, isWelcomeEnabled } = require('../database/config');
const { enviarBoasVindas } = require('../utils/boasVindasComponents');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    if (!isWelcomeEnabled(member.guild.id)) return;
    const canalId = getWelcomeChannelId(member.guild.id) ?? member.guild.systemChannelId;
    const canal = canalId ? member.guild.channels.cache.get(canalId) : null;
    if (!canal || !canal.isTextBased()) return;
    await enviarBoasVindas(canal, member).catch(() => {});
  },
};
