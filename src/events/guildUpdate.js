// Evento: configurações do servidor alteradas — log de Servidor.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildUpdate,
  async execute(oldGuild, newGuild) {
    const mudancas = [];
    if (oldGuild.name !== newGuild.name) mudancas.push(`nome: **${oldGuild.name}** → **${newGuild.name}**`);
    if (oldGuild.icon !== newGuild.icon) mudancas.push('ícone alterado');
    if (oldGuild.description !== newGuild.description) mudancas.push('descrição alterada');
    if (oldGuild.preferredLocale !== newGuild.preferredLocale) mudancas.push(`idioma: ${oldGuild.preferredLocale} → ${newGuild.preferredLocale}`);
    if (oldGuild.verificationLevel !== newGuild.verificationLevel) mudancas.push('nível de verificação alterado');
    if (oldGuild.explicitContentFilter !== newGuild.explicitContentFilter) mudancas.push('filtro de conteúdo alterado');
    if (oldGuild.defaultMessageNotifications !== newGuild.defaultMessageNotifications) mudancas.push('notificações padrão alteradas');
    if (oldGuild.afkChannelId !== newGuild.afkChannelId) mudancas.push('canal AFK alterado');
    if (oldGuild.systemChannelId !== newGuild.systemChannelId) mudancas.push('canal do sistema alterado');
    if (mudancas.length === 0) return;
    const resp = await buscarResponsavel(newGuild, AuditLogEvent.GuildUpdate, newGuild.id);
    await registrarLog(newGuild, 'servidor', 'config_alterada', {
      titulo: 'Configurações do servidor alteradas',
      descricao: `O servidor **${newGuild.name}** foi alterado — ${mudancas.join('; ')}.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `guild-update-${newGuild.id}-${mudancas.join('|')}`,
    });
  },
};
