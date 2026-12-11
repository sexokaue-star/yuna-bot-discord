// Sistema de LOGS — subvistas Components V2 da seção Logs do /config.
// Não existe comando de logs separado: tudo é gerenciado dentro da
// central, com container + select menus e a navegação do /config
// (menu principal, Voltar, Atualizar, Início e Fechar injetados por
// systems/config/painel.js para não duplicar a navegação).
// Regras V2: Section sempre com acessório (ou TextDisplay puro);
// container com no máximo 10 componentes; edição de mensagem V2
// nunca usa `content` legado. Todo controle carrega o executor no
// fim do customId (só quem abriu o /config navega).
// Aparência igual à do /config: rótulo e valor na mesma linha
// (inline) e subtítulos/notas secundárias com `-#`.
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
const store = require('./store');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { getFalhas } = require('./queue');
const { verificarPermissoes } = require('./dispatcher');
const { filtrar, paginar, formatarLinha } = require('./history');

// Subseções da seção Logs (valor do select -> vista do /config).
const SUBSECOES = {
  geral: { nome: 'Visão geral', emoji: 'grafico', descricao: 'Status, permissões e falhas recentes', vista: 'logs' },
  categorias: { nome: 'Categorias', emoji: 'lista', descricao: 'Ligar, eventos, canal, formato e cor', vista: 'logs:categorias' },
  canais: { nome: 'Canais', emoji: 'canal', descricao: 'Canal de cada categoria', vista: 'logs:canais' },
  personalizacao: { nome: 'Personalização', emoji: 'formato', descricao: 'Formato e cor de cada categoria', vista: 'logs:personalizacao' },
  filtros: { nome: 'Filtros', emoji: 'alvo', descricao: 'Cargos e canais ignorados', vista: 'logs:filtros' },
  historico: { nome: 'Histórico', emoji: 'calendario', descricao: 'Registros guardados, filtros e exportação', vista: 'logs:historico:1:todas:todos:todos' },
  avancado: { nome: 'Avançado', emoji: 'engrenagem', descricao: 'Testar tudo, exportar e restaurar padrões', vista: 'logs:avancado' },
};

const PERIODOS = {
  todos: { nome: 'Qualquer período', dias: null },
  '24h': { nome: 'Últimas 24 horas', dias: 1 },
  '7d': { nome: 'Últimos 7 dias', dias: 7 },
  '30d': { nome: 'Últimos 30 dias', dias: 30 },
  '90d': { nome: 'Últimos 90 dias', dias: 90 },
};

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function estadoTexto(ativo) {
  return ativo ? `${emojiText('status_on')} Ligado` : `${emojiText('status_off')} Desligado`;
}

function nomeFormato(formato) {
  return formato === 'compacto' ? 'Compacto' : 'Detalhado';
}

function nomeCor(hex) {
  return store.CORES.find((x) => x.hex === hex)?.nome ?? 'Personalizada';
}

// Lista limpa de categorias: linha principal com nome + ícone de
// status e detalhe resumido na linha `-#` abaixo, sem travessão
// nem negrito no detalhe (mesmo padrão do hub do /config).
function iconeStatus(ativo) {
  return emojiText(ativo ? 'status_on' : 'status_off');
}

function palavraStatus(ativo) {
  return ativo ? 'Ligado' : 'Desligado';
}

function detalheStatus(cat) {
  const canal = cat.canalId ? `<#${cat.canalId}>` : 'não definido';
  const nEventos = Object.values(cat.eventos).filter(Boolean).length;
  const totalEventos = Object.keys(cat.eventos).length;
  return `${palavraStatus(cat.ativo)} • Canal: ${canal} • Eventos: ${nEventos}/${totalEventos} • Formato: ${nomeFormato(cat.formato)}`;
}

function avisosPermissao(guild, config) {
  const avisos = [];
  for (const [catId, cat] of Object.entries(store.CATEGORIAS)) {
    const cfg = config.categorias[catId];
    if (!cfg.ativo) continue;
    if (!cfg.canalId) {
      avisos.push(`${cat.nome}: ligado, mas sem canal, nada é enviado.`);
      continue;
    }
    const perm = verificarPermissoes(guild, cfg.canalId);
    if (perm.faltando.length > 0) avisos.push(`${cat.nome}: ${perm.faltando.join(', ')}`);
  }
  return avisos;
}

