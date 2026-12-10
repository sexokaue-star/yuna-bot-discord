// Evento: cargo criado — log de Servidor.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildRoleCreate,
  async execute(role) {
    if (!role.guild) return;
    const resp = await buscarResponsavel(role.guild, AuditLogEvent.RoleCreate, role.id);
    await registrarLog(role.guild, 'servidor', 'cargo_criado', {
      titulo: `Cargo criado: ${role.name}`,
      descricao: `O cargo **${role.name}** foi criado.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `cargo-criado-${role.id}`,
    }).catch(() => {});
  },
};
