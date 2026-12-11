// Painéis Components V2 da Central de Configurações (/config).
// Regras V2: Section sempre com acessório (ou TextDisplay puro);
// container com no máximo 10 componentes; edição de mensagem V2
// nunca usa `content` legado; accent = cor dos painéis do servidor
// (config.corPainel, roxo por padrão).
// Aparência: rótulo e valor na mesma linha (inline) e subtítulos,
// dicas e notas secundárias com `-#`.
// A seção Logs é parte da central: as subvistas vêm de
// systems/logs/painel.js, mas usam o menu principal, os botões de
// navegação e a pilha do /config (sem beco e sem comando separado).
// "Avisos e automações" reúne os antigos Eventos, Automações e
// Notificações SEM mudar os dados: as chaves eventos/automacoes/
// notificacoes de config.json continuam exatamente as mesmas.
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
const {
  CORES_PAINEL,
  FORMATOS_DESPEDIDA,
  MENSAGEM_DESPEDIDA_PADRAO,
  getCentral,
  getCorPainel,
  getWelcomeApagarEm,
  getWelcomeChannelId,
  getWelcomeFormato,
  getWelcomeMessage,
  isWelcomeEnabled,
  nomeMoeda,
} = require('../../database/config');
const logsStore = require('../logs/store');
const { containerLogs } = require('../logs/painel');
const { getLimites } = require('../yunapay/limites');
const { getVisualUsuario } = require('../loja/store');
const { emojiText, emojiOption } = require('../../utils/emojis');

const SECOES = {
  'boas-vindas': { nome: 'Boas-vindas', emoji: 'ola', descricao: 'Mensagem de entrada de novos membros' },
  despedidas: { nome: 'Despedidas', emoji: 'msg', descricao: 'Mensagem quando alguém sai do servidor' },
  logs: { nome: 'Logs', emoji: 'lista', descricao: 'Registros do servidor (sistema de logs)' },
  moderacao: { nome: 'Moderação', emoji: 'martelo', descricao: 'Automod, cargos de moderação e avisos' },
  cargos: { nome: 'Cargos automáticos', emoji: 'escudo', descricao: 'Cargos dados a quem entra no servidor' },
  avisos: { nome: 'Avisos e automações', emoji: 'megafone', descricao: 'Canal de avisos, eventos, level-up e menções' },
  personalizacao: { nome: 'Personalização', emoji: 'formato', descricao: 'Nome da moeda e cor dos painéis' },
  yunapay: { nome: 'Transferências', emoji: 'moeda', descricao: 'Limites de transferências neste servidor' },
  gerais: { nome: 'Configurações gerais', emoji: 'engrenagem', descricao: 'XP do servidor e restauração' },
};
const ORDEM_SECOES = Object.keys(SECOES);

// Compatibilidade com painéis abertos antes da fusão: as vistas
// antigas caem nas subvistas equivalentes da seção nova (o menu
// principal não lista mais as três seções antigas).
const VISTAS_LEGADAS = {
  eventos: 'avisos:eventos',
  'eventos:canal': 'avisos:eventos:canal',
  automacoes: 'avisos',
  'automacoes:canal': 'avisos:levelup:canal',
  notificacoes: 'avisos',
  'notificacoes:canal': 'avisos:canal',
};

function normalizarVista(vista) {
  return VISTAS_LEGADAS[vista] ?? vista;
}
const NOME_FORMATO = { container: 'Container', embed: 'Embed', texto: 'Texto simples' };
const NOME_APAGAR = { 0: 'Nunca', 10: '10 segundos', 30: '30 segundos', 60: '1 minuto', 300: '5 minutos' };

// Todo controle da central carrega o executor no fim do customId:
// só quem abriu o /config navega (o handler rejeita os outros).
function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function onOff(ligado) {
  return ligado ? `${emojiText('status_on')} Ligado` : `${emojiText('status_off')} Desligado`;
}

function canalTexto(canalId) {
  return canalId ? `<#${canalId}>` : 'não definido';
}

// A seção fundida está ativa se algum dos seus interruptores
// produz efeito: level-up ligado, respostas a menção ligadas ou
// anúncios de eventos possíveis (Avisos do bot ligado E algum
// anunciar* ligado — é a condição real de anunciarEvento).
function avisosAtivo(c) {
  const algumAnuncio = c.eventos.anunciarCriacao || c.eventos.anunciarInicio || c.eventos.anunciarFim;
  return c.automacoes.levelUpEnabled || c.automacoes.mencaoEnabled || (c.notificacoes.anunciosBot && algumAnuncio);
}

