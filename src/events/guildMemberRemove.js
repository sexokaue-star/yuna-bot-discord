// Evento: despedida quando alguém sai do servidor.
const { EmbedBuilder, Events } = require('discord.js');
const { getWelcomeChannelId } = require('../database/config');
const { emojiText } = require('../utils/emojis');

module.exports = {
  name: Events.GuildMemberRemove,
  async execute(member) {
    const canalId = getWelcomeChannelId(member.guild.id) ?? member.guild.systemChannelId;
    const canal = canalId ? member.guild.channels.cache.get(canalId) : null;
    if (!canal || !canal.isTextBased()) return;
    const embed = new EmbedBuilder()
      .setAuthor({ name: member.user.username, iconURL: member.user.displayAvatarURL() })
      .setTitle(`${emojiText('ola')} ${member.user.username} saiu do servidor`)
      .setDescription(`Agora somos **${member.guild.memberCount}** membros. Até mais!`)
      .setThumbnail(member.user.displayAvatarURL())
      .setColor(0x8b5cf6)
      .setTimestamp();
    await canal.send({ embeds: [embed] }).catch(() => {});
  },
};
