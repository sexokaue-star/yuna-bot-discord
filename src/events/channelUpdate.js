// Evento: canal editado — log de Servidor.
// Nome, tópico ou permissões mudados: permissões vão para o evento
// próprio (permissao_alterada); o resto vai para canal_editado.
const { AuditLogEvent, Events } = require('discord.js');
const { registrarLog, buscarResponsavel } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.ChannelUpdate,
  async execute(oldChannel, newChannel) {
    if (!newChannel.guild) return;
    const guild = newChannel.guild;
    const resp = await buscarResponsavel(guild, AuditLogEvent.ChannelUpdate, newChannel.id);

    const permissoesMudaram = JSON.stringify([...(oldChannel.permissionOverwrites?.cache?.values?.() ?? [])].map((o) => [o.id, o.allow.bitfield.toString(), o.deny.bitfield.toString()]))
      !== JSON.stringify([...(newChannel.permissionOverwrites?.cache?.values?.() ?? [])].map((o) => [o.id, o.allow.bitfield.toString(), o.deny.bitfield.toString()]));
    if (permissoesMudaram) {
      await registrarLog(guild, 'servidor', 'permissao_alterada', {
        titulo: `Permissões alteradas em #${newChannel.name}`,
        descricao: `As permissões do canal **#${newChannel.name}** foram alteradas.`,
        responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
        afetado: null,
        canalId: newChannel.id,
        canalNome: newChannel.name,
        motivo: resp?.motivo ?? null,
        chaveDedupe: `canal-perm-${newChannel.id}`,
      });
    }

    const mudancas = [];
    if (oldChannel.name !== newChannel.name) mudancas.push(`nome: **${oldChannel.name}** → **${newChannel.name}**`);
    if (oldChannel.topic !== newChannel.topic) mudancas.push('tópico alterado');
    if (oldChannel.nsfw !== newChannel.nsfw) mudancas.push(`NSFW: ${oldChannel.nsfw ? 'sim' : 'não'} → ${newChannel.nsfw ? 'sim' : 'não'}`);
    if (oldChannel.rateLimitPerUser !== newChannel.rateLimitPerUser) mudancas.push(`modo lento: ${oldChannel.rateLimitPerUser ?? 0}s → ${newChannel.rateLimitPerUser ?? 0}s`);
    if (mudancas.length === 0) return;
    await registrarLog(guild, 'servidor', 'canal_editado', {
      titulo: `Canal editado: #${newChannel.name}`,
      descricao: `O canal **#${newChannel.name}** foi editado — ${mudancas.join('; ')}.`,
      responsavel: resp ? { id: resp.id, nome: resp.nome, avatar: resp.avatar } : null,
      afetado: null,
      canalId: newChannel.id,
      canalNome: newChannel.name,
      motivo: resp?.motivo ?? null,
      chaveDedupe: `canal-edit-${newChannel.id}-${mudancas.join('|')}`,
    });
  },
};
