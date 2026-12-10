// Sistema de LOGS — painéis Components V2 do /logs.
// Central de gerenciamento: Visão geral, Categorias, Canais,
// Personalização, Filtros, Histórico e Configurações avançadas.
// Regras V2: Section sempre com acessório (ou TextDisplay puro);
// container com no máximo 10 componentes; edição de mensagem V2
// nunca usa `content` legado.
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
const store = require('./store');
const { getCorPainel } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { getFalhas } = require('./queue');

const VISTAS = {
  geral: 'Visão geral',
  categorias: 'Categorias de logs',
  canais: 'Configuração de canais',
  personalizacao: 'Personalização',
  filtros: 'Filtros',
  historico: 'Histórico',
  avancado: 'Configurações avançadas',
};

function linhaStatus(cat) {
  const on = cat.ativo ? `${emojiText('status_on')} Ligado` : `${emojiText('status_off')} Desligado`;
  const canal = cat.canalId ? `<#${cat.canalId}>` : 'sem canal';
  const nEventos = Object.values(cat.eventos).filter(Boolean).length;
  const totalEventos = Object.keys(cat.eventos).length;
  return `${on} • ${canal} • ${nEventos}/${totalEventos} eventos • ${cat.formato}`;
}

function cabecalho(guild, titulo, subtitulo) {
  const icone = guild?.iconURL({ size: 128 });
  if (icone) {
    return new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('lista')} ${titulo}`),
        new TextDisplayBuilder().setContent(subtitulo),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone));
  }
  return null;
}

function menuPrincipal(vistaAtual) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('menu_logs_principal')
      .setPlaceholder('Ir para uma seção…')
      .addOptions(
        Object.entries(VISTAS).map(([valor, nome]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(nome)
            .setValue(valor)
            .setDefault(valor === vistaAtual)
            .setEmoji(emojiOption(valor === 'geral' ? 'grafico' : valor === 'categorias' ? 'lista' : valor === 'canais' ? 'canal' : valor === 'personalizacao' ? 'formato' : valor === 'filtros' ? 'alvo' : valor === 'historico' ? 'calendario' : 'engrenagem')),
        ),
      ),
  );
}

function botoesNav(vista) {
  const botoes = [];
  if (vista !== 'geral') {
    botoes.push(
      new ButtonBuilder().setCustomId('btn_logs_voltar').setLabel('Voltar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')),
    );
  }
  botoes.push(
    new ButtonBuilder().setCustomId(`btn_logs_atualizar:${vista}`).setLabel('Atualizar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('atualizar')),
    new ButtonBuilder().setCustomId('btn_logs_fechar').setLabel('Fechar').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('status_off')),
  );
  return new ActionRowBuilder().addComponents(botoes);
}

function novoContainer(guild, titulo, subtitulo) {
  const c = new ContainerBuilder();
  // Cor dos painéis do servidor (padrão: roxo da Yuna).
  try { c.setAccentColor(getCorPainel(guild?.id)); } catch {}
  const head = cabecalho(guild, titulo, subtitulo);
  if (head) c.addSectionComponents(head);
  else {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${emojiText('lista')} ${titulo}`),
      new TextDisplayBuilder().setContent(subtitulo),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  return c;
}

// ---------- Visão geral ----------
function containerGeral(guild) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Logs da Yuna', 'Central de gerenciamento de logs deste servidor.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `**${emojiText(cat.emoji)} ${cat.nome}** — ${linhaStatus(cfg)}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  const falhas = getFalhas(guild.id);
  if (falhas.length > 0) {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${emojiText('aviso')} **Avisos de falha:**\n${falhas.slice(0, 3).map((f) => `• ${f.motivo}`).join('\n')}`,
      ),
    );
  }
  const algumaAtiva = Object.values(config.categorias).some((x) => x.ativo);
  if (!algumaAtiva) {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        '-# Tudo desligado no momento. Ative uma categoria em **Categorias de logs** e escolha o canal dela.',
      ),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuPrincipal('geral'));
  c.addActionRowComponents(botoesNav('geral'));
  return c;
}