// Cabeçalho padrão: título + subtítulo secundário com `-#`.
// Com ícone vira uma Section (com acessório); sem ícone, um único
// TextDisplay — o total de componentes é o mesmo nos dois casos.
// Título padrão da seção: "Configurações - Logs"; a subtela vai
// identificada na linha `-#`, antes da descrição.
function novoContainer(guild, detalhe, subtitulo) {
  const c = new ContainerBuilder();
  const textoSub = detalhe ? (subtitulo ? `${detalhe} • ${subtitulo}` : detalhe) : subtitulo;
  const sub = textoSub ? `-# ${textoSub}` : null;
  const icone = guild?.iconURL?.({ size: 128 });
  if (icone) {
    const secao = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${emojiText('lista')} Configurações - Logs`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone));
    if (sub) secao.addTextDisplayComponents(new TextDisplayBuilder().setContent(sub));
    c.addSectionComponents(secao);
  } else {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(sub ? `## ${emojiText('lista')} Configurações - Logs\n${sub}` : `## ${emojiText('lista')} Configurações - Logs`),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  return c;
}

// Avisos de permissão/falhas com rótulo e valor na mesma linha.
function textoAvisos(avisos, falhas, maxFalhas = 3) {
  const partes = [];
  for (const a of avisos) partes.push(`${emojiText('aviso')} **Permissões**\n-# ${a}`);
  if (falhas.length > 0) {
    partes.push(`${emojiText('aviso')} **Falhas recentes:** ${falhas.slice(0, maxFalhas).map((f) => f.motivo).join(' • ')}`);
  }
  return partes.join('\n');
}

function menuSubsecoes(atual, userId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(cid('menu_cfg_logs_secao', userId))
      .setPlaceholder('Ir para uma parte dos logs…')
      .addOptions(
        Object.entries(SUBSECOES).map(([valor, sub]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(sub.nome)
            .setValue(valor)
            .setDescription(sub.descricao)
            .setDefault(valor === atual)
            .setEmoji(emojiOption(sub.emoji)),
        ),
      ),
  );
}

// Rodapé integrado ao /config: (subseções dos logs) + menu principal
// da central + Voltar/Atualizar/Início/Fechar. Sem os builders
// injetados (testes isolados), só o menu de subseções aparece.
function rodape(c, vista, ctx, subsecaoAtual = null) {
  if (subsecaoAtual) c.addActionRowComponents(menuSubsecoes(subsecaoAtual, ctx.userId));
  if (ctx.menuPrincipal) c.addActionRowComponents(ctx.menuPrincipal(vista, ctx.userId));
  if (ctx.botoesNavegacao) c.addActionRowComponents(ctx.botoesNavegacao(vista, ctx.userId));
  return c;
}

function menuCategoria(userId, placeholder) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(cid('menu_cfg_logs_categoria', userId))
      .setPlaceholder(placeholder)
      .addOptions(
        Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(cat.nome)
            .setValue(catId)
            .setDescription(cat.descricao)
            .setEmoji(emojiOption(cat.emoji)),
        ),
      ),
  );
}

// ---------- Visão geral / status ----------
function containerGeral(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Visão geral', 'Registros deste servidor. Tudo desligado por padrão; cada categoria tem canal, eventos, formato e cor próprios.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `${emojiText(cat.emoji)} **${cat.nome}** ${iconeStatus(cfg.ativo)}\n-# ${detalheStatus(cfg)}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `${linhas.join('\n')}\n\n-# Histórico guardado: ${store.getHistorico(guild.id).length} registro(s) • Cargos ignorados: ${config.ignorarCargos.length} • Canais ignorados: ${config.ignorarCanais.length}`,
  ));
  const avisos = avisosPermissao(guild, config);
  const falhas = getFalhas(guild.id);
  if (avisos.length > 0 || falhas.length > 0) {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoAvisos(avisos, falhas)));
  } else if (!Object.values(config.categorias).some((x) => x.ativo)) {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      '-# Tudo desligado no momento. Abra **Categorias** abaixo, ligue uma categoria e escolha o canal dela.',
    ));
  } else {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**Permissões:** ${emojiText('status_on')} sem avisos nos canais de log ativos.`,
    ));
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  return rodape(c, 'logs', ctx, 'geral');
}

// ---------- Categorias (lista) ----------
function containerCategorias(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Categorias', 'Escolha uma categoria para ligar/desligar e ajustar eventos, canal, formato e cor.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `${emojiText(cat.emoji)} **${cat.nome}** ${iconeStatus(cfg.ativo)}\n-# ${detalheStatus(cfg)}\n-# ${cat.descricao}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuCategoria(ctx.userId, 'Escolha uma categoria para configurar'));
  return rodape(c, 'logs:categorias', ctx, 'categorias');
}

