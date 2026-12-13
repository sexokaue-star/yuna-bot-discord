// Painéis Components V2 dos tickets — mesmo padrão do /pd, /autorole
// e /cblock: container sem accent, pontinhos •/◦, rodapé em -#.
// Três superfícies: configuração (/ticket, efêmero, só admin),
// painel público (canal escolhido, qualquer membro abre ticket) e
// mensagem inicial dentro do ticket (Fechar/Assumir/Reabrir/Excluir).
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
} = require('discord.js');
const { MAX_CARGOS_STAFF, getConfig, ticketsAbertosDoUsuario } = require('./store');
const { emojiText, emojiOption } = require('../../utils/emojis');

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function opcaoMenu(label, value, descricao, emoji) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label.slice(0, 100))
    .setValue(value)
    .setDescription(descricao.slice(0, 100));
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

// Emoji da categoria (unicode ou personalizado <:nome:id>) no formato
// que o select aceita; inválido/vazio vira undefined (sem emoji).
function emojiDaCategoria(emoji) {
  const texto = String(emoji ?? '').trim();
  if (!texto) return undefined;
  const personalizado = texto.match(/^<(a?):(\w+):(\d+)>$/);
  if (personalizado) {
    return { id: personalizado[3], name: personalizado[2], animated: personalizado[1] === 'a' };
  }
  if (/^\p{Extended_Pictographic}/u.test(texto)) return texto;
  return undefined;
}

