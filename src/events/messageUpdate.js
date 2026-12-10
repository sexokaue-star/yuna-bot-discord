// Evento: log quando uma mensagem é editada.
const { Events } = require('discord.js');
const { registrarLog } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.MessageUpdate,
  async execute(oldMessage, newMessage) {
    if (!newMessage.guild || newMessage.author?.bot) return;
    if (oldMessage.content === newMessage.content) return;
    console.log(
      `✏️ Mensagem editada de ${newMessage.author.tag} em #${newMessage.channel.name}: "${oldMessage.content?.slice(0, 100) ?? ''}" → "${newMessage.content?.slice(0, 100) ?? ''}"`,
    );
    // Conteúdo antigo pode não estar no cache: registra o que houver.
    const antes = oldMessage.content ? `"${oldMessage.content.slice(0, 500)}"` : '(conteúdo anterior não disponível — mensagem fora do cache)';
    const depois = newMessage.content ? `"${newMessage.content.slice(0, 500)}"` : '(sem texto)';
    await registrarLog(newMessage.guild, 'mensagens', 'editada', {
      titulo: `Mensagem de ${newMessage.author.username} editada`,
      descricao: `Mensagem editada em <#${newMessage.channel.id}>.\n**Antes:** ${antes}\n**Depois:** ${depois}`,
      responsavel: null,
      afetado: { id: newMessage.author.id, nome: newMessage.author.username, avatar: newMessage.author.displayAvatarURL?.() ?? null },
      canalId: newMessage.channel.id,
      canalNome: newMessage.channel.name,
      eventoId: `msg-edit-${newMessage.id}`,
      chaveDedupe: `msg-edit-${newMessage.id}-${(newMessage.editedTimestamp ?? Date.now())}`,
      cargosMembro: [...(newMessage.member?.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
  },
};
