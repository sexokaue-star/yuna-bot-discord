// Despedidas da Central de Configurações (/config).
// Sistema NOVO, por guild, em data/config.json (campo `despedidas`).
// Padrão preserva o comportamento antigo: ligado, formato embed,
// canal = canal de boas-vindas ou canal do sistema.
// Variáveis da mensagem: {usuario} {nome} {servidor} {membros}.
const { ContainerBuilder, EmbedBuilder, MessageFlags, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder } = require('discord.js');
const { getDespedidas, getCorPainel, getWelcomeChannelId } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

function montarMensagemDespedida(member) {
  const texto = getDespedidas(member.guild.id).message;
  return texto
    .replaceAll('{usuario}', `<@${member.id}>`)
    .replaceAll('{nome}', member.user.username)
    .replaceAll('{servidor}', member.guild.name)
    .replaceAll('{membros}', String(member.guild.memberCount));
}

// Canal da despedida: o configurado, senão o de boas-vindas, senão
// o canal do sistema do servidor.
function resolverCanalDespedida(guild) {
  const cfg = getDespedidas(guild.id);
  const canalId = cfg.channelId ?? getWelcomeChannelId(guild.id) ?? guild.systemChannelId;
  if (!canalId) return null;
  return guild.channels.cache.get(canalId) ?? null;
}

// Envia a despedida no formato configurado. Devolve a mensagem ou null.
async function enviarDespedida(canal, member) {
  const cfg = getDespedidas(member.guild.id);
  const texto = montarMensagemDespedida(member);
  const cor = getCorPainel(member.guild.id);
  if (cfg.formato === 'embed') {
    const embed = new EmbedBuilder()
      .setAuthor({ name: member.user.username, iconURL: member.user.displayAvatarURL() })
      .setTitle(`${emojiText('ola')} ${member.user.username} saiu do servidor`)
      .setDescription(texto)
      .setThumbnail(member.user.displayAvatarURL())
      .setColor(cor)
      .setTimestamp();
    return canal.send({ embeds: [embed] });
  }
  if (cfg.formato === 'texto') {
    return canal.send({ content: texto });
  }
  const container = new ContainerBuilder().setAccentColor(cor);
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(member.user.displayAvatarURL({ size: 128 }))),
  );
  return canal.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
}

module.exports = { montarMensagemDespedida, resolverCanalDespedida, enviarDespedida };
