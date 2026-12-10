// Evento: mensagens excluídas em massa — log de Mensagens.
// O Discord só entrega as que estavam no cache: o total aqui é o
// total entregue, sem inventar número. Mensagens de bots não contam.
const { Events } = require('discord.js');
const { registrarLog } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.MessageDeleteBulk,
  async execute(messages, channel) {
    if (!channel?.guild) return;
    const lista = [...messages.values()].filter((m) => !m.author?.bot);
    if (lista.length === 0) return;
    const primeira = lista[0];
    await registrarLog(channel.guild, 'mensagens', 'excluida_massa', {
      titulo: `${lista.length} mensagens excluídas em massa`,
      descricao: `**${lista.length}** mensagem(ns) foram excluídas em massa em <#${channel.id}>.`,
      responsavel: null,
      afetado: null,
      canalId: channel.id,
      canalNome: channel.name,
      eventoId: `msg-bulk-${primeira.id}`,
      chaveDedupe: `msg-bulk-${primeira.id}-${lista.length}`,
      cargosMembro: [...(primeira.member?.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
  },
};
