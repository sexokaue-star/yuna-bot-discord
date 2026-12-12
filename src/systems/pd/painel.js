// Painel Components V2 do /pd — mesmo padrão do /autorole e do
// /cblock: container sem accent, pontinhos •/◦, marcações e rodapé
// em -#. Todo mundo vê o painel; adicionar exige permissão e
// configurar exige administrador (recusas no handler).
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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
const { MAX_PERMISSOES, getConfig, obterPd } = require('./store');
const { emojiText, emojiOption } = require('../../utils/emojis');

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
  const titulo = `## ${emojiText('coracao')} PD/Lady - Kurova`;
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

function linhasSistema(cfg) {
  return [
    '• **Informações sobre o sistema:**',
    `  ◦ **Status:** \`${cfg.enabled ? 'Ativado' : 'Desativado'}\``,
    `  ◦ **Cargo do PD:** ${cfg.cargoId ? `<@&${cfg.cargoId}>` : '`Não definido`'}`,
    `  ◦ **Cargos com permissão:** ${listaTexto(cfg.cargosPermissao, (id) => `<@&${id}>`, 'Nenhum')}`,
    `  ◦ **Membros com permissão:** ${listaTexto(cfg.membrosPermissao, (id) => `<@${id}>`, 'Nenhum')}`,
  ];
}

function textoPainel(guild, userId) {
  const cfg = getConfig(guild.id);
  const meuPd = obterPd(guild.id, userId);
  return [
    '• **Bem-vindo(a) ao sistema de PD/Lady da Kurova!**',
    '  ◦ Quem tem permissão escolhe **1 PD** e ele recebe o cargo configurado. Utilize o **menu abaixo** para adicionar o teu PD ou configurar o sistema.',
    '',
    ...linhasSistema(cfg),
    `  ◦ **Teu PD atual:** ${meuPd ? `<@${meuPd.pdId}>` : '`Nenhum`'}`,
    '-# Administradores sempre podem adicionar um PD. Desativar não tira cargos já dados, só bloqueia mudanças.',
  ].join('\n');
}

function containerPd(guild, userId, avatarUrl = null) {
  const meuPd = obterPd(guild.id, userId);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoPainel(guild, userId)));
  container.addSeparatorComponents(new SeparatorBuilder());
  const opcoes = [
    meuPd
      ? opcaoMenu('Trocar PD', 'adicionar', 'Troque quem é o teu PD.', 'coracao')
      : opcaoMenu('Adicionar PD', 'adicionar', 'Escolha quem vai ser o teu PD.', 'coracao'),
  ];
  if (meuPd) opcoes.push(opcaoMenu('Remover PD', 'remover', 'Remova o teu PD e o cargo dele.', 'apagar'));
  opcoes.push(opcaoMenu('Configurar', 'configurar', 'Ative o sistema e defina cargo e permissões.', 'engrenagem'));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_pd', userId))
        .setPlaceholder('Selecione a opção desejada.')
        .addOptions(...opcoes),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function botaoVoltar(userId, paraConfig = false) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid(paraConfig ? 'btn_pd_voltar_config' : 'btn_pd_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

function containerPdAdicionar(guild, userId, avatarUrl = null) {
  const meuPd = obterPd(guild.id, userId);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    meuPd ? '• **Trocar PD**' : '• **Adicionar PD**',
    `  ◦ **Teu PD atual:** ${meuPd ? `<@${meuPd.pdId}>` : '`Nenhum`'}`,
    meuPd
      ? '  ◦ Selecione no **menu abaixo** quem vai ser o teu novo PD. O cargo sai do PD anterior e vai para o novo.'
      : '  ◦ Selecione no **menu abaixo** quem vai ser o teu PD. Ele recebe o cargo configurado na hora.',
    '-# O PD não pode ser um bot nem você mesmo.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId(cid('menu_pd_adicionar', userId))
        .setPlaceholder('Selecione o teu PD.')
        .setMinValues(1)
        .setMaxValues(1),
    ),
  );
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function containerPdConfig(guild, userId, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Configurar PD/Lady**',
    '  ◦ Ative o sistema, defina o cargo que o PD recebe e quem pode adicionar um PD. Utilize o **menu abaixo** para configurar.',
    '',
    ...linhasSistema(cfg),
    '-# A Kurova precisa da permissão Gerenciar Cargos e o cargo dela precisa estar acima do cargo do PD.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_pd_config', userId))
        .setPlaceholder('Selecione a opção desejada para configurar.')
        .addOptions(
          cfg.enabled
            ? opcaoMenu('Desativar', 'desativar', 'Desative o sistema de PD/Lady.', 'ponto_vermelho')
            : opcaoMenu('Ativar', 'ativar', 'Ative o sistema de PD/Lady.', 'ponto_verde'),
          opcaoMenu('Cargo do PD', 'cargo', 'Cargo que o PD recebe ao ser adicionado.', 'coracao'),
          opcaoMenu('Cargos com permissão', 'cargos-permissao', 'Cargos que podem adicionar um PD.', 'escudo'),
          opcaoMenu('Membros com permissão', 'membros-permissao', 'Membros que podem adicionar um PD.', 'usuario'),
        ),
    ),
  );
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

