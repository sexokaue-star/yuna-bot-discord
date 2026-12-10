// Evento: canal excluído — log de Servidor.
// O canal já não existe: o log vai para o canal de logs configurado
// (não para o canal excluído) e guarda o nome que ele tinha.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.ChannelDelete,
  async execute(channel) {
    if (!channel.guild) return;
    const resp = await buscarResponsavel(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
    await registrarLog(channel.guild, 'servidor', 'canal_excluido', {
      titulo: `Canal excluído: #${channel.name}`,
      descricao: `O canal **#${channel.name}** foi excluído.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      canalNome: channel.name,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `canal-excluido-${channel.id}`,
    });
  },
};