// ---------- Categorias (lista) ----------
function containerCategorias(guild) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Categorias de logs', 'Escolha uma categoria para configurar eventos, canal, formato e cor.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `**${emojiText(cat.emoji)} ${cat.nome}** — ${cat.descricao}\n${linhaStatus(cfg)}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_logs_categoria')
        .setPlaceholder('Escolha uma categoria para configurar')
        .addOptions(
          Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
            new StringSelectMenuOptionBuilder()
              .setLabel(cat.nome)
              .setValue(catId)
              .setDescription(cat.descricao)
              .setEmoji(emojiOption(cat.emoji)),
          ),
        ),
    ),
  );
  c.addActionRowComponents(menuPrincipal('categorias'));
  c.addActionRowComponents(botoesNav('categorias'));
  return c;
}

// ---------- Detalhe de uma categoria ----------
function containerCategoriaDetalhe(guild, catId) {
  const cat = store.CATEGORIAS[catId];
  const config = store.getConfig(guild.id);
  const cfg = config.categorias[catId];
  const c = novoContainer(guild, `${cat.nome}`, `${cat.descricao}\n${linhaStatus(cfg)}`);
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`menu_logs_eventos:${catId}`)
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
        .setCustomId(`menu_logs_formato:${catId}`)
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
        .setCustomId(`menu_logs_cor:${catId}`)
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
        .setCustomId(`menu_logs_canal:${catId}`)
        .setPlaceholder('Canal de logs desta categoria')
        .addChannelTypes(ChannelType.GuildText),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_logs_toggle:${catId}`)
        .setLabel(cfg.ativo ? 'Desligar' : 'Ligar')
        .setStyle(cfg.ativo ? ButtonStyle.Danger : ButtonStyle.Success)
        .setEmoji(emojiOption('toggle')),
      new ButtonBuilder()
        .setCustomId(`btn_logs_criar_canal:${catId}`)
        .setLabel('Criar canal')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('mais')),
      new ButtonBuilder()
        .setCustomId(`btn_logs_testar:${catId}`)
        .setLabel('Testar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('testar')),
    ),
  );
  c.addActionRowComponents(botoesNav('categorias'));
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Ligar a categoria sem canal não envia nada: escolha ou crie o canal dela.'),
  );
  return c;
}

// ---------- Canais ----------
function containerCanais(guild) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Configuração de canais', 'Cada categoria tem seu próprio canal. Escolha a categoria e depois o canal — ou deixe a Yuna criar um (só a moderação vê).');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    return `**${emojiText(cat.emoji)} ${cat.nome}** — ${cfg.canalId ? `<#${cfg.canalId}>` : 'sem canal'}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_logs_categoria')
        .setPlaceholder('Escolha uma categoria para configurar o canal')
        .addOptions(
          Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
            new StringSelectMenuOptionBuilder().setLabel(cat.nome).setValue(catId).setEmoji(emojiOption(cat.emoji)),
          ),
        ),
    ),
  );
  c.addActionRowComponents(menuPrincipal('canais'));
  c.addActionRowComponents(botoesNav('canais'));
  return c;
}

// ---------- Personalização ----------
function containerPersonalizacao(guild) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Personalização', 'Formato e cor de cada categoria. Escolha a categoria para ajustar.');
  const linhas = Object.entries(store.CATEGORIAS).map(([catId, cat]) => {
    const cfg = config.categorias[catId];
    const cor = store.CORES.find((x) => x.hex === cfg.cor);
    return `**${emojiText(cat.emoji)} ${cat.nome}** — ${cfg.formato} • cor ${cor?.nome ?? 'personalizada'}`;
  });
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_logs_categoria')
        .setPlaceholder('Escolha uma categoria para personalizar')
        .addOptions(
          Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
            new StringSelectMenuOptionBuilder().setLabel(cat.nome).setValue(catId).setEmoji(emojiOption(cat.emoji)),
          ),
        ),
    ),
  );
  c.addActionRowComponents(menuPrincipal('personalizacao'));
  c.addActionRowComponents(botoesNav('personalizacao'));
  return c;
}

// ---------- Filtros ----------
function containerFiltros(guild) {
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Filtros', 'Ignore cargos e canais: eventos deles não geram logs.');
  const cargos = config.ignorarCargos.length
    ? config.ignorarCargos.map((id) => `<@&${id}>`).join(' ')
    : 'nenhum';
  const canais = config.ignorarCanais.length
    ? config.ignorarCanais.map((id) => `<#${id}>`).join(' ')
    : 'nenhum';
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`**Cargos ignorados:** ${cargos}\n**Canais ignorados:** ${canais}`),
  );
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId('menu_logs_ignorar_cargos')
        .setPlaceholder('Cargos a ignorar (vazio = nenhum)')
        .setMinValues(0)
        .setMaxValues(10),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId('menu_logs_ignorar_canais')
        .setPlaceholder('Canais a ignorar (vazio = nenhum)')
        .setMinValues(0)
        .setMaxValues(10)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice, ChannelType.GuildAnnouncement),
    ),
  );
  c.addActionRowComponents(menuPrincipal('filtros'));
  c.addActionRowComponents(botoesNav('filtros'));
  return c;
}

