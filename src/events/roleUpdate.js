// Evento: cargo editado — log de Servidor.
// Compara nome, cor e permissões e descreve só o que mudou.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildRoleUpdate,
  async execute(oldRole, newRole) {
    if (!newRole.guild) return;
    const mudancas = [];
    if (oldRole.name !== newRole.name) mudancas.push(`nome: **${oldRole.name}** → **${newRole.name}**`);
    if (oldRole.color !== newRole.color) mudancas.push(`cor: **#${oldRole.color.toString(16).padStart(6, '0')}** → **#${newRole.color.toString(16).padStart(6, '0')}**`);
    if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) mudancas.push('permissões alteradas');
    if (oldRole.mentionable !== newRole.mentionable) mudancas.push(`mencionável: **${oldRole.mentionable ? 'sim' : 'não'}** → **${newRole.mentionable ? 'sim' : 'não'}**`);
    if (oldRole.hoist !== newRole.hoist) mudancas.push(`separado na lista: **${oldRole.hoist ? 'sim' : 'não'}** → **${newRole.hoist ? 'sim' : 'não'}**`);
    if (mudancas.length === 0) return;
    const resp = await buscarResponsavel(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id);
    await registrarLog(newRole.guild, 'servidor', 'cargo_editado', {
      titulo: `Cargo editado: ${newRole.name}`,
      descricao: `O cargo **${newRole.name}** foi alterado:\n${mudancas.map((m) => `• ${m}`).join('\n')}`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `cargo-editado-${newRole.id}-${Date.now()}`,
    }).catch(() => {});
  },
};
