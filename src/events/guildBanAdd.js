// Evento: banimento — log de Moderação (com responsável e motivo do audit log).
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildBanAdd,
  async execute(ban) {
    const guild = ban.guild;
    const resp = await buscarResponsavel(guild, AuditLogEvent.MemberBanAdd, ban.user.id);
    await registrarLog(guild, 'moderacao', 'banimento', {
      titulo: `${ban.user.username} foi banido`,
      descricao: `O membro **${ban.user.tag}** foi banido do servidor.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: { id: ban.user.id, nome: ban.user.username, avatar: ban.user.displayAvatarURL?.() ?? null },
      motivo: resp?.motivo ?? ban.reason ?? null,
      chaveDedupe: `ban-${ban.user.id}`,
      cargosMembro: [],
    });
  },
};