// Quantos módulos "ativos" (só os que têm on/off de verdade):
// Boas-vindas, Despedidas, Logs, Moderação, Cargos automáticos,
// Avisos e automações e Configurações gerais (7). Personalização
// e Transferências não têm interruptor e ficam fora da conta.
function contarAtivos(guild) {
  const c = getCentral(guild.id);
  const logs = logsStore.getConfig(guild.id);
  const ativos = [
    isWelcomeEnabled(guild.id),
    c.despedidas.enabled,
    Object.values(logs.categorias).some((x) => x.ativo),
    c.automod.enabled,
    c.cargosAuto.enabled,
    avisosAtivo(c),
    c.gerais.xpEnabled,
  ];
  return { ativos: ativos.filter(Boolean).length, total: ativos.length };
}

function aplicarAccent(container, guild) {
  try {
    container.setAccentColor(getCorPainel(guild.id));
  } catch {}
  return container;
}

// Cabeçalho padrão: título + subtítulo secundário com `-#`.
// Com ícone do servidor vira uma Section (com acessório); sem
// ícone, um único TextDisplay — assim o total de componentes é o
// mesmo nos dois casos e nenhuma vista passa do limite de 10.
function novoContainer(guild, titulo, subtitulo, detalhe = null) {
  const c = new ContainerBuilder();
  // Subtela identificada na linha `-#`, antes da descrição.
  const textoSub = detalhe ? (subtitulo ? `${detalhe} • ${subtitulo}` : detalhe) : subtitulo;
  const sub = textoSub ? `-# ${textoSub}` : null;
  const icone = guild?.iconURL?.({ size: 128 });
  if (icone) {
    const secao = new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${titulo}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone));
    if (sub) secao.addTextDisplayComponents(new TextDisplayBuilder().setContent(sub));
    c.addSectionComponents(secao);
  } else {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(sub ? `## ${titulo}\n${sub}` : `## ${titulo}`),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  return aplicarAccent(c, guild);
}

// Título padrão de seção/subtela: "Configurações - <Categoria>".
function tituloCategoria(emoji, categoria) {
  return `${emojiText(emoji)} Configurações - ${categoria}`;
}

function menuPrincipal(vistaAtual, userId) {
  const secaoAtual = String(vistaAtual).split(':')[0];
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(cid('menu_cfg_principal', userId))
      .setPlaceholder('Ir para uma seção…')
      .addOptions(
        ORDEM_SECOES.map((id) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(SECOES[id].nome)
            .setValue(id)
            .setDescription(SECOES[id].descricao)
            .setDefault(id === secaoAtual)
            .setEmoji(emojiOption(SECOES[id].emoji)),
        ),
      ),
  );
}

function botoesNavegacao(vista, userId) {
  const botoes = [];
  if (vista !== 'hub') {
    botoes.push(
      new ButtonBuilder().setCustomId(cid('btn_cfg_voltar', userId)).setLabel('Voltar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')),
      new ButtonBuilder().setCustomId(cid('btn_cfg_inicio', userId)).setLabel('Início').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('coracao')),
    );
  }
  botoes.push(
    new ButtonBuilder().setCustomId(cid(`btn_cfg_atualizar:${vista}`, userId)).setLabel('Atualizar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('atualizar')),
    new ButtonBuilder().setCustomId(cid('btn_cfg_fechar', userId)).setLabel('Fechar').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('status_off')),
  );
  return new ActionRowBuilder().addComponents(botoes);
}

function rodape(c, vista, dica, userId) {
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuPrincipal(vista, userId));
  c.addActionRowComponents(botoesNavegacao(vista, userId));
  if (dica) c.addTextDisplayComponents(new TextDisplayBuilder().setContent(dica));
  return c;
}

function opcaoMenu(label, value, descricao, emoji, def = false) {
  const o = new StringSelectMenuOptionBuilder().setLabel(label).setValue(value).setDescription(descricao);
  if (emoji) o.setEmoji(emojiOption(emoji));
  if (def) o.setDefault(true);
  return o;
}

