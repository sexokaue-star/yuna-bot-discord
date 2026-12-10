// Componentes V2 do painel de boas-vindas (só quem usou o comando vê).
// Container sem cor de destaque, com select menu para configurar tudo.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { getWelcomeChannelId, getWelcomeMessage, isWelcomeEnabled, getWelcomeFormato, getWelcomeApagarEm } = require('../database/config');
const { emojiText, emojiOption } = require('./emojis');

const NOME_FORMATO = { container: 'Container', embed: 'Embed', texto: 'Texto simples' };
const NOME_APAGAR = { 0: 'Nunca', 10: '10 segundos', 30: '30 segundos', 60: '1 minuto', 300: '5 minutos' };

function montarMensagemBoasVindas(member) {
  const texto = getWelcomeMessage(member.guild.id);
  return texto
    .replaceAll('{usuario}', `<@${member.id}>`)
    .replaceAll('{nome}', member.user.username)
    .replaceAll('{servidor}', member.guild.name)
    .replaceAll('{membros}', String(member.guild.memberCount))
    .replaceAll('👋', emojiText('ola'));
}

// Painel de configuração (efêmero — só quem deu o comando vê)
function containerConfigBoasVindas(guild) {
  const canalId = getWelcomeChannelId(guild.id);
  const canal = canalId ? `<#${canalId}>` : 'não definido';
  const ligado = isWelcomeEnabled(guild.id);
  const status = ligado ? 'Ligado' : 'Desligado';
  const emojiStatus = emojiText(ligado ? 'status_on' : 'status_off');
  const mensagem = getWelcomeMessage(guild.id);
  const icone = guild.iconURL({ size: 128 });
  const container = new ContainerBuilder();

  if (icone) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${emojiText('ola')} Boas-vindas`),
          new TextDisplayBuilder().setContent('Configure as boas-vindas deste servidor.'),
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone)),
    );
  } else {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${emojiText('ola')} Boas-vindas`),
      new TextDisplayBuilder().setContent('Configure as boas-vindas deste servidor.'),
    );
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Status:** ${emojiStatus} ${status}\n**Canal:** ${emojiText('canal')} ${canal}\n**Formato:** ${emojiText('formato')} ${NOME_FORMATO[getWelcomeFormato(guild.id)]}\n**Apagar após:** ${emojiText('apagar')} ${NOME_APAGAR[getWelcomeApagarEm(guild.id)] ?? 'Nunca'}\n**Mensagem:** ${emojiText('msg')}\n${mensagem}`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_config_boasvindas')
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel('Canal')
            .setValue('canal')
            .setDescription('Escolher onde a Yuna dá boas-vindas')
            .setEmoji(emojiOption('canal')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Mensagem')
            .setValue('mensagem')
            .setDescription('Escrever a mensagem de boas-vindas')
            .setEmoji(emojiOption('msg')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Formato')
            .setValue('formato')
            .setDescription('Container, embed ou texto simples')
            .setEmoji(emojiOption('formato')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Apagar depois')
            .setValue('apagar')
            .setDescription('Apagar a mensagem depois de um tempo')
            .setEmoji(emojiOption('apagar')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Ligar / Desligar')
            .setValue('toggle')
            .setDescription('Ativar ou desativar as boas-vindas')
            .setEmoji(emojiOption('toggle')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Testar')
            .setValue('testar')
            .setDescription('Enviar uma prévia no canal configurado')
            .setEmoji(emojiOption('testar')),
        ),
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      '-# Na mensagem você pode usar: {usuario} {nome} {servidor} {membros}',
    ),
  );
  return container;
}

// Tela para escolher o canal
function containerEscolherCanal() {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('canal')} Escolher canal`),
    new TextDisplayBuilder().setContent('Seleciona abaixo o canal onde a Yuna vai dar boas-vindas.'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('select_canal_boasvindas')
        .setPlaceholder('Escolha um canal de texto')
        .addChannelTypes(ChannelType.GuildText),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('voltar_config_boasvindas')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    ),
  );
  return container;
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

// Tela para escolher o formato da mensagem
function containerEscolherFormato(guild) {
  const atual = getWelcomeFormato(guild.id);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('formato')} Formato da mensagem`),
    new TextDisplayBuilder().setContent('Como a mensagem de boas-vindas vai aparecer no canal?'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('select_formato_boasvindas')
        .setPlaceholder('Escolha um formato')
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel('Container')
            .setValue('container')
            .setDescription('Caixinha moderna do Components V2')
            .setEmoji(emojiOption('caixa'))
            .setDefault(atual === 'container'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Embed')
            .setValue('embed')
            .setDescription('Embed clássico do Discord')
            .setEmoji(emojiOption('quadro'))
            .setDefault(atual === 'embed'),
          new StringSelectMenuOptionBuilder()
            .setLabel('Texto simples')
            .setValue('texto')
            .setDescription('Só o texto, sem caixinha nem embed')
            .setEmoji(emojiOption('msg'))
            .setDefault(atual === 'texto'),
        ),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('voltar_config_boasvindas')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    ),
  );
  return container;
}

// Tela para escolher se apaga a mensagem depois de um tempo
function containerEscolherApagar(guild) {
  const atual = getWelcomeApagarEm(guild.id);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('apagar')} Apagar depois`),
    new TextDisplayBuilder().setContent('A mensagem de boas-vindas some sozinha depois de um tempo?'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('select_apagar_boasvindas')
        .setPlaceholder('Escolha quando apagar')
        .addOptions(
          Object.entries(NOME_APAGAR).map(([segundos, nome]) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(nome === 'Nunca' ? 'Nunca apagar' : `Apagar após ${nome.toLowerCase()}`)
              .setValue(segundos)
              .setDescription(nome === 'Nunca' ? 'A mensagem fica no canal' : `Some após ${nome.toLowerCase()}`)
              .setEmoji(emojiOption(nome === 'Nunca' ? 'alfinete' : 'apagar'))
              .setDefault(Number(segundos) === atual),
          ),
    ),
  ));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('voltar_config_boasvindas')
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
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
  containerConfigBoasVindas,
  containerEscolherCanal,
  containerBoasVindas,
  containerEscolherFormato,
  containerEscolherApagar,
  enviarBoasVindas,
};
