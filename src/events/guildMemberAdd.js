// Evento: boas-vindas quando alguém entra no servidor.
const { Events } = require('discord.js');
const { getWelcomeChannelId, isWelcomeEnabled } = require('../database/config');
const { enviarBoasVindas } = require('../utils/boasVindasComponents');
const { registrarLog } = require('../systems/logs/dispatcher');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    // Log de Membros (entrada) — só vai se a categoria estiver ativa.
    await registrarLog(member.guild, 'membros', 'entrada', {
      titulo: `${member.user.username} entrou no servidor`,
      descricao: `**${member.user.tag}** entrou no servidor. Agora somos **${member.guild.memberCount}** membros.`,
      responsavel: null,
      afetado: { id: member.id, nome: member.user.username, avatar: member.user.displayAvatarURL?.() ?? null },
      chaveDedupe: `entrada-${member.id}`,
      cargosMembro: [...(member.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
    if (!isWelcomeEnabled(member.guild.id)) return;
    const canalId = getWelcomeChannelId(member.guild.id) ?? member.guild.systemChannelId;
    const canal = canalId ? member.guild.channels.cache.get(canalId) : null;
    if (!canal || !canal.isTextBased()) return;
    await enviarBoasVindas(canal, member).catch(() => {});
  },
};