function cabecalho(container, titulo, avatarUrl) {
  const texto = `## ${emojiText('msg')} ${titulo}`;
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

function botaoVoltar(userId, destino = 'hub') {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid(destino === 'categorias' ? 'btn_ticket_voltar_categorias' : 'btn_ticket_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

function listaCargos(ids) {
  return ids.length > 0 ? ids.map((id) => `<@&${id}>`).join(' ') : '`Nenhum`';
}

function linhasSistema(cfg) {
  const abertos = Object.values(cfg.tickets).filter((t) => t.status === 'aberto').length;
  return [
    '• **Informações sobre o sistema:**',
    `  ◦ **Status:** \`${cfg.enabled ? 'Ativado' : 'Desativado'}\``,
    `  ◦ **Canal do painel:** ${cfg.canalPainelId ? `<#${cfg.canalPainelId}>` : '`Não definido`'}`,
    `  ◦ **Categoria dos tickets:** ${cfg.categoriaDiscordId ? `<#${cfg.categoriaDiscordId}>` : '`Sem categoria`'}`,
    `  ◦ **Cargos da equipe:** ${listaCargos(cfg.cargosStaff)}`,
    `  ◦ **Limite por usuário:** \`${cfg.limitePorUsuario}\``,
    `  ◦ **Categorias de ticket:** \`${cfg.categorias.map((c) => c.nome).join(', ')}\``,
    `  ◦ **Transcrição:** ${cfg.canalTranscricaoId ? `<#${cfg.canalTranscricaoId}>` : '`Sem canal`'}${cfg.transcricaoDm ? ' + DM do dono' : ''}`,
    `  ◦ **Tickets abertos agora:** \`${abertos}\``,
  ];
}

// Hub de configuração do /ticket.
function containerTicketConfig(guild, userId, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, 'Tickets - Kurova', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Configurar tickets**',
    '  ◦ Ative o sistema, escolha onde o painel fica, quem atende e como os tickets funcionam. Utilize o **menu abaixo** para configurar.',
    '',
    ...linhasSistema(cfg),
    '-# A Kurova precisa da permissão Gerenciar Canais para criar os canais privados dos tickets.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_ticket_config', userId))
        .setPlaceholder('Selecione a opção desejada para configurar.')
        .addOptions(
          cfg.enabled
            ? opcaoMenu('Desativar', 'desativar', 'Desative a abertura de novos tickets.', 'ponto_vermelho')
            : opcaoMenu('Ativar', 'ativar', 'Ative a abertura de tickets.', 'ponto_verde'),
          opcaoMenu('Enviar painel', 'enviar-painel', 'Envie ou atualize o painel público no canal definido.', 'megafone'),
          opcaoMenu('Canal do painel', 'canal-painel', 'Canal onde o painel público fica.', 'canal'),
          opcaoMenu('Categoria dos tickets', 'categoria-discord', 'Categoria onde os canais de ticket nascem.', 'lista'),
          opcaoMenu('Cargos da equipe', 'cargos-staff', 'Cargos que veem e atendem os tickets.', 'escudo'),
          opcaoMenu('Categorias de ticket', 'categorias', 'Edite Suporte, Denúncia e as demais categorias.', 'formato'),
          opcaoMenu('Limite por usuário', 'limite', 'Quantos tickets abertos cada usuário pode ter.', 'alvo'),
          opcaoMenu('Textos', 'textos', 'Título, descrição do painel e mensagem do ticket.', 'msg'),
          opcaoMenu('Transcrição', 'transcricao', 'Canal e DM que recebem a transcrição ao fechar.', 'lista'),
        ),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

const VISTAS = {
  'canal-painel': {
    titulo: 'Canal do painel',
    atual: (cfg) => (cfg.canalPainelId ? `<#${cfg.canalPainelId}>` : '`Não definido`'),
    instrucao: 'Selecione no **menu abaixo** o canal do painel público. Depois use **Enviar painel** no menu principal. Deixar vazio remove o canal.',
    montarMenu: (cfg, userId) => {
      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(cid('menu_ticket_canal_painel', userId))
        .setPlaceholder('Selecione o canal do painel.')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setMinValues(0)
        .setMaxValues(1);
      if (cfg.canalPainelId) menu.setDefaultChannels([cfg.canalPainelId]);
      return menu;
    },
  },
  'categoria-discord': {
    titulo: 'Categoria dos tickets',
    atual: (cfg) => (cfg.categoriaDiscordId ? `<#${cfg.categoriaDiscordId}>` : '`Sem categoria`'),
    instrucao: 'Selecione no **menu abaixo** a categoria onde os canais de ticket nascem. Deixar vazio cria os tickets fora de categoria.',
    montarMenu: (cfg, userId) => {
      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(cid('menu_ticket_categoria_discord', userId))
        .setPlaceholder('Selecione a categoria dos tickets.')
        .addChannelTypes(ChannelType.GuildCategory)
        .setMinValues(0)
        .setMaxValues(1);
      if (cfg.categoriaDiscordId) menu.setDefaultChannels([cfg.categoriaDiscordId]);
      return menu;
    },
  },
  'cargos-staff': {
    titulo: 'Cargos da equipe',
    atual: (cfg) => listaCargos(cfg.cargosStaff),
    instrucao: 'Selecione no **menu abaixo** os cargos que veem e atendem todos os tickets. Administradores sempre atendem. Deixar vazio remove todos.',
    montarMenu: (cfg, userId) => new RoleSelectMenuBuilder()
      .setCustomId(cid('menu_ticket_cargos_staff', userId))
      .setPlaceholder('Selecione os cargos da equipe.')
      .setMinValues(0)
      .setMaxValues(MAX_CARGOS_STAFF)
      .setDefaultRoles(cfg.cargosStaff.slice(0, MAX_CARGOS_STAFF)),
  },
  limite: {
    titulo: 'Limite por usuário',
    atual: (cfg) => `\`${cfg.limitePorUsuario}\``,
    instrucao: 'Selecione no **menu abaixo** quantos tickets abertos cada usuário pode ter ao mesmo tempo.',
    montarMenu: (cfg, userId) => new StringSelectMenuBuilder()
      .setCustomId(cid('menu_ticket_limite', userId))
      .setPlaceholder('Selecione o limite.')
      .addOptions([1, 2, 3, 4, 5].map((n) => new StringSelectMenuOptionBuilder()
        .setLabel(`${n} ticket${n > 1 ? 's' : ''} por usuário`)
        .setValue(String(n))
        .setDefault(n === cfg.limitePorUsuario))),
  },
  textos: {
    titulo: 'Textos',
    atual: (cfg) => `\`${cfg.tituloPainel}\``,
    instrucao: 'Selecione no **menu abaixo** o texto para editar. Em todos eles, `{usuario}` vira a menção de quem abriu o ticket e `{servidor}` vira o nome do servidor.',
    montarMenu: (cfg, userId) => new StringSelectMenuBuilder()
      .setCustomId(cid('menu_ticket_textos', userId))
      .setPlaceholder('Selecione o texto para editar.')
      .addOptions(
        opcaoMenu('Título do painel', 'titulo', 'Título que aparece no painel público.', 'formato'),
        opcaoMenu('Descrição do painel', 'descricao', 'Texto abaixo do título do painel público.', 'msg'),
        opcaoMenu('Mensagem do ticket', 'boas-vindas', 'Primeira mensagem dentro do ticket aberto.', 'ola'),
      ),
  },
  transcricao: {
    titulo: 'Transcrição',
    atual: (cfg) => `${cfg.canalTranscricaoId ? `<#${cfg.canalTranscricaoId}>` : '`Sem canal`'}${cfg.transcricaoDm ? ' + DM do dono' : ''}`,
    instrucao: 'Ao fechar um ticket, a conversa vira um arquivo de texto. Selecione no **menu abaixo** o canal que recebe a transcrição (vazio desliga) e use o botão para ligar ou desligar o envio na DM de quem abriu.',
    montarMenu: (cfg, userId) => {
      const menu = new ChannelSelectMenuBuilder()
        .setCustomId(cid('menu_ticket_canal_transcricao', userId))
        .setPlaceholder('Selecione o canal da transcrição.')
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
        .setMinValues(0)
        .setMaxValues(1);
      if (cfg.canalTranscricaoId) menu.setDefaultChannels([cfg.canalTranscricaoId]);
      return menu;
    },
  },
};

function containerTicketVista(guild, userId, vista, avatarUrl = null) {
  const info = VISTAS[vista];
  if (!info) return containerTicketConfig(guild, userId, avatarUrl);
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, 'Tickets - Kurova', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${info.titulo}**`,
    `  ◦ **Atual:** ${info.atual(cfg)}`,
    `  ◦ ${info.instrucao}`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(new ActionRowBuilder().addComponents(info.montarMenu(cfg, userId)));
  if (vista === 'transcricao') {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(cid('btn_ticket_transcricao_dm', userId))
          .setLabel(cfg.transcricaoDm ? 'Desligar DM da transcrição' : 'Ligar DM da transcrição')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji(emojiOption('toggle')),
      ),
    );
  }
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

// Lista de categorias de ticket para editar.
function containerTicketCategorias(guild, userId, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, 'Tickets - Kurova', avatarUrl);
  const linhas = cfg.categorias.map((c) => `  ◦ ${c.emoji ? `${c.emoji} ` : ''}**${c.nome}**${c.descricao ? ` — ${c.descricao}` : ''}${c.cargoStaffId ? ` (equipe: <@&${c.cargoStaffId}>)` : ''}`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Categorias de ticket**',
    '  ◦ São as opções que o membro escolhe no painel público. Selecione uma no **menu abaixo** para editar, ou crie uma nova.',
    '',
    ...linhas,
    '-# Cada categoria pode ter um cargo de equipe próprio, além dos cargos gerais.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const opcoes = cfg.categorias.map((c) => {
    const opcao = new StringSelectMenuOptionBuilder()
      .setLabel(c.nome.slice(0, 100))
      .setValue(`editar:${c.id}`)
      .setDescription((c.descricao || 'Editar esta categoria').slice(0, 100));
    const emoji = emojiDaCategoria(c.emoji);
    if (emoji) opcao.setEmoji(emoji);
    return opcao;
  });
  opcoes.push(opcaoMenu('Nova categoria', 'nova', 'Crie uma categoria de ticket.', 'mais'));
  opcoes.push(opcaoMenu('Restaurar padrões', 'padroes', 'Volte para Suporte, Denúncia e Parceria.', 'atualizar'));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_ticket_categorias', userId))
        .setPlaceholder('Selecione a categoria para editar.')
        .addOptions(...opcoes.slice(0, 25)),
    ),
  );
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

// Edição de uma categoria: textos via modal, cargo via menu, excluir.
function containerTicketCategoria(guild, userId, categoriaId, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const categoria = cfg.categorias.find((c) => c.id === categoriaId);
  if (!categoria) return containerTicketCategorias(guild, userId, avatarUrl);
  const container = new ContainerBuilder();
  cabecalho(container, 'Tickets - Kurova', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **Categoria: ${categoria.emoji ? `${categoria.emoji} ` : ''}${categoria.nome}**`,
    `  ◦ **Descrição:** ${categoria.descricao ? `\`${categoria.descricao}\`` : '`Sem descrição`'}`,
    `  ◦ **Cargo de equipe da categoria:** ${categoria.cargoStaffId ? `<@&${categoria.cargoStaffId}>` : '`Nenhum (só os cargos gerais)`'}`,
    '  ◦ Edite nome, descrição e emoji no botão abaixo, ou defina o cargo de equipe desta categoria no menu.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const menuCargo = new RoleSelectMenuBuilder()
    .setCustomId(`menu_ticket_categoria_cargo:${categoria.id}:${userId}`)
    .setPlaceholder('Cargo de equipe desta categoria (vazio remove).')
    .setMinValues(0)
    .setMaxValues(1);
  if (categoria.cargoStaffId) menuCargo.setDefaultRoles([categoria.cargoStaffId]);
  container.addActionRowComponents(new ActionRowBuilder().addComponents(menuCargo));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_ticket_categoria_editar:${categoria.id}:${userId}`)
        .setLabel('Editar textos')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('formato')),
      new ButtonBuilder()
        .setCustomId(`btn_ticket_categoria_excluir:${categoria.id}:${userId}`)
        .setLabel('Excluir categoria')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('apagar')),
    ),
  );
  container.addActionRowComponents(botaoVoltar(userId, 'categorias'));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function aplicarPlaceholders(texto, { usuarioId = null, guildNome = '' } = {}) {
  return String(texto ?? '')
    .replaceAll('{usuario}', usuarioId ? `<@${usuarioId}>` : '{usuario}')
    .replaceAll('{servidor}', guildNome || '{servidor}');
}