// ---------- Detalhe de uma categoria ----------
function containerCategoriaDetalhe(guild, catId, ctx) {
  const cat = store.CATEGORIAS[catId];
  const config = store.getConfig(guild.id);
  const cfg = config.categorias[catId];
  const vista = `logs:categoria:${catId}`;
  const c = novoContainer(guild, cat.nome, cat.descricao);
  const nEventos = Object.values(cfg.eventos).filter(Boolean).length;
  const totalEventos = Object.keys(cfg.eventos).length;
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Estado:** ${estadoTexto(cfg.ativo)}\n**Canal:** ${cfg.canalId ? `<#${cfg.canalId}>` : 'não definido'}\n**Eventos ativos:** ${nEventos}/${totalEventos}\n**Formato:** ${nomeFormato(cfg.formato)}\n**Cor:** ${nomeCor(cfg.cor)}`,
  ));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_eventos:${catId}`, ctx.userId))
        .setPlaceholder('Eventos ativos nesta categoria')
        .setMinValues(0)
        .setMaxValues(Object.keys(cat.eventos).length)
        .addOptions(
          Object.entries(cat.eventos).map(([ev, nome]) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(nome)
              .setValue(ev)
              .setDefault(cfg.eventos[ev] === true)
              .setEmoji(emojiOption(cfg.eventos[ev] ? 'status_on' : 'status_off')),
          ),
        ),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_formato:${catId}`, ctx.userId))
        .setPlaceholder('Formato do registro')
        .addOptions(
          new StringSelectMenuOptionBuilder().setLabel('Detalhado').setValue('detalhado').setDescription('Embed completo, com todos os campos').setDefault(cfg.formato === 'detalhado').setEmoji(emojiOption('quadro')),
          new StringSelectMenuOptionBuilder().setLabel('Compacto').setValue('compacto').setDescription('Só título e descrição, numa linha').setDefault(cfg.formato === 'compacto').setEmoji(emojiOption('msg')),
        ),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_cor:${catId}`, ctx.userId))
        .setPlaceholder('Cor dos registros desta categoria')
        .addOptions(
          store.CORES.map((cor) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(cor.nome)
              .setValue(cor.id)
              .setDefault(cfg.cor === cor.hex),
          ),
        ),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_canal:${catId}`, ctx.userId))
        .setPlaceholder('Canal de logs desta categoria')
        .addChannelTypes(ChannelType.GuildText),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid(`btn_cfg_logs_toggle:${catId}`, ctx.userId))
        .setLabel(cfg.ativo ? 'Desligar' : 'Ligar')
        .setStyle(cfg.ativo ? ButtonStyle.Danger : ButtonStyle.Success)
        .setEmoji(emojiOption('toggle')),
      new ButtonBuilder()
        .setCustomId(cid(`btn_cfg_logs_criar_canal:${catId}`, ctx.userId))
        .setLabel('Criar canal')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('mais')),
      new ButtonBuilder()
        .setCustomId(cid(`btn_cfg_logs_testar:${catId}`, ctx.userId))
        .setLabel('Testar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('testar')),
    ),
  );
  // Sem o menu de subseções aqui: o detalhe já tem 4 selects e o
  // limite do container é 10. Voltar/Início resolvem a navegação.
  return rodape(c, vista, ctx, null);
}

// ---------- Canais ----------
function containerCanais(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Canais', 'Cada categoria tem seu próprio canal. Escolha a categoria para trocar o canal ou criar um novo (só a moderação vê).');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `${emojiText(cat.emoji)} **${cat.nome}** ${iconeStatus(cfg.ativo)}\n-# ${palavraStatus(cfg.ativo)} • Canal: ${cfg.canalId ? `<#${cfg.canalId}>` : 'não definido'}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuCategoria(ctx.userId, 'Escolha uma categoria para configurar o canal'));
  return rodape(c, 'logs:canais', ctx, 'canais');
}

// ---------- Personalização ----------
function containerPersonalizacao(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Personalização', 'Formato e cor de cada categoria. Escolha a categoria para ajustar.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `${emojiText(cat.emoji)} **${cat.nome}** ${iconeStatus(cfg.ativo)}\n-# Formato: ${nomeFormato(cfg.formato)} • Cor: ${nomeCor(cfg.cor)}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuCategoria(ctx.userId, 'Escolha uma categoria para personalizar'));
  return rodape(c, 'logs:personalizacao', ctx, 'personalizacao');
}

// ---------- Filtros ----------
function containerFiltros(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Filtros', 'Ignore cargos e canais: eventos deles não geram logs.');
  const cargos = config.ignorarCargos.length
    ? config.ignorarCargos.map((id) => `<@&${id}>`).join(' ')
    : 'nenhum';
  const canais = config.ignorarCanais.length
    ? config.ignorarCanais.map((id) => `<#${id}>`).join(' ')
    : 'nenhum';
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`**Cargos ignorados:** ${cargos}\n**Canais ignorados:** ${canais}\n-# Selecione abaixo para trocar; deixar vazio remove o filtro.`),
  );
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_logs_ignorar_cargos', ctx.userId))
        .setPlaceholder('Cargos a ignorar (vazio = nenhum)')
        .setMinValues(0)
        .setMaxValues(10),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_logs_ignorar_canais', ctx.userId))
        .setPlaceholder('Canais a ignorar (vazio = nenhum)')
        .setMinValues(0)
        .setMaxValues(10)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement),
    ),
  );
  return rodape(c, 'logs:filtros', ctx, 'filtros');
}