// ---------- Hub ----------
function containerHub(guild, userId) {
  const c = getCentral(guild.id);
  const logs = logsStore.getConfig(guild.id);
  const { ativos, total } = contarAtivos(guild);
  const logsAtivas = Object.values(logs.categorias).filter((x) => x.ativo).length;
  const cont = novoContainer(
    guild,
    `${emojiText('engrenagem')} Central de Configurações`,
    `Configure a Kurova em **${guild.name}**. **${ORDEM_SECOES.length} seções** • **${ativos}/${total} módulos ativos**.`,
  );
  const linhas = [
    `${emojiText('ola')} **Boas-vindas** — **Status:** ${onOff(isWelcomeEnabled(guild.id))} • **Canal:** ${canalTexto(getWelcomeChannelId(guild.id))}`,
    `${emojiText('msg')} **Despedidas** — **Status:** ${onOff(c.despedidas.enabled)} • **Canal:** ${canalTexto(c.despedidas.channelId)}`,
    `${emojiText('lista')} **Logs** — **Status:** ${logsAtivas > 0 ? `${emojiText('status_on')} Configurado` : `${emojiText('status_off')} Desligado`} • **Categorias ativas:** ${logsAtivas}/6`,
    `${emojiText('martelo')} **Moderação** — **Automod:** ${onOff(c.automod.enabled)} • **Canal de avisos:** ${canalTexto(c.automod.canalAvisosId)}`,
    `${emojiText('escudo')} **Cargos automáticos** — **Status:** ${onOff(c.cargosAuto.enabled)} • **Cargos:** ${c.cargosAuto.roleIds.length}`,
    `${emojiText('megafone')} **Avisos e automações** — **Status:** ${onOff(avisosAtivo(c))} • **Canal de avisos:** ${canalTexto(c.notificacoes.canalId)}`,
    `${emojiText('formato')} **Personalização** — **Moeda:** ${nomeMoeda(guild.id)} • **Cor dos painéis:** ${CORES_PAINEL.find((x) => x.hex === getCorPainel(guild.id))?.nome ?? 'Preto (padrão)'}`,
    `${emojiText('moeda')} **Transferências** — **Mínimo:** ${getLimites(guild.id).minimo} • **Máximo:** ${getLimites(guild.id).maximo} ${nomeMoeda(guild.id)} • **Taxa:** ${getLimites(guild.id).taxa === 0 ? 'desativada' : `${String(getLimites(guild.id).taxa * 100).replace('.', ',')}%`}`,
    `${emojiText('engrenagem')} **Configurações gerais** — **XP:** ${onOff(c.gerais.xpEnabled)}`,
  ];
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(menuPrincipal('hub', userId));
  cont.addActionRowComponents(botoesNavegacao('hub', userId));
  cont.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Só administradores e quem tem Gerenciar Servidor configuram. Tudo é por servidor: nada daqui afeta outro servidor.'),
  );
  return cont;
}

// ---------- Boas-vindas ----------
function containerBoasVindas(guild, userId) {
  const c = novoContainer(guild, tituloCategoria('ola', 'Boas-vindas'), 'Mensagem enviada quando um novo membro entra neste servidor.');
  const ligado = isWelcomeEnabled(guild.id);
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(ligado)}\n**Canal:** ${emojiText('canal')} ${canalTexto(getWelcomeChannelId(guild.id))}\n**Formato:** ${emojiText('formato')} ${NOME_FORMATO[getWelcomeFormato(guild.id)]}\n**Apagar após:** ${emojiText('apagar')} ${NOME_APAGAR[getWelcomeApagarEm(guild.id)] ?? 'Nunca'}\n**Mensagem:** ${getWelcomeMessage(guild.id)}`,
  ));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_bv', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal', 'canal', 'Escolher onde a Kurova dá boas-vindas', 'canal'),
          opcaoMenu('Mensagem', 'mensagem', 'Escrever a mensagem de boas-vindas', 'msg'),
          opcaoMenu('Formato', 'formato', 'Container, embed ou texto simples', 'formato'),
          opcaoMenu('Apagar depois', 'apagar', 'Apagar a mensagem depois de um tempo', 'apagar'),
          opcaoMenu('Ligar / Desligar', 'toggle', 'Ativar ou desativar as boas-vindas', 'toggle'),
          opcaoMenu('Testar', 'testar', 'Enviar uma prévia no canal configurado', 'testar'),
        ),
    ),
  );
  return rodape(c, 'boas-vindas', '-# Na mensagem você pode usar: {usuario} {nome} {servidor} {membros}', userId);
}

function containerEscolherCanalCfg(guild, vista, emoji, categoria, detalhe, subtitulo, customId, userId, atual = undefined, nota = null) {
  const c = novoContainer(guild, tituloCategoria(emoji, categoria), subtitulo, detalhe);
  if (atual !== undefined || nota) {
    const linhas = [];
    if (atual !== undefined) linhas.push(`**Atual:** ${emojiText('canal')} ${canalTexto(atual)}`);
    if (nota) linhas.push(`-# ${nota}`);
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
    c.addSeparatorComponents(new SeparatorBuilder());
  }
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(cid(customId, userId))
        .setPlaceholder('Escolha um canal de texto')
        .addChannelTypes(ChannelType.GuildText),
    ),
  );
  return rodape(c, vista, null, userId);
}