// Painel público: qualquer membro escolhe a categoria e abre ticket.
// Sem executor no customId — o painel é permanente no canal.
function containerPainelPublico(guild, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, aplicarPlaceholders(cfg.tituloPainel, { guildNome: guild.name }), avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    aplicarPlaceholders(cfg.descricaoPainel, { guildNome: guild.name }),
  ));
  container.addSeparatorComponents(new SeparatorBuilder());
  const opcoes = cfg.categorias.map((c) => {
    const opcao = new StringSelectMenuOptionBuilder()
      .setLabel(c.nome.slice(0, 100))
      .setValue(c.id)
      .setDescription((c.descricao || `Abrir ticket de ${c.nome}`).slice(0, 100));
    const emoji = emojiDaCategoria(c.emoji);
    if (emoji) opcao.setEmoji(emoji);
    return opcao;
  });
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_ticket_abrir')
        .setPlaceholder('Escolha uma categoria para abrir seu ticket.')
        .addOptions(...opcoes.slice(0, 25)),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `-# ${guild.name} • Limite de ${cfg.limitePorUsuario} ticket${cfg.limitePorUsuario > 1 ? 's' : ''} aberto${cfg.limitePorUsuario > 1 ? 's' : ''} por usuário`,
  ));
  return container;
}

// Mensagem inicial dentro do ticket. Botões sem executor: quem pode
// clicar é decidido pelo estado gravado (dono/staff), então funciona
// depois de restart.
function containerTicketAberto(guild, ticket, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, `Ticket #${ticket.numero} - ${ticket.categoriaNome}`, avatarUrl);
  const linhas = [
    aplicarPlaceholders(cfg.mensagemBoasVindas, { usuarioId: ticket.donoId, guildNome: guild.name }),
    '',
    `• **Aberto por:** <@${ticket.donoId}>`,
    `• **Categoria:** \`${ticket.categoriaNome}\``,
    `• **Status:** \`${ticket.status === 'fechado' ? 'Fechado' : 'Aberto'}\``,
  ];
  if (ticket.assumidoPor) linhas.push(`• **Assumido por:** <@${ticket.assumidoPor}>`);
  if (ticket.status === 'fechado') {
    linhas.push(`• **Fechado por:** ${ticket.fechadoPor ? `<@${ticket.fechadoPor}>` : '`—`'}`);
    if (ticket.motivoFechamento) linhas.push(`• **Motivo:** ${ticket.motivoFechamento}`);
    linhas.push('-# A transcrição foi gerada. A equipe pode reabrir ou excluir este canal.');
  } else {
    linhas.push('-# Use Fechar quando o atendimento terminar. A equipe pode assumir o ticket.');
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const botoes = ticket.status === 'fechado'
    ? [
      new ButtonBuilder()
        .setCustomId('btn_ticket_reabrir')
        .setLabel('Reabrir')
        .setStyle(ButtonStyle.Success)
        .setEmoji(emojiOption('cadeado_aberto')),
      new ButtonBuilder()
        .setCustomId('btn_ticket_excluir')
        .setLabel('Excluir canal')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('apagar')),
    ]
    : [
      new ButtonBuilder()
        .setCustomId('btn_ticket_fechar')
        .setLabel('Fechar')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('cadeado')),
      new ButtonBuilder()
        .setCustomId('btn_ticket_assumir')
        .setLabel(ticket.assumidoPor ? 'Assumido' : 'Assumir')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('escudo'))
        .setDisabled(!!ticket.assumidoPor),
    ];
  container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

