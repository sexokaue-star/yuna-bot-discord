// Painéis do /painel: hub de configuração (efêmero, só admin) e as
// mensagens formatadas que a Kurova envia nos canais (boas-vindas,
// regras, novidades) com banner próprio, container sem accent,
// emojis da Kurova e botões úteis. O template de suporte reaproveita
// o painel público de tickets (ver events/painelInteractions.js).
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { TEMPLATES, IDS_TEMPLATES, getConfig } = require('./store');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { gerarBannerKurova } = require('../../utils/bannerKurova');

const NOME_BANNER_PAINEL = 'kurova-painel.png';

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function cabecalho(container, titulo, avatarUrl) {
  const texto = `## ${emojiText('quadro')} ${titulo}`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
}

function botaoVoltar(userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid('btn_painel_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

// Hub do /painel: lista os templates e o estado de cada um.
function containerPainelHub(guild, userId, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, 'Painéis - Kurova', avatarUrl);
  const linhas = IDS_TEMPLATES.map((id) => {
    const def = TEMPLATES[id];
    const t = cfg.templates[id];
    const estado = t.mensagemId && t.canalId
      ? `enviado em <#${t.canalId}>`
      : '`ainda não enviado`';
    return `  ◦ ${emojiText(def.emoji)} **${def.nome}** — ${estado}`;
  });
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Mensagens do servidor**',
    '  ◦ A Kurova envia mensagens formatadas, com banner e botões, nos canais que você escolher. Selecione um modelo no **menu abaixo** para editar os textos, escolher o canal e enviar ou atualizar.',
    '',
    ...linhas,
    '-# Reenviar atualiza a mesma mensagem, sem duplicar no canal.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_painel_templates', userId))
        .setPlaceholder('Selecione a mensagem para configurar.')
        .addOptions(IDS_TEMPLATES.map((id) => new StringSelectMenuOptionBuilder()
          .setLabel(TEMPLATES[id].nome)
          .setValue(id)
          .setDescription(TEMPLATES[id].descricao.slice(0, 100))
          .setEmoji(emojiOption(TEMPLATES[id].emoji)))),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

// Configuração de um template: canal, textos e enviar/atualizar.
function containerPainelTemplate(guild, userId, templateId, avatarUrl = null) {
  const def = TEMPLATES[templateId];
  if (!def) return containerPainelHub(guild, userId, avatarUrl);
  const t = getConfig(guild.id).templates[templateId];
  const container = new ContainerBuilder();
  cabecalho(container, 'Painéis - Kurova', avatarUrl);
  const linhas = [
    `• **${def.nome}**`,
    `  ◦ **Canal:** ${t.canalId ? `<#${t.canalId}>` : '`Não definido`'}`,
    `  ◦ **Mensagem:** ${t.mensagemId ? '`Enviada (reenviar atualiza)`' : '`Ainda não enviada`'}`,
  ];
  if (templateId === 'suporte') {
    linhas.push('  ◦ Este painel é o **painel de tickets**: banner, categorias e textos são configurados no `/ticket`. Aqui você só escolhe o canal e envia.');
  } else {
    linhas.push(`  ◦ **Título:** \`${t.titulo}\``);
    linhas.push('  ◦ Edite título e texto no botão abaixo, escolha o canal no menu e envie. `{servidor}` vira o nome do servidor.');
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const menuCanal = new ChannelSelectMenuBuilder()
    .setCustomId(`menu_painel_canal:${templateId}:${userId}`)
    .setPlaceholder('Selecione o canal desta mensagem.')
    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    .setMinValues(0)
    .setMaxValues(1);
  if (t.canalId) menuCanal.setDefaultChannels([t.canalId]);
  container.addActionRowComponents(new ActionRowBuilder().addComponents(menuCanal));
  const botoes = [
    new ButtonBuilder()
      .setCustomId(`btn_painel_enviar:${templateId}:${userId}`)
      .setLabel(t.mensagemId ? 'Atualizar mensagem' : 'Enviar mensagem')
      .setStyle(ButtonStyle.Primary)
      .setEmoji(emojiOption('megafone')),
  ];
  if (templateId !== 'suporte') {
    botoes.push(new ButtonBuilder()
      .setCustomId(`btn_painel_editar:${templateId}:${userId}`)
      .setLabel('Editar textos')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('formato')));
    botoes.push(new ButtonBuilder()
      .setCustomId(`btn_painel_padrao:${templateId}:${userId}`)
      .setLabel('Restaurar padrão')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('atualizar')));
  }
  container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function aplicarPlaceholders(texto, guildNome) {
  return String(texto ?? '').replaceAll('{servidor}', guildNome || '{servidor}');
}

