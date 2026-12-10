// Evento: canal criado — log de Servidor.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.ChannelCreate,
  async execute(channel) {
    if (!channel.guild) return;
    const resp = await buscarResponsavel(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
    await registrarLog(channel.guild, 'servidor', 'canal_criado', {
      titulo: `Canal criado: #${channel.name}`,
      descricao: `O canal **#${channel.name}** foi criado${channel.parent ? ` em **${channel.parent.name}**` : ''}.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      canalId: channel.id,
      canalNome: channel.name,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `canal-criado-${channel.id}`,
    });
  },
};
