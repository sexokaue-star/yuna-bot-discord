// Boas-vindas: montagem e envio da mensagem no canal.
// A CONFIGURAÇÃO fica só no /config → Boas-vindas (container +
// select menus em systems/config/painel.js); aqui não há painel.
const {
  ContainerBuilder,
  SectionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { getWelcomeMessage, getWelcomeFormato, getWelcomeApagarEm } = require('../database/config');
const { emojiText } = require('./emojis');

function montarMensagemBoasVindas(member) {
  const texto = getWelcomeMessage(member.guild.id);
  return texto
    .replaceAll('{usuario}', `<@${member.id}>`)
    .replaceAll('{nome}', member.user.username)
    .replaceAll('{servidor}', member.guild.name)
    .replaceAll('{membros}', String(member.guild.memberCount))
    .replaceAll('👋', emojiText('ola'));
}

// Mensagem de boas-vindas que aparece no canal (container sem cor)
function containerBoasVindas(member, texto) {
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(member.user.displayAvatarURL({ size: 128 })),
      ),
  );
  return container;
}

// Envia a mensagem de boas-vindas no formato configurado (e apaga se configurado)
async function enviarBoasVindas(canal, member) {
  const { EmbedBuilder, MessageFlags } = require('discord.js');
  const formato = getWelcomeFormato(member.guild.id);
  const texto = montarMensagemBoasVindas(member);
  let msg;
  if (formato === 'embed') {
    const embed = new EmbedBuilder()
      .setAuthor({ name: member.user.username, iconURL: member.user.displayAvatarURL() })
      .setDescription(texto)
      .setThumbnail(member.user.displayAvatarURL())
      .setColor(0x2b2d31)
      .setTimestamp();
    msg = await canal.send({ content: `<@${member.id}>`, embeds: [embed] });
  } else if (formato === 'texto') {
    msg = await canal.send({ content: `<@${member.id}>\n${texto}` });
  } else {
    // Components V2 não aceita o campo "content" junto — a menção vai
    // dentro do container, como texto, que também marca a pessoa.
    msg = await canal.send({
      components: [containerBoasVindas(member, `<@${member.id}>\n${texto}`)],
      flags: MessageFlags.IsComponentsV2,
    });
  }
  const apagarEm = getWelcomeApagarEm(member.guild.id);
  if (apagarEm > 0 && msg) {
    setTimeout(() => msg.delete().catch(() => {}), apagarEm * 1000);
  }
  return msg;
}

module.exports = {
  montarMensagemBoasVindas,
  containerBoasVindas,
  enviarBoasVindas,
};
