// Evento: despedida quando alguém sai do servidor.
const { AuditLogEvent, Events } = require('discord.js');
const { getDespedidas } = require('../database/config');
const { enviarDespedida, resolverCanalDespedida } = require('../systems/config/despedidas');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    // Log: expulsão (kick) se o audit log mostrar, senão saída normal.
    const resp = await buscarResponsavel(member.guild, AuditLogEvent.MemberKick, member.id);
    if (resp) {
      await registrarLog(member.guild, 'moderacao', 'expulsao', {
        titulo: `${member.user.username} foi expulso`,
        descricao: `O membro **${member.user.tag}** foi expulso do servidor.`,
        responsavel: { id: resp.id, nome: resp.nome, avatar: resp.avatar },
        afetado: { id: member.id, nome: member.user.username, avatar: member.user.displayAvatarURL?.() ?? null },
        motivo: resp.motivo ?? null,
        chaveDedupe: `kick-${member.id}`,
        cargosMembro: [],
      }).catch(() => {});
    } else {
      await registrarLog(member.guild, 'membros', 'saida', {
        titulo: `${member.user.username} saiu do servidor`,
        descricao: `**${member.user.tag}** saiu do servidor. Agora somos **${member.guild.memberCount}** membros.`,
        responsavel: null,
        afetado: { id: member.id, nome: member.user.username, avatar: member.user.displayAvatarURL?.() ?? null },
        chaveDedupe: `saida-${member.id}`,
        cargosMembro: [],
      }).catch(() => {});
    }
    // Despedida da central (/config → Despedidas): mensagem, canal e
    // formato configuráveis. Padrão = comportamento antigo (ligado,
    // embed, canal de boas-vindas ou do sistema).
    if (!getDespedidas(member.guild.id).enabled) return;
    let canal = resolverCanalDespedida(member.guild);
    if (!canal && typeof member.guild.channels.fetch === 'function') {
      canal = await member.guild.channels.fetch(getDespedidas(member.guild.id).channelId ?? '').catch(() => null);
    }
    if (!canal || !canal.isTextBased()) return;
    await enviarDespedida(canal, member).catch(() => {});
  },
};