// Acha o canal de outro template (configurado) ou pelo nome, para os
// botões de link apontarem para o lugar certo do servidor.
function canalDoTemplate(guild, templateId, trechoNome) {
  const configurado = getConfig(guild.id).templates[templateId]?.canalId;
  if (configurado) return configurado;
  const cache = guild.channels?.cache;
  if (!cache || typeof cache.find !== 'function') return null;
  const achado = cache.find((c) => typeof c.name === 'string'
    && c.name.toLowerCase().includes(trechoNome)
    && (c.type === ChannelType.GuildText || c.type === undefined));
  return achado?.id ?? null;
}

function botaoLink(label, url, emoji) {
  const botao = new ButtonBuilder()
    .setLabel(label)
    .setStyle(ButtonStyle.Link)
    .setURL(url);
  if (emoji) botao.setEmoji(emojiOption(emoji));
  return botao;
}

function linkCanal(guild, canalId) {
  return `https://discord.com/channels/${guild.id}/${canalId}`;
}

// Botões úteis de cada template (links internos e convite do bot).
function botoesDoTemplate(guild, templateId, clientId) {
  const botoes = [];
  if (templateId === 'boas-vindas') {
    const regras = canalDoTemplate(guild, 'regras', 'regras');
    const suporte = canalDoTemplate(guild, 'suporte', 'suporte');
    if (regras) botoes.push(botaoLink('Ver as regras', linkCanal(guild, regras), 'historia'));
    if (suporte) botoes.push(botaoLink('Pedir ajuda', linkCanal(guild, suporte), 'msg'));
  }
  if (templateId === 'regras') {
    const suporte = canalDoTemplate(guild, 'suporte', 'suporte');
    if (suporte) botoes.push(botaoLink('Falar com a equipe', linkCanal(guild, suporte), 'escudo'));
  }
  if (templateId === 'novidades' && clientId) {
    botoes.push(botaoLink(
      'Adicionar a Kurova',
      `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=2147871830&scope=bot%20applications.commands`,
      'coracao',
    ));
    const suporte = canalDoTemplate(guild, 'suporte', 'suporte');
    if (suporte) botoes.push(botaoLink('Suporte', linkCanal(guild, suporte), 'msg'));
  }
  return botoes;
}

// Container da mensagem formatada (boas-vindas/regras/novidades).
function containerMensagemTemplate(guild, templateId, { comBanner = true, clientId = null } = {}) {
  const def = TEMPLATES[templateId];
  const t = getConfig(guild.id).templates[templateId];
  const container = new ContainerBuilder();
  if (comBanner) {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(`attachment://${NOME_BANNER_PAINEL}`),
      ),
    );
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `## ${emojiText(def.emoji)} ${aplicarPlaceholders(t.titulo, guild.name)}`,
    '',
    aplicarPlaceholders(t.texto, guild.name),
  ].join('\n')));
  const botoes = botoesDoTemplate(guild, templateId, clientId);
  if (botoes.length > 0) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes.slice(0, 5)));
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `-# ${emojiText('coracao')} ${guild.name} • Kurova`,
  ));
  return container;
}

// Payload completo (container + banner anexado) para enviar/editar.
async function payloadMensagemTemplate(guild, templateId, clientId = null) {
  const def = TEMPLATES[templateId];
  const t = getConfig(guild.id).templates[templateId];
  const banner = await gerarBannerKurova({
    titulo: aplicarPlaceholders(t.titulo, guild.name),
    subtitulo: def.subtituloBanner,
    rodape: guild.name,
  });
  return {
    components: [containerMensagemTemplate(guild, templateId, { comBanner: !!banner, clientId })],
    files: banner ? [new AttachmentBuilder(banner, { name: NOME_BANNER_PAINEL })] : [],
    attachments: [],
  };
}

module.exports = {
  NOME_BANNER_PAINEL,
  containerPainelHub,
  containerPainelTemplate,
  containerMensagemTemplate,
  payloadMensagemTemplate,
  botoesDoTemplate,
  canalDoTemplate,
};