function containerBoasVindasFormato(guild, userId) {
  const atual = getWelcomeFormato(guild.id);
  const c = novoContainer(guild, tituloCategoria('formato', 'Boas-vindas'), 'Como a mensagem de boas-vindas vai aparecer no canal?', 'Formato da mensagem');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Atual:** ${emojiText('formato')} ${NOME_FORMATO[atual]}`));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_bv_formato', userId))
        .setPlaceholder('Escolha um formato')
        .addOptions(
          opcaoMenu('Container', 'container', 'Caixinha moderna do Components V2', 'caixa', atual === 'container'),
          opcaoMenu('Embed', 'embed', 'Embed clássico do Discord', 'quadro', atual === 'embed'),
          opcaoMenu('Texto simples', 'texto', 'Só o texto, sem caixinha nem embed', 'msg', atual === 'texto'),
        ),
    ),
  );
  return rodape(c, 'boas-vindas:formato', null, userId);
}

function containerBoasVindasApagar(guild, userId) {
  const atual = getWelcomeApagarEm(guild.id);
  const c = novoContainer(guild, tituloCategoria('apagar', 'Boas-vindas'), 'A mensagem de boas-vindas é apagada automaticamente depois de um tempo?', 'Apagar depois');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Atual:** ${emojiText('apagar')} ${NOME_APAGAR[atual] ?? 'Nunca'}`));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_bv_apagar', userId))
        .setPlaceholder('Escolha quando apagar')
        .addOptions(
          Object.entries(NOME_APAGAR).map(([segundos, nome]) =>
            opcaoMenu(
              nome === 'Nunca' ? 'Nunca apagar' : `Apagar após ${nome.toLowerCase()}`,
              segundos,
              nome === 'Nunca' ? 'A mensagem fica no canal' : `Some após ${nome.toLowerCase()}`,
              nome === 'Nunca' ? 'alfinete' : 'apagar',
              Number(segundos) === atual,
            ),
          ),
        ),
    ),
  );
  return rodape(c, 'boas-vindas:apagar', null, userId);
}

// ---------- Despedidas ----------
function containerDespedidas(guild, userId) {
  const c = getCentral(guild.id);
  const d = c.despedidas;
  const cont = novoContainer(guild, tituloCategoria('msg', 'Despedidas'), 'Mensagem enviada quando alguém sai do servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(d.enabled)}\n**Canal:** ${emojiText('canal')} ${canalTexto(d.channelId)}${d.channelId ? '' : '\n-# Sem canal próprio: usa o canal de boas-vindas ou o canal do sistema.'}\n**Formato:** ${emojiText('formato')} ${NOME_FORMATO[d.formato]}\n**Mensagem:** ${d.message}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_dp', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal', 'canal', 'Escolher onde a Kurova se despede', 'canal'),
          opcaoMenu('Mensagem', 'mensagem', 'Escrever a mensagem de despedida', 'msg'),
          opcaoMenu('Formato', 'formato', 'Container, embed ou texto simples', 'formato'),
          opcaoMenu('Ligar / Desligar', 'toggle', 'Ativar ou desativar as despedidas', 'toggle'),
          opcaoMenu('Testar', 'testar', 'Enviar uma prévia no canal configurado', 'testar'),
        ),
    ),
  );
  return rodape(cont, 'despedidas', '-# Na mensagem você pode usar: {usuario} {nome} {servidor} {membros}', userId);
}

