// Evento: cargos automáticos quando alguém entra no servidor.
// Listener separado do guildMemberAdd (boas-vindas): o discord.js
// chama TODOS os listeners do evento; este só cuida dos cargos da
// /autorole (chave cargosAuto por servidor). Não toca nas boas-vindas.
// Pula cargos gerenciados por integrações, @everyone e cargos que o
// bot não alcança (cargo dele abaixo do cargo a dar) — sem erro no log.
const { Events } = require('discord.js');
const { getCargosAuto } = require('../database/config');
const { foiExpulsoRecentemente } = require('../systems/antiraid/regras');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    // Anti-raid acabou de expulsar: não dá cargo nenhum.
    if (foiExpulsoRecentemente(member.guild.id, member.id)) return;
    const cfg = getCargosAuto(member.guild.id);
    if (!cfg.enabled || cfg.roleIds.length === 0) return;
    for (const roleId of cfg.roleIds) {
      // Os listeners rodam em paralelo: reconfere a cada cargo.
      if (foiExpulsoRecentemente(member.guild.id, member.id)) return;
      try {
        const role = member.guild.roles.cache.get(roleId)
          ?? await member.guild.roles.fetch(roleId).catch(() => null);
        if (!role || role.managed || role.id === member.guild.roles.everyone.id) continue;
        if (member.roles.cache.has(roleId)) continue;
        await member.roles.add(role);
      } catch (err) {
        console.error(`[cargos-auto] Não consegui dar o cargo ${roleId} para ${member.id}:`, err.message);
      }
    }
  },
};