// ---------- Histórico ----------
// Vista: logs:historico:<pagina>:<categoria|todas>:<periodo>:<usuarioId|todos>
function parseHistorico(vista) {
  const partes = String(vista).split(':');
  const pagina = Math.max(1, Number.parseInt(partes[2], 10) || 1);
  const categoria = store.CATEGORIAS[partes[3]] ? partes[3] : null;
  const periodo = PERIODOS[partes[4]] ? partes[4] : 'todos';
  const usuarioId = partes[5] && partes[5] !== 'todos' ? partes[5] : null;
  return { pagina, categoria, periodo, usuarioId };
}

function filtrosHistorico({ categoria, periodo, usuarioId }) {
  const filtros = {};
  if (categoria) filtros.categoria = categoria;
  if (usuarioId) filtros.usuarioId = usuarioId;
  const dias = PERIODOS[periodo]?.dias;
  if (dias) filtros.de = Date.now() - dias * 24 * 60 * 60 * 1000;
  return filtros;
}

function vistaHistorico({ pagina, categoria, periodo, usuarioId }) {
  return `logs:historico:${pagina}:${categoria ?? 'todas'}:${periodo}:${usuarioId ?? 'todos'}`;
}

function containerHistorico(guild, vista, ctx) {
  const estado = parseHistorico(vista);
  const lista = filtrar(guild.id, filtrosHistorico(estado));
  const { itens, pagina: p, totalPaginas, total } = paginar(lista, estado.pagina);
  const c = novoContainer(
    guild,
    'Histórico',
    'Registros guardados dos logs, com filtros por categoria, período e usuário.',
  );
  const resumo = `**Registros:** ${total} • **Categoria:** ${estado.categoria ? store.CATEGORIAS[estado.categoria].nome : 'todas'} • **Período:** ${PERIODOS[estado.periodo].nome.toLowerCase()} • **Usuário:** ${estado.usuarioId ? `<@${estado.usuarioId}>` : 'qualquer um'} • **Página:** ${p}/${totalPaginas}`;
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    itens.length > 0 ? `${resumo}\n${itens.map(formatarLinha).join('\n')}` : `${resumo}\n-# Nenhum registro com os filtros atuais.`,
  ));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_hist_cat:${estado.periodo}:${estado.usuarioId ?? 'todos'}`, ctx.userId))
        .setPlaceholder('Filtrar por categoria')
        .addOptions(
          new StringSelectMenuOptionBuilder().setLabel('Todas as categorias').setValue('todas').setDefault(!estado.categoria),
          ...Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
            new StringSelectMenuOptionBuilder().setLabel(cat.nome).setValue(catId).setDefault(estado.categoria === catId).setEmoji(emojiOption(cat.emoji)),
          ),
        ),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_hist_periodo:${estado.categoria ?? 'todas'}:${estado.usuarioId ?? 'todos'}`, ctx.userId))
        .setPlaceholder('Filtrar por período')
        .addOptions(
          Object.entries(PERIODOS).map(([valor, per]) =>
            new StringSelectMenuOptionBuilder().setLabel(per.nome).setValue(valor).setDefault(estado.periodo === valor).setEmoji(emojiOption('calendario')),
          ),
        ),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId(cid(`menu_cfg_logs_hist_usuario:${estado.categoria ?? 'todas'}:${estado.periodo}`, ctx.userId))
        .setPlaceholder('Filtrar por usuário (responsável ou afetado)')
        .setMinValues(0)
        .setMaxValues(1),
    ),
  );
  const botoes = [];
  if (p > 1) {
    botoes.push(new ButtonBuilder().setCustomId(cid(`btn_cfg_logs_hist_pag:${p - 1}:${estado.categoria ?? 'todas'}:${estado.periodo}:${estado.usuarioId ?? 'todos'}`, ctx.userId)).setLabel('Anterior').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')));
  }
  if (p < totalPaginas) {
    botoes.push(new ButtonBuilder().setCustomId(cid(`btn_cfg_logs_hist_pag:${p + 1}:${estado.categoria ?? 'todas'}:${estado.periodo}:${estado.usuarioId ?? 'todos'}`, ctx.userId)).setLabel('Próximo').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_dir')));
  }
  botoes.push(
    new ButtonBuilder().setCustomId(cid(`btn_cfg_logs_exportar:${estado.categoria ?? 'todas'}:${estado.periodo}:${estado.usuarioId ?? 'todos'}`, ctx.userId)).setLabel('Exportar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('caixa')),
    new ButtonBuilder().setCustomId(cid('btn_cfg_logs_hist_limpar', ctx.userId)).setLabel('Limpar filtros').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('atualizar')),
  );
  c.addActionRowComponents(new ActionRowBuilder().addComponents(botoes));
  // Sem o menu de subseções: histórico já tem 3 selects de filtro
  // e o container tem limite de 10 componentes.
  return rodape(c, vistaHistorico({ ...estado, pagina: p }), ctx, null);
}

// ---------- Avançado ----------
function containerAvancado(guild, ctx) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Avançado', 'Teste geral, permissões, exportação e restauração de padrões.');
  const avisos = avisosPermissao(guild, config);
  const falhas = getFalhas(guild.id);
  const notaReset = '-# Restaurar padrões desliga todas as categorias e limpa canais, filtros e histórico.';
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      avisos.length > 0 || falhas.length > 0
        ? `${textoAvisos(avisos, falhas, 5)}\n${notaReset}`
        : `**Permissões:** ${emojiText('status_on')} sem avisos nos canais de log ativos.\n${notaReset}`,
    ),
  );
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(cid('btn_cfg_logs_testar_tudo', ctx.userId)).setLabel('Testar tudo').setStyle(ButtonStyle.Primary).setEmoji(emojiOption('testar')),
      new ButtonBuilder().setCustomId(cid('btn_cfg_logs_exportar:todas:todos:todos', ctx.userId)).setLabel('Exportar histórico').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('caixa')),
      new ButtonBuilder().setCustomId(cid('btn_cfg_logs_resetar', ctx.userId)).setLabel('Restaurar padrões').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('atualizar')),
    ),
  );
  return rodape(c, 'logs:avancado', ctx, 'avancado');
}

