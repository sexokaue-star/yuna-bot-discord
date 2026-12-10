// Evento: cargo excluído — log de Servidor.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildRoleDelete,
  async execute(role) {
    if (!role.guild) return;
    const resp = await buscarResponsavel(role.guild, AuditLogEvent.RoleDelete, role.id);
    await registrarLog(role.guild, 'servidor', 'cargo_excluido', {
      titulo: `Cargo excluído: ${role.name}`,
      descricao: `O cargo **${role.name}** foi excluído.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `cargo-excluido-${role.id}`,
    }).catch(() => {});
  },
};
