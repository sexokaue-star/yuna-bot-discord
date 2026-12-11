// Painel Components V2 do /cblock — mesmo padrão do /autorole:
// container sem accent, pontinhos •/◦, marcações e rodapé em -#.
// Dados em data/config.json, chave cblock por guildId (backup GitHub
// já existente via database/config.js).
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelSelectMenuBuilder,
  ChannelType,
  ContainerBuilder,
  RoleSelectMenuBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  UserSelectMenuBuilder,
} = require('discord.js');
const { getCblock } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');

const MAX_ITENS_CBLOCK = 25;

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function opcaoMenu(label, value, descricao, emoji) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label)
    .setValue(value)
    .setDescription(descricao);
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('cadeado')} Bloqueio de comandos - Kurova`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
}

function listaTexto(ids, formatar, vazio) {
  return ids.length > 0 ? ids.map(formatar).join(' ') : `\`${vazio}\``;
}

function textoPainel(guild) {
  const cfg = getCblock(guild.id);
  return [
    '• **Bem-vindo(a) ao sistema de bloqueio de comandos da Kurova!**',
    '  ◦ Com o sistema ativado, os comandos só funcionam nos **canais permitidos** ou dentro das **categorias permitidas**. Utilize o **menu abaixo** para configurar.',
    '',
    '• **Informações sobre o sistema:**',
    `  ◦ **Status:** \`${cfg.enabled ? 'Ativado' : 'Desativado'}\``,
    `  ◦ **Canais permitidos:** ${listaTexto(cfg.channelIds, (id) => `<#${id}>`, 'Nada definido')}`,
    `  ◦ **Categorias permitidas:** ${listaTexto(cfg.categoryIds, (id) => `<#${id}>`, 'Nada definido')}`,
    `  ◦ **Cargos que ignoram:** ${listaTexto(cfg.roleIds, (id) => `<@&${id}>`, 'Nenhum')}`,
    `  ◦ **Membros que ignoram:** ${listaTexto(cfg.memberIds, (id) => `<@${id}>`, 'Nenhum')}`,
    '-# Administradores e o dono da Kurova usam comandos em qualquer canal. /cblock e /config sempre funcionam.',
  ].join('\n');
}