function containerDespedidasFormato(guild, userId) {
  const atual = getCentral(guild.id).despedidas.formato;
  const c = novoContainer(guild, tituloCategoria('formato', 'Despedidas'), 'Como a mensagem de despedida vai aparecer no canal?', 'Formato da despedida');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Atual:** ${emojiText('formato')} ${NOME_FORMATO[atual]}`));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_dp_formato', userId))
        .setPlaceholder('Escolha um formato')
        .addOptions(
          FORMATOS_DESPEDIDA.map((f) =>
            opcaoMenu(NOME_FORMATO[f], f, f === 'container' ? 'Caixinha moderna do Components V2' : f === 'embed' ? 'Embed clássico do Discord' : 'Só o texto, sem caixinha nem embed', f === 'container' ? 'caixa' : f === 'embed' ? 'quadro' : 'msg', f === atual),
          ),
        ),
    ),
  );
  return rodape(c, 'despedidas:formato', null, userId);
}

// ---------- Moderação ----------
function containerModeracao(guild, userId) {
  const c = getCentral(guild.id);
  const a = c.automod;
  const cont = novoContainer(guild, tituloCategoria('martelo', 'Moderação'), 'Automod: apaga a mensagem bloqueada e avisa no canal de moderação.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Automod:** ${onOff(a.enabled)}\n**Canal de avisos:** ${emojiText('canal')} ${canalTexto(a.canalAvisosId)}${a.canalAvisosId ? '' : '\n-# Sem canal de avisos: o aviso vai no canal da mensagem removida.'}\n**Bloquear convites:** ${onOff(a.bloquearConvites)}\n**Bloquear links:** ${onOff(a.bloquearLinks)}\n**Bloquear palavras:** ${onOff(a.bloquearPalavras)} • **Palavras:** ${a.palavras.length}${a.palavras.length > 0 ? ` (${a.palavras.slice(0, 10).join(', ')}${a.palavras.length > 10 ? '…' : ''})` : ''}\n**Cargos de moderação:** ${a.cargosMod.length > 0 ? a.cargosMod.map((id) => `<@&${id}>`).join(' ') : 'nenhum'}\n-# Os cargos de moderação são isentos do automod.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_mod', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Ligar / Desligar automod', 'toggle', 'Ativar ou desativar o automod', 'toggle'),
          opcaoMenu('Canal de avisos', 'canal', 'Onde a Kurova avisa a remoção', 'canal'),
          opcaoMenu('Cargos de moderação', 'cargos', 'Cargos isentos do automod', 'escudo'),
          opcaoMenu('Palavras bloqueadas', 'palavras', 'Editar a lista de palavras', 'msg'),
          opcaoMenu('Convites: ligar/desligar', 'convites', 'Bloquear discord.gg e convites', 'cadeado'),
          opcaoMenu('Links: ligar/desligar', 'links', 'Bloquear links http(s)', 'cadeado'),
          opcaoMenu('Palavras: ligar/desligar', 'palavras_toggle', 'Bloquear a lista de palavras', 'cadeado'),
        ),
    ),
  );
  return rodape(cont, 'moderacao', '-# Administradores e quem tem Gerenciar Servidor nunca são bloqueados pelo automod.', userId);
}

// ---------- Cargos automáticos ----------
function containerCargos(guild, userId) {
  const c = getCentral(guild.id);
  const ca = c.cargosAuto;
  const cont = novoContainer(guild, tituloCategoria('escudo', 'Cargos automáticos'), 'Cargos que a Kurova dá sozinha para quem entra no servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(ca.enabled)}\n**Cargos:** ${ca.roleIds.length > 0 ? ca.roleIds.map((id) => `<@&${id}>`).join(' ') : 'nenhum cargo configurado'}\n-# A Kurova precisa da permissão Gerenciar Cargos e o cargo dela precisa estar acima dos cargos que ela vai dar. Cargos gerenciados por integrações (@everyone e de bots) não entram.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_cargos', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Ligar / Desligar', 'toggle', 'Ativar ou desativar os cargos automáticos', 'toggle'),
          opcaoMenu('Escolher cargos', 'cargos', 'Cargos dados a quem entra', 'escudo'),
        ),
    ),
  );
  return rodape(cont, 'cargos', null, userId);
}

function containerEscolherCargosCfg(guild, vista, emoji, categoria, detalhe, subtitulo, customId, userId, atual = undefined) {
  const c = novoContainer(guild, tituloCategoria(emoji, categoria), subtitulo, detalhe);
  if (atual !== undefined) {
    c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**Atual:** ${atual.length > 0 ? atual.map((id) => `<@&${id}>`).join(' ') : 'nenhum cargo'}`,
    ));
    c.addSeparatorComponents(new SeparatorBuilder());
  }
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new RoleSelectMenuBuilder()
        .setCustomId(cid(customId, userId))
        .setPlaceholder('Escolha os cargos (vazio = nenhum)')
        .setMinValues(0)
        .setMaxValues(10),
    ),
  );
  return rodape(c, vista, null, userId);
}

// ---------- Avisos e automações ----------
// Seção única dos antigos Eventos, Automações e Notificações.
// Os dados continuam nas chaves eventos/automacoes/notificacoes.
function containerAvisos(guild, userId) {
  const c = getCentral(guild.id);
  const e = c.eventos;
  const a = c.automacoes;
  const n = c.notificacoes;
  const cont = novoContainer(guild, tituloCategoria('megafone', 'Avisos e automações'), 'Canal de avisos, eventos agendados, level-up e respostas a menção neste servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Canal de avisos:** ${emojiText('canal')} ${canalTexto(n.canalId)}\n**Eventos agendados:** **Criação:** ${onOff(e.anunciarCriacao)} • **Início:** ${onOff(e.anunciarInicio)} • **Fim:** ${onOff(e.anunciarFim)}\n**Canal dos eventos:** ${emojiText('canal')} ${e.canalId ? canalTexto(e.canalId) : 'usa o canal de avisos'}\n**Avisos do bot:** ${onOff(n.anunciosBot)}\n**Level-up:** ${onOff(a.levelUpEnabled)} • **Canal:** ${a.levelUpChannelId ? canalTexto(a.levelUpChannelId) : 'usa o canal de avisos ou o canal da mensagem'}\n**Respostas a menção:** ${onOff(a.mencaoEnabled)}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_avisos', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal de avisos', 'canal', 'Onde vão os avisos da Kurova', 'megafone'),
          opcaoMenu('Eventos agendados', 'eventos', 'Anúncios de criação, início e fim', 'calendario'),
          opcaoMenu('Level-up', 'levelup', 'Mensagem quando alguém sobe de nível', 'trofeu'),
          opcaoMenu('Respostas a menção: ligar/desligar', 'mencao', 'Responder quando mencionam @Kurova', 'ola'),
          opcaoMenu('Avisos do bot: ligar/desligar', 'anuncios', 'Permite os anúncios de eventos agendados', 'robo'),
        ),
    ),
  );
  return rodape(cont, 'avisos', '-# O lembrete de daily é por usuário (cada um define o seu no /daily) e não tem interruptor por servidor.', userId);
}

