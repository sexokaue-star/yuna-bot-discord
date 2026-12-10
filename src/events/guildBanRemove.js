// Evento: desbanimento — log de Moderação.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildBanRemove,
  async execute(ban) {
    const guild = ban.guild;
    const resp = await buscarResponsavel(guild, AuditLogEvent.MemberBanRemove, ban.user.id);
    await registrarLog(guild, 'moderacao', 'desbanimento', {
      titulo: `${ban.user.username} foi desbanido`,
      descricao: `O usuário **${ban.user.tag}** foi desbanido e pode voltar ao servidor.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: { id: ban.user.id, nome: ban.user.username, avatar: ban.user.displayAvatarURL?.() ?? null },
      motivo: resp?.motivo ?? null,
      chaveDedupe: `unban-${ban.user.id}`,
      cargosMembro: [],
    });
  },
};
