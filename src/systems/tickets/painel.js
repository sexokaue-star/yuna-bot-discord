// Painéis Components V2 dos tickets — configuração no padrão do
// /pd, /autorole e /cblock (container sem accent, pontinhos •/◦,
// rodapé em -#); painel público e mensagem inicial do ticket no
// visual premium de bot grande: banner próprio da Kurova gerado por
// código (utils/bannerKurova), um botão por categoria (com emoji e
// estilo configuráveis) e textos caprichados. Quem envia/edita essas
// duas mensagens usa payloadPainelPublico()/payloadTicketAberto(),
// que anexam o banner — o container sozinho referencia o anexo.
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
  RoleSelectMenuBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { ESTILOS_BOTAO, MAX_CARGOS_STAFF, getConfig, ticketsAbertosDoUsuario } = require('./store');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { gerarBannerKurova } = require('../../utils/bannerKurova');

const NOME_BANNER_TICKET = 'kurova-atendimento.png';
const ESTILO_PARA_BUTTON = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger,
};
const ROTULO_ESTILO = {
  primary: 'Azul (destaque)',
  secondary: 'Cinza (padrão)',
  success: 'Verde',
  danger: 'Vermelho',
};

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
    `  ◦ **Cor do botão no painel:** \`${ROTULO_ESTILO[categoria.estilo] ?? ROTULO_ESTILO.secondary}\``,
    '  ◦ Edite nome, descrição e emoji no botão abaixo, defina o cargo de equipe e a cor do botão nos menus.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const menuEstilo = new StringSelectMenuBuilder()
    .setCustomId(`menu_ticket_categoria_estilo:${categoria.id}:${userId}`)
    .setPlaceholder('Cor do botão desta categoria no painel.')
    .addOptions(ESTILOS_BOTAO.map((estilo) => new StringSelectMenuOptionBuilder()
      .setLabel(ROTULO_ESTILO[estilo])
      .setValue(estilo)
      .setDescription(`Botão ${categoria.nome} em ${ROTULO_ESTILO[estilo].toLowerCase()}.`.slice(0, 100))
      .setDefault(estilo === categoria.estilo)));
  container.addActionRowComponents(new ActionRowBuilder().addComponents(menuEstilo));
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

// Banner no topo do container (media gallery com anexo). Sem
// banner (falha no canvas), o container sai sem a galeria.
function adicionarBanner(container, comBanner) {
  if (!comBanner) return;
  container.addMediaGalleryComponents(
    new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(`attachment://${NOME_BANNER_TICKET}`),
    ),
  );
}

// Painel público premium: banner da Kurova, texto de boas-vindas,
// lista das categorias e um BOTÃO por categoria (emoji + cor
// configuráveis), até 5 por linha — o limite de 10 categorias cabe
// em 2 linhas, então não precisa de select. Sem executor no
// customId — o painel é permanente no canal. O select antigo
// (menu_ticket_abrir) continua tratado no handler para painéis já
// enviados antes desta versão.
function containerPainelPublico(guild, avatarUrl = null, { comBanner = true } = {}) {
  const cfg = getConfig(guild.id);
  const container = new ContainerBuilder();
  adicionarBanner(container, comBanner);
  const titulo = aplicarPlaceholders(cfg.tituloPainel, { guildNome: guild.name });
  if (!comBanner) cabecalho(container, titulo, avatarUrl);
  const linhasCategorias = cfg.categorias.map((c) => (
    `• ${c.emoji ? `${c.emoji} ` : ''}**${c.nome}**${c.descricao ? ` — ${c.descricao}` : ''}`
  ));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    ...(comBanner ? [`## ${emojiText('msg')} ${titulo}`, ''] : []),
    aplicarPlaceholders(cfg.descricaoPainel, { guildNome: guild.name }),
    '',
    ...linhasCategorias,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  for (let i = 0; i < cfg.categorias.length; i += 5) {
    const botoes = cfg.categorias.slice(i, i + 5).map((c) => {
      const botao = new ButtonBuilder()
        .setCustomId(`btn_ticket_abrir:${c.id}`)
        .setLabel(c.nome.slice(0, 80))
        .setStyle(ESTILO_PARA_BUTTON[c.estilo] ?? ButtonStyle.Secondary);
      const emoji = emojiDaCategoria(c.emoji);
      if (emoji) botao.setEmoji(emoji);
      return botao;
    });
    container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `-# ${emojiText('coracao')} ${guild.name} • Limite de ${cfg.limitePorUsuario} ticket${cfg.limitePorUsuario > 1 ? 's' : ''} aberto${cfg.limitePorUsuario > 1 ? 's' : ''} por usuário • Atendimento privado e seguro`,
  ));
  return container;
}