// ---------- Histórico ----------
function containerHistorico(guild, pagina = 1, categoriaFiltro = null) {
  const { filtrar, paginar, formatarLinha } = require('./history');
  const lista = filtrar(guild.id, categoriaFiltro ? { categoria: categoriaFiltro } : {});
  const { itens, pagina: p, totalPaginas, total } = paginar(lista, pagina);
  const c = novoContainer(
    guild,
    'Histórico',
    total === 0
      ? 'Nenhum registro ainda. Os logs aparecem aqui quando as categorias estiverem ativas.'
      : `${total} registro(s) guardado(s)${categoriaFiltro ? ` em ${store.CATEGORIAS[categoriaFiltro]?.nome ?? categoriaFiltro}` : ''} — página ${p}/${totalPaginas}.`,
  );
  if (itens.length > 0) {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(itens.map(formatarLinha).join('\n')));
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('menu_logs_hist_cat')
        .setPlaceholder('Filtrar por categoria')
        .addOptions(
          new StringSelectMenuOptionBuilder().setLabel('Todas as categorias').setValue('todas').setDefault(!categoriaFiltro),
          ...Object.entries(store.CATEGORIAS).map(([catId, cat]) =>
            new StringSelectMenuOptionBuilder().setLabel(cat.nome).setValue(catId).setDefault(categoriaFiltro === catId).setEmoji(emojiOption(cat.emoji)),
          ),
        ),
    ),
  );
  const botoes = [];
  if (p > 1) {
    botoes.push(new ButtonBuilder().setCustomId(`btn_logs_hist_pag:${p - 1}:${categoriaFiltro ?? 'todas'}`).setLabel('Anterior').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')));
  }
  if (p < totalPaginas) {
    botoes.push(new ButtonBuilder().setCustomId(`btn_logs_hist_pag:${p + 1}:${categoriaFiltro ?? 'todas'}`).setLabel('Próximo').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_dir')));
  }
  botoes.push(new ButtonBuilder().setCustomId('btn_logs_exportar').setLabel('Exportar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('caixa')));
  c.addActionRowComponents(new ActionRowBuilder().addComponents(botoes));
  c.addActionRowComponents(menuPrincipal('historico'));
  c.addActionRowComponents(botoesNav('historico'));
  return c;
}

// ---------- Avançado ----------
function containerAvancado(guild) {
  const { verificarPermissoes } = require('./dispatcher');
  const config = store.getConfig(guild.id);
  const c = novoContainer(guild, 'Configurações avançadas', 'Teste, permissões, exportação e restauração de padrões.');
  const avisos = [];
  for (const [catId, cat] of Object.entries(store.CATEGORIAS)) {
    const cfg = config.categorias[catId];
    if (!cfg.ativo || !cfg.canalId) continue;
    const perm = verificarPermissoes(guild, cfg.canalId);
    if (!perm.ok) avisos.push(`**${cat.nome}:** ${perm.faltando.join(', ')}`);
    else if (perm.faltando.length > 0) avisos.push(`**${cat.nome}:** ${perm.faltando.join(', ')}`);
  }
  const falhas = getFalhas(guild.id);
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      avisos.length > 0
        ? `${emojiText('aviso')} **Permissões:**\n${avisos.join('\n')}`
        : `${emojiText('status_on')} Permissões dos canais de log ativos: OK.`,
    ),
  );
  if (falhas.length > 0) {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `${emojiText('aviso')} **Falhas recentes:**\n${falhas.slice(0, 5).map((f) => `• ${f.motivo}`).join('\n')}`,
      ),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('btn_logs_testar_tudo').setLabel('Testar tudo').setStyle(ButtonStyle.Primary).setEmoji(emojiOption('testar')),
      new ButtonBuilder().setCustomId('btn_logs_exportar').setLabel('Exportar histórico').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('caixa')),
      new ButtonBuilder().setCustomId('btn_logs_resetar').setLabel('Restaurar padrões').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('atualizar')),
    ),
  );
  c.addActionRowComponents(menuPrincipal('avancado'));
  c.addActionRowComponents(botoesNav('avancado'));
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Restaurar padrões desliga tudo, limpa canais, filtros e histórico.'),
  );
  return c;
}

function containerLogs(guild, vista = 'geral', extra = {}) {
  switch (vista) {
    case 'categorias': return containerCategorias(guild);
    case 'categoria': return containerCategoriaDetalhe(guild, extra.catId);
    case 'canais': return containerCanais(guild);
    case 'personalizacao': return containerPersonalizacao(guild);
    case 'filtros': return containerFiltros(guild);
    case 'historico': return containerHistorico(guild, extra.pagina ?? 1, extra.categoria ?? null);
    case 'avancado': return containerAvancado(guild);
    case 'geral':
    default: return containerGeral(guild);
  }
}

module.exports = {
  VISTAS,
  containerLogs,
  containerGeral,
  containerCategorias,
  containerCategoriaDetalhe,
  containerCanais,
  containerPersonalizacao,
  containerFiltros,
  containerHistorico,
  containerAvancado,
  botoesNav,
};