function containerAvisosEventos(guild, userId) {
  const c = getCentral(guild.id);
  const e = c.eventos;
  const cont = novoContainer(guild, tituloCategoria('calendario', 'Avisos e automações'), 'Anúncios de eventos agendados do Discord neste servidor.', 'Eventos agendados');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Canal próprio:** ${emojiText('canal')} ${canalTexto(e.canalId)}\n**Anunciar criação:** ${onOff(e.anunciarCriacao)}\n**Anunciar início:** ${onOff(e.anunciarInicio)}\n**Anunciar fim:** ${onOff(e.anunciarFim)}\n**Avisos do bot:** ${onOff(c.notificacoes.anunciosBot)}\n-# Sem canal próprio, os anúncios usam o canal de avisos. Para anunciar, **Avisos do bot** também precisa estar ligado.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_avisos_eventos', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal próprio dos eventos', 'canal', 'Onde a Kurova anuncia os eventos', 'canal'),
          opcaoMenu('Criação: ligar/desligar', 'criacao', 'Anunciar quando um evento é criado', 'calendario'),
          opcaoMenu('Início: ligar/desligar', 'inicio', 'Anunciar quando um evento começa', 'calendario'),
          opcaoMenu('Fim: ligar/desligar', 'fim', 'Anunciar quando um evento termina', 'calendario'),
        ),
    ),
  );
  return rodape(cont, 'avisos:eventos', null, userId);
}

function containerAvisosLevelUp(guild, userId) {
  const c = getCentral(guild.id);
  const a = c.automacoes;
  const cont = novoContainer(guild, tituloCategoria('trofeu', 'Avisos e automações'), 'Mensagem automática quando alguém sobe de nível neste servidor.', 'Level-up');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(a.levelUpEnabled)}\n**Canal:** ${emojiText('canal')} ${canalTexto(a.levelUpChannelId)}\n-# Sem canal próprio, usa o canal de avisos; sem canal de avisos, usa o canal da mensagem que deu o XP.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_avisos_levelup', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Level-up: ligar/desligar', 'toggle', 'Mensagem quando alguém sobe de nível', 'trofeu'),
          opcaoMenu('Canal do level-up', 'canal', 'Onde a mensagem de level-up vai', 'canal'),
        ),
    ),
  );
  return rodape(cont, 'avisos:levelup', '-# O level-up só aparece para quem ganha XP por mensagem neste servidor.', userId);
}

// ---------- Personalização ----------
function containerPersonalizacao(guild, userId) {
  const c = getCentral(guild.id);
  const corAtual = CORES_PAINEL.find((x) => x.hex === getCorPainel(guild.id));
  const visual = userId ? getVisualUsuario(userId) : null;
  const cont = novoContainer(guild, tituloCategoria('formato', 'Personalização'), 'Identidade da Kurova neste servidor e ajustes que são pessoais, não do servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Nome da moeda:** ${emojiText('moeda')} ${nomeMoeda(guild.id)}\n**Cor dos painéis:** ${emojiText('formato')} ${corAtual?.nome ?? 'Roxo (padrão)'}\n-# **Cor de fundo do /perfil:** por usuário, não do servidor — cada um escolhe a sua em /loja → Cor de fundo.${visual ? ` **A sua agora:** ${visual.corFundo ?? 'padrão do tema'}.` : ''}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_pers', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Nome da moeda', 'moeda', 'Mudar o nome da moeda neste servidor', 'moeda'),
          opcaoMenu('Cor dos painéis', 'cor', 'Cor de destaque dos painéis da central', 'formato'),
        ),
    ),
  );
  return rodape(cont, 'personalizacao', '-# A cor dos painéis vale para a central, os logs e a loja — os demais mantêm a cor própria de cada um.', userId);
}