function containerResetar(guild, ctx) {
  const c = novoContainer(guild, 'Restaurar padrões?', 'Isso desliga todas as categorias, remove os canais configurados, limpa os filtros e apaga o histórico de logs deste servidor.');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    '**Não afeta:** as outras configurações da central (boas-vindas, moeda, transferências e o resto).',
  ));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(cid('btn_cfg_logs_resetar_confirmar', ctx.userId)).setLabel('Sim, restaurar').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('atualizar')),
      new ButtonBuilder().setCustomId(cid('btn_cfg_voltar', ctx.userId)).setLabel('Cancelar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')),
    ),
  );
  return rodape(c, 'logs:resetar', ctx, null);
}

// Roteador das vistas de logs dentro do /config.
function containerLogs(guild, vista = 'logs', ctx = {}) {
  const contexto = { userId: ctx.userId, menuPrincipal: ctx.menuPrincipal, botoesNavegacao: ctx.botoesNavegacao };
  if (vista === 'logs' || vista === 'logs:geral') return containerGeral(guild, contexto);
  if (vista === 'logs:categorias') return containerCategorias(guild, contexto);
  if (String(vista).startsWith('logs:categoria:')) {
    const catId = String(vista).split(':')[2];
    if (store.CATEGORIAS[catId]) return containerCategoriaDetalhe(guild, catId, contexto);
    return containerCategorias(guild, contexto);
  }
  if (vista === 'logs:canais') return containerCanais(guild, contexto);
  if (vista === 'logs:personalizacao') return containerPersonalizacao(guild, contexto);
  if (vista === 'logs:filtros') return containerFiltros(guild, contexto);
  if (String(vista).startsWith('logs:historico')) return containerHistorico(guild, vista, contexto);
  if (vista === 'logs:avancado') return containerAvancado(guild, contexto);
  if (vista === 'logs:resetar') return containerResetar(guild, contexto);
  return containerGeral(guild, contexto);
}

module.exports = {
  SUBSECOES,
  PERIODOS,
  containerLogs,
  containerGeral,
  containerCategorias,
  containerCategoriaDetalhe,
  containerCanais,
  containerPersonalizacao,
  containerFiltros,
  containerHistorico,
  containerAvancado,
  containerResetar,
  parseHistorico,
  filtrosHistorico,
  vistaHistorico,
};
