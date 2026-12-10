// Evento: log quando uma mensagem é apagada.
const { Events } = require('discord.js');
const { registrarLog } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.MessageDelete,
  async execute(message) {
    if (!message.guild || message.author?.bot) return;
    console.log(
      `🗑️ Mensagem apagada de ${message.author.tag} em #${message.channel.name}: "${message.content?.slice(0, 200) ?? '(sem texto)'}"`,
    );
    // Mensagem não cacheada chega sem conteúdo: registra o que houver
    // (autor/canal/hora) sem inventar conteúdo.
    const tinhaAnexo = (message.attachments?.size ?? 0) > 0;
    const conteudo = message.content ? `"${message.content.slice(0, 500)}"` : '(conteúdo não disponível — mensagem fora do cache)';
    await registrarLog(message.guild, 'mensagens', 'excluida', {
      titulo: `Mensagem de ${message.author.username} excluída`,
      descricao: `Mensagem excluída em <#${message.channel.id}>.\n${conteudo}`,
      responsavel: null,
      afetado: { id: message.author.id, nome: message.author.username, avatar: message.author.displayAvatarURL?.() ?? null },
      canalId: message.channel.id,
      canalNome: message.channel.name,
      eventoId: `msg-del-${message.id}`,
      chaveDedupe: `msg-del-${message.id}`,
      cargosMembro: [...(message.member?.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
    if (tinhaAnexo) {
      await registrarLog(message.guild, 'mensagens', 'anexo_removido', {
        titulo: `Anexo de ${message.author.username} removido`,
        descricao: `Uma mensagem com **${message.attachments.size} anexo(s)** de **${message.author.username}** foi excluída em <#${message.channel.id}>.`,
        responsavel: null,
        afetado: { id: message.author.id, nome: message.author.username, avatar: message.author.displayAvatarURL?.() ?? null },
        canalId: message.channel.id,
        canalNome: message.channel.name,
        eventoId: `msg-anexo-${message.id}`,
        chaveDedupe: `msg-anexo-${message.id}`,
        cargosMembro: [...(message.member?.roles?.cache?.keys?.() ?? [])],
      }).catch(() => {});
    }
  },
};