function containerPersonalizacaoCor(guild, userId) {
  const atual = getCorPainel(guild.id);
  const c = novoContainer(guild, tituloCategoria('formato', 'Personalização'), 'Cor de destaque dos painéis da central neste servidor.', 'Cor dos painéis');
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Atual:** ${emojiText('formato')} ${CORES_PAINEL.find((x) => x.hex === atual)?.nome ?? 'Preto (padrão)'}`,
  ));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_pers_cor', userId))
        .setPlaceholder('Escolha uma cor')
        .addOptions(
          [
            opcaoMenu('Preto (padrão)', 'padrao', 'A cor clássica da Kurova', 'formato', atual === 0x111111),
            ...CORES_PAINEL.filter((x) => x.id !== 'preto').map((x) =>
              opcaoMenu(x.nome, x.id, `Painéis em ${x.nome.toLowerCase()}`, 'formato', x.hex === atual),
            ),
          ],
        ),
    ),
  );
  return rodape(c, 'personalizacao:cor', null, userId);
}

// ---------- Transferências ----------
function formatarTaxa(taxa) {
  return taxa === 0 ? 'desativada' : `${(taxa * 100).toFixed(1).replace('.', ',')}%`;
}

function containerYunaPay(guild, userId) {
  const l = getLimites(guild.id);
  const moeda = nomeMoeda(guild.id);
  const cont = novoContainer(guild, tituloCategoria('moeda', 'Transferências'), 'Limites das transferências neste servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Mínimo por transferência:** ${l.minimo} ${moeda}\n**Máximo por transferência:** ${l.maximo} ${moeda}\n**Limite diário:** ${l.limiteDiario === 0 ? 'sem limite' : `${l.limiteDiario} ${moeda}`}\n**Máx. transferências por dia:** ${l.maxTransferenciasDia === 0 ? 'sem limite' : l.maxTransferenciasDia}\n**Taxa:** ${formatarTaxa(l.taxa)}${l.taxa === 0 ? '' : '\n-# A taxa é cobrada do remetente, por cima do valor transferido.'}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_yunapay', userId))
        .setPlaceholder('Qual limite você quer ajustar?')
        .addOptions(
          opcaoMenu('Mínimo', 'minimo', `Atual: ${l.minimo} ${moeda}`, 'moeda'),
          opcaoMenu('Máximo', 'maximo', `Atual: ${l.maximo} ${moeda}`, 'moeda'),
          opcaoMenu('Limite diário', 'limiteDiario', l.limiteDiario === 0 ? 'Atual: sem limite (0)' : `Atual: ${l.limiteDiario} ${moeda}`, 'calendario'),
          opcaoMenu('Máx. transferências por dia', 'maxTransferenciasDia', l.maxTransferenciasDia === 0 ? 'Atual: sem limite (0)' : `Atual: ${l.maxTransferenciasDia}`, 'lista'),
          opcaoMenu('Taxa', 'taxa', `Atual: ${formatarTaxa(l.taxa)}`, 'grafico'),
        ),
    ),
  );
  return rodape(cont, 'yunapay', '-# Escolha um limite no menu e informe o novo valor. Limite diário e máx. por dia aceitam 0 para sem limite.', userId);
}

// ---------- Configurações gerais ----------
function containerGerais(guild, userId) {
  const c = getCentral(guild.id);
  const cont = novoContainer(guild, tituloCategoria('engrenagem', 'Gerais'), 'Interruptores gerais deste servidor e restauração.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**XP neste servidor:** ${onOff(c.gerais.xpEnabled)}${c.gerais.xpEnabled ? '' : '\n-# Com o XP desligado, ninguém ganha XP (mensagem, /daily, /trabalhar e Arena) e o /rank e o /leaderboard ficam desligados neste servidor; o XP já ganho continua salvo.'}\n-# **Economia:** sem interruptor por servidor — a economia é global por usuário.\n-# **Idioma:** sem suporte a outros idiomas — a Kurova só fala português por enquanto.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_geral', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('XP: ligar/desligar', 'xp', 'XP e comandos de nível neste servidor', 'trofeu'),
          opcaoMenu('Resetar a central', 'reset', 'Voltar os campos da central ao padrão', 'atualizar'),
        ),
    ),
  );
  return rodape(cont, 'gerais', '-# Resetar só afeta os campos da central. Boas-vindas e nome da moeda não são apagados.', userId);
}

function containerResetConfirmar(guild, userId) {
  const cont = novoContainer(guild, tituloCategoria('aviso', 'Gerais'), 'Volta ao padrão: despedidas, automod, cargos automáticos, avisos e automações, XP e cor dos painéis.', 'Resetar a central?');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    '**Não apaga:** boas-vindas, nome da moeda, logs nem dados de usuário (XP, moedas e inventário).',
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(cid('btn_cfg_reset_confirmar', userId)).setLabel('Sim, resetar').setStyle(ButtonStyle.Danger).setEmoji(emojiOption('atualizar')),
      new ButtonBuilder().setCustomId(cid('btn_cfg_reset_cancelar', userId)).setLabel('Cancelar').setStyle(ButtonStyle.Secondary).setEmoji(emojiOption('seta_esq')),
    ),
  );
  cont.addActionRowComponents(menuPrincipal('gerais:reset', userId));
  cont.addActionRowComponents(botoesNavegacao('gerais:reset', userId));
  return cont;
}

// ---------- Roteador de vistas ----------
function containerCentral(guild, vista = 'hub', ctx = {}) {
  const userId = ctx.userId;
  // Painéis antigos (Eventos/Automações/Notificações) caem nas
  // subvistas equivalentes da seção fundida.
  const v = normalizarVista(vista);
  if (v === 'logs' || String(v).startsWith('logs:')) {
    return containerLogs(guild, v, { userId, menuPrincipal, botoesNavegacao });
  }
  const c = getCentral(guild.id);
  switch (v) {
    case 'hub': return containerHub(guild, userId);
    case 'boas-vindas': return containerBoasVindas(guild, userId);
    case 'boas-vindas:canal': return containerEscolherCanalCfg(guild, v, 'canal', 'Boas-vindas', 'Escolher canal', 'Selecione abaixo o canal onde a Kurova vai dar boas-vindas.', 'menu_cfg_bv_canal', userId, getWelcomeChannelId(guild.id));
    case 'boas-vindas:formato': return containerBoasVindasFormato(guild, userId);
    case 'boas-vindas:apagar': return containerBoasVindasApagar(guild, userId);
    case 'despedidas': return containerDespedidas(guild, userId);
    case 'despedidas:canal': return containerEscolherCanalCfg(guild, v, 'canal', 'Despedidas', 'Escolher canal', 'Selecione abaixo o canal onde a Kurova vai se despedir.', 'menu_cfg_dp_canal', userId, c.despedidas.channelId, 'Sem canal próprio: usa o canal de boas-vindas ou o canal do sistema.');
    case 'despedidas:formato': return containerDespedidasFormato(guild, userId);
    case 'moderacao': return containerModeracao(guild, userId);
    case 'moderacao:canal': return containerEscolherCanalCfg(guild, v, 'canal', 'Moderação', 'Canal de avisos', 'Selecione abaixo o canal onde a Kurova avisa as remoções do automod.', 'menu_cfg_mod_canal', userId, c.automod.canalAvisosId, 'Sem canal de avisos: o aviso vai no canal da mensagem removida.');
    case 'moderacao:cargos': return containerEscolherCargosCfg(guild, v, 'escudo', 'Moderação', 'Cargos de moderação', 'Cargos isentos do automod (podem mandar links e palavras bloqueadas).', 'menu_cfg_mod_cargos', userId, c.automod.cargosMod);
    case 'cargos': return containerCargos(guild, userId);
    case 'cargos:cargos': return containerEscolherCargosCfg(guild, v, 'escudo', 'Cargos automáticos', null, 'Cargos que a Kurova dá para quem entra no servidor.', 'menu_cfg_cargos_roles', userId, c.cargosAuto.roleIds);
    case 'avisos': return containerAvisos(guild, userId);
    case 'avisos:canal': return containerEscolherCanalCfg(guild, v, 'megafone', 'Avisos e automações', 'Canal de avisos', 'Selecione abaixo o canal onde vão os avisos da Kurova.', 'menu_cfg_avisos_canal', userId, c.notificacoes.canalId, 'É o canal padrão dos anúncios de eventos e do level-up quando eles não têm canal próprio.');
    case 'avisos:eventos': return containerAvisosEventos(guild, userId);
    case 'avisos:eventos:canal': return containerEscolherCanalCfg(guild, v, 'calendario', 'Avisos e automações', 'Canal dos eventos', 'Selecione abaixo o canal próprio onde a Kurova anuncia os eventos agendados.', 'menu_cfg_avisos_eventos_canal', userId, c.eventos.canalId, 'Sem canal próprio, os anúncios usam o canal de avisos.');
    case 'avisos:levelup': return containerAvisosLevelUp(guild, userId);
    case 'avisos:levelup:canal': return containerEscolherCanalCfg(guild, v, 'canal', 'Avisos e automações', 'Canal do level-up', 'Selecione abaixo o canal próprio onde vai a mensagem de level-up.', 'menu_cfg_avisos_levelup_canal', userId, c.automacoes.levelUpChannelId, 'Sem canal próprio, usa o canal de avisos; sem canal de avisos, o canal da mensagem.');
    case 'personalizacao': return containerPersonalizacao(guild, ctx.userId);
    case 'personalizacao:cor': return containerPersonalizacaoCor(guild, userId);
    case 'yunapay': return containerYunaPay(guild, userId);
    case 'gerais': return containerGerais(guild, userId);
    case 'gerais:reset': return containerResetConfirmar(guild, userId);
    default: return containerHub(guild, userId);
  }
}

// Conta os componentes de primeiro nível do container (limite V2: 10).
function contarComponentes(container) {
  return container.toJSON().components.length;
}

module.exports = {
  SECOES,
  ORDEM_SECOES,
  VISTAS_LEGADAS,
  normalizarVista,
  avisosAtivo,
  containerCentral,
  containerHub,
  containerBoasVindas,
  containerDespedidas,
  containerModeracao,
  containerCargos,
  containerAvisos,
  containerAvisosEventos,
  containerAvisosLevelUp,
  containerPersonalizacao,
  containerYunaPay,
  containerGerais,
  containerResetConfirmar,
  menuPrincipal,
  botoesNavegacao,
  cid,
  contarAtivos,
  contarComponentes,
  NOME_FORMATO,
  NOME_APAGAR,
};