// Confirmação efêmera de fechamento/exclusão.
function containerConfirmar(acao, ticket) {
  const fechar = acao === 'fechar';
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `## ${emojiText('aviso')} ${fechar ? 'Fechar' : 'Excluir'} ticket #${ticket.numero}?`,
    fechar
      ? 'A conversa vira transcrição, quem abriu perde o acesso ao canal e a equipe pode reabrir ou excluir depois.'
      : 'O canal do ticket será apagado para sempre. A transcrição já foi gerada ao fechar.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const botoes = [
    new ButtonBuilder()
      .setCustomId(fechar ? 'btn_ticket_fechar_confirmar' : 'btn_ticket_excluir_confirmar')
      .setLabel(fechar ? 'Fechar ticket' : 'Excluir canal')
      .setStyle(ButtonStyle.Danger),
  ];
  if (fechar) {
    botoes.push(new ButtonBuilder()
      .setCustomId('btn_ticket_fechar_motivo')
      .setLabel('Fechar com motivo')
      .setStyle(ButtonStyle.Secondary));
  }
  botoes.push(new ButtonBuilder()
    .setCustomId('btn_ticket_cancelar')
    .setLabel('Cancelar')
    .setStyle(ButtonStyle.Secondary));
  container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  return container;
}

module.exports = {
  emojiDaCategoria,
  aplicarPlaceholders,
  containerTicketConfig,
  containerTicketVista,
  containerTicketCategorias,
  containerTicketCategoria,
  containerPainelPublico,
  containerTicketAberto,
  containerConfirmar,
  ticketsAbertosDoUsuario,
};