// Payload completo do painel público (container + banner anexado).
// Editar mensagem antiga: attachments: [] limpa anexos anteriores
// para o banner novo substituir o velho sem duplicar.
async function payloadPainelPublico(guild, avatarUrl = null) {
  const cfg = getConfig(guild.id);
  const banner = await gerarBannerKurova({
    titulo: aplicarPlaceholders(cfg.tituloPainel, { guildNome: guild.name }),
    subtitulo: 'Escolha uma categoria para falar com a equipe',
    rodape: guild.name,
  });
  return {
    components: [containerPainelPublico(guild, avatarUrl, { comBanner: !!banner })],
    files: banner ? [new AttachmentBuilder(banner, { name: NOME_BANNER_TICKET })] : [],
    attachments: [],
  };
}

// Mensagem inicial premium dentro do ticket: banner, boas-vindas,
// ficha do atendimento e botões bem apresentados. Botões sem
// executor: quem pode clicar é decidido pelo estado gravado
// (dono/staff), então funciona depois de restart.
function containerTicketAberto(guild, ticket, avatarUrl = null, { comBanner = true } = {}) {
  const cfg = getConfig(guild.id);
  const categoria = cfg.categorias.find((c) => c.id === ticket.categoriaId);
  const container = new ContainerBuilder();
  adicionarBanner(container, comBanner);
  if (!comBanner) cabecalho(container, `Ticket #${ticket.numero} - ${ticket.categoriaNome}`, avatarUrl);
  const equipe = [...new Set([...cfg.cargosStaff, categoria?.cargoStaffId].filter(Boolean))];
  const linhas = [
    ...(comBanner ? [`## ${emojiText('msg')} Ticket #${ticket.numero} — ${ticket.categoriaNome}`, ''] : []),
    aplicarPlaceholders(cfg.mensagemBoasVindas, { usuarioId: ticket.donoId, guildNome: guild.name }),
    '',
    `• ${emojiText('usuario')} **Aberto por:** <@${ticket.donoId}>`,
    `• ${emojiText('lista')} **Categoria:** \`${ticket.categoriaNome}\``,
    `• ${emojiText('escudo')} **Equipe:** ${equipe.length ? equipe.map((id) => `<@&${id}>`).join(' ') : '`Administradores`'}`,
    `• ${ticket.status === 'fechado' ? emojiText('cadeado') : emojiText('ponto_verde')} **Status:** \`${ticket.status === 'fechado' ? 'Fechado' : 'Aberto — aguardando a equipe'}\``,
  ];
  if (ticket.assumidoPor) linhas.push(`• ${emojiText('ola')} **Assumido por:** <@${ticket.assumidoPor}>`);
  if (ticket.status === 'fechado') {
    linhas.push(`• **Fechado por:** ${ticket.fechadoPor ? `<@${ticket.fechadoPor}>` : '`—`'}`);
    if (ticket.motivoFechamento) linhas.push(`• **Motivo:** ${ticket.motivoFechamento}`);
    linhas.push('-# A transcrição foi gerada e enviada. A equipe pode reabrir ou excluir este canal.');
  } else {
    linhas.push('-# Quando o atendimento terminar, clique em Fechar. A equipe pode assumir o ticket para cuidar do seu caso.');
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const botoes = ticket.status === 'fechado'
    ? [
      new ButtonBuilder()
        .setCustomId('btn_ticket_reabrir')
        .setLabel('Reabrir ticket')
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
        .setCustomId('btn_ticket_assumir')
        .setLabel(ticket.assumidoPor ? 'Ticket assumido' : 'Assumir ticket')
        .setStyle(ButtonStyle.Primary)
        .setEmoji(emojiOption('escudo'))
        .setDisabled(!!ticket.assumidoPor),
      new ButtonBuilder()
        .setCustomId('btn_ticket_fechar')
        .setLabel('Fechar ticket')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('cadeado')),
    ];
  container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `-# ${emojiText('coracao')} ${guild.name} • Ticket #${ticket.numero}`,
  ));
  return container;
}

// Payload completo da mensagem inicial do ticket (container + banner).
async function payloadTicketAberto(guild, ticket, avatarUrl = null) {
  const banner = await gerarBannerKurova({
    titulo: `Ticket #${ticket.numero}`,
    subtitulo: ticket.categoriaNome,
    rodape: guild.name,
  });
  return {
    components: [containerTicketAberto(guild, ticket, avatarUrl, { comBanner: !!banner })],
    files: banner ? [new AttachmentBuilder(banner, { name: NOME_BANNER_TICKET })] : [],
    attachments: [],
  };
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
  payloadPainelPublico,
  containerTicketAberto,
  payloadTicketAberto,
  NOME_BANNER_TICKET,
  containerConfirmar,
  ticketsAbertosDoUsuario,
};