const VISTAS_CONFIG = {
  cargo: {
    titulo: 'Cargo do PD',
    atual: (cfg) => (cfg.cargoId ? `<@&${cfg.cargoId}>` : '`Não definido`'),
    instrucao: 'Selecione no **menu abaixo** o cargo que o PD recebe. Deixar vazio remove o cargo configurado.',
    montarMenu: (cfg, userId) => {
      const menu = new RoleSelectMenuBuilder()
        .setCustomId(cid('menu_pd_cargo', userId))
        .setPlaceholder('Selecione o cargo do PD.')
        .setMinValues(0)
        .setMaxValues(1);
      if (cfg.cargoId) menu.setDefaultRoles([cfg.cargoId]);
      return menu;
    },
  },
  'cargos-permissao': {
    titulo: 'Cargos com permissão',
    atual: (cfg) => listaTexto(cfg.cargosPermissao, (id) => `<@&${id}>`, 'Nenhum'),
    instrucao: 'Selecione no **menu abaixo** os cargos que podem adicionar um PD. Deixar vazio remove todos.',
    montarMenu: (cfg, userId) => new RoleSelectMenuBuilder()
      .setCustomId(cid('menu_pd_cargos_perm', userId))
      .setPlaceholder('Selecione os cargos com permissão.')
      .setMinValues(0)
      .setMaxValues(MAX_PERMISSOES)
      .setDefaultRoles(cfg.cargosPermissao.slice(0, MAX_PERMISSOES)),
  },
  'membros-permissao': {
    titulo: 'Membros com permissão',
    atual: (cfg) => listaTexto(cfg.membrosPermissao, (id) => `<@${id}>`, 'Nenhum'),
    instrucao: 'Selecione no **menu abaixo** os membros que podem adicionar um PD. Deixar vazio remove todos.',
    montarMenu: (cfg, userId) => new UserSelectMenuBuilder()
      .setCustomId(cid('menu_pd_membros_perm', userId))
      .setPlaceholder('Selecione os membros com permissão.')
      .setMinValues(0)
      .setMaxValues(MAX_PERMISSOES)
      .setDefaultUsers(cfg.membrosPermissao.slice(0, MAX_PERMISSOES)),
  },
};

function containerPdConfigVista(guild, userId, vista, avatarUrl = null) {
  const info = VISTAS_CONFIG[vista];
  if (!info) return containerPdConfig(guild, userId, avatarUrl);
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${info.titulo}**`,
    `  ◦ **Atual:** ${info.atual(cfg)}`,
    `  ◦ ${info.instrucao}`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(new ActionRowBuilder().addComponents(info.montarMenu(cfg, userId)));
  container.addActionRowComponents(botaoVoltar(userId, true));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

module.exports = {
  containerPd,
  containerPdAdicionar,
  containerPdConfig,
  containerPdConfigVista,
  textoPainel,
};