function containerCblock(guild, userId, avatarUrl = null) {
  const cfg = getCblock(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoPainel(guild)));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cblock', userId))
        .setPlaceholder('Selecione a opção desejada para configurar.')
        .addOptions(
          cfg.enabled
            ? opcaoMenu('Desativar', 'desativar', 'Desative o sistema de bloqueio de comandos.', 'ponto_vermelho')
            : opcaoMenu('Ativar', 'ativar', 'Ative o sistema de bloqueio de comandos.', 'ponto_verde'),
          opcaoMenu('Canais permitidos', 'canais', 'Canais onde os comandos podem ser usados.', 'canal'),
          opcaoMenu('Categorias permitidas', 'categorias', 'Categorias onde os comandos podem ser usados.', 'lista'),
          opcaoMenu('Cargos que ignoram', 'cargos', 'Cargos que podem usar comandos em qualquer canal.', 'escudo'),
          opcaoMenu('Membros que ignoram', 'membros', 'Membros que podem usar comandos em qualquer canal.', 'usuario'),
          opcaoMenu('Limpar tudo', 'limpar', 'Apague todas as configurações do bloqueio.', 'apagar'),
        ),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function botaoVoltar(userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid('btn_cblock_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

const VISTAS = {
  canais: {
    titulo: 'Canais permitidos',
    campo: 'channelIds',
    formatar: (id) => `<#${id}>`,
    vazio: 'Nada definido',
    instrucao: 'Selecione no **menu abaixo** os canais onde os comandos podem ser usados. Deixar vazio remove todos.',
    placeholder: 'Selecione os canais permitidos.',
    montarMenu: (cfg, userId) => new ChannelSelectMenuBuilder()
      .setCustomId(cid('menu_cblock_canais', userId))
      .setPlaceholder('Selecione os canais permitidos.')
      .addChannelTypes(
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement,
        ChannelType.GuildVoice,
        ChannelType.GuildStageVoice,
        ChannelType.GuildForum,
      )
      .setMinValues(0)
      .setMaxValues(MAX_ITENS_CBLOCK)
      .setDefaultChannels(cfg.channelIds.slice(0, MAX_ITENS_CBLOCK)),
  },
  categorias: {
    titulo: 'Categorias permitidas',
    campo: 'categoryIds',
    formatar: (id) => `<#${id}>`,
    vazio: 'Nada definido',
    instrucao: 'Selecione no **menu abaixo** as categorias onde os comandos podem ser usados. Deixar vazio remove todas.',
    placeholder: 'Selecione as categorias permitidas.',
    montarMenu: (cfg, userId) => new ChannelSelectMenuBuilder()
      .setCustomId(cid('menu_cblock_categorias', userId))
      .setPlaceholder('Selecione as categorias permitidas.')
      .addChannelTypes(ChannelType.GuildCategory)
      .setMinValues(0)
      .setMaxValues(MAX_ITENS_CBLOCK)
      .setDefaultChannels(cfg.categoryIds.slice(0, MAX_ITENS_CBLOCK)),
  },
  cargos: {
    titulo: 'Cargos que ignoram',
    campo: 'roleIds',
    formatar: (id) => `<@&${id}>`,
    vazio: 'Nenhum',
    instrucao: 'Selecione no **menu abaixo** os cargos que podem usar comandos em qualquer canal. Deixar vazio remove todos.',
    placeholder: 'Selecione os cargos que ignoram.',
    montarMenu: (cfg, userId) => new RoleSelectMenuBuilder()
      .setCustomId(cid('menu_cblock_cargos', userId))
      .setPlaceholder('Selecione os cargos que ignoram.')
      .setMinValues(0)
      .setMaxValues(MAX_ITENS_CBLOCK)
      .setDefaultRoles(cfg.roleIds.slice(0, MAX_ITENS_CBLOCK)),
  },
  membros: {
    titulo: 'Membros que ignoram',
    campo: 'memberIds',
    formatar: (id) => `<@${id}>`,
    vazio: 'Nenhum',
    instrucao: 'Selecione no **menu abaixo** os membros que podem usar comandos em qualquer canal. Deixar vazio remove todos.',
    placeholder: 'Selecione os membros que ignoram.',
    montarMenu: (cfg, userId) => new UserSelectMenuBuilder()
      .setCustomId(cid('menu_cblock_membros', userId))
      .setPlaceholder('Selecione os membros que ignoram.')
      .setMinValues(0)
      .setMaxValues(MAX_ITENS_CBLOCK)
      .setDefaultUsers(cfg.memberIds.slice(0, MAX_ITENS_CBLOCK)),
  },
};

function containerCblockVista(guild, userId, vista, avatarUrl = null) {
  const info = VISTAS[vista];
  if (!info) return containerCblock(guild, userId, avatarUrl);
  const cfg = getCblock(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${info.titulo}**`,
    `  ◦ **Atual:** ${listaTexto(cfg[info.campo], info.formatar, info.vazio)}`,
    `  ◦ ${info.instrucao}`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(new ActionRowBuilder().addComponents(info.montarMenu(cfg, userId)));
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function containerCblockLimpar(guild, userId, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Limpar tudo**',
    '  ◦ Isso desativa o sistema e apaga canais, categorias, cargos e membros configurados.',
    '-# A ação não pode ser desfeita.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_cblock_limpar_confirmar', userId))
        .setLabel('Sim, limpar tudo')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('apagar')),
      new ButtonBuilder()
        .setCustomId(cid('btn_cblock_voltar', userId))
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

module.exports = {
  MAX_ITENS_CBLOCK,
  VISTAS,
  containerCblock,
  containerCblockVista,
  containerCblockLimpar,
  textoPainel,
};
