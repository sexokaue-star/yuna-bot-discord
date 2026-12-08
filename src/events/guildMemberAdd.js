// Evento: boas-vindas quando alguém entra no servidor.
const { EmbedBuilder, Events } = require('discord.js');
const { getWelcomeChannelId } = require('../database/config');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    const canalId = getWelcomeChannelId(member.guild.id) ?? member.guild.systemChannelId;
    const canal = canalId ? member.guild.channels.cache.get(canalId) : null;
    if (!canal || !canal.isTextBased()) return;
    const embed = new EmbedBuilder()
      .setTitle(`👋 Bem-vindo(a), ${member.user.username}!`)
      .setDescription(
        `Seja bem-vindo(a) ao **${member.guild.name}**! Você é o membro nº **${member.guild.memberCount}**.`,
      )
      .setThumbnail(member.user.displayAvatarURL())
      .setColor(0x8b5cf6)
      .setTimestamp();
    await canal.send({ content: `<@${member.id}>`, embeds: [embed] });
  },
};
