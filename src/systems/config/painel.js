// Painéis Components V2 da Central de Configurações (/config).
// Regras V2: Section sempre com acessório (ou TextDisplay puro);
// container com no máximo 10 componentes; edição de mensagem V2
// nunca usa `content` legado; accent = cor dos painéis do servidor
// (config.corPainel, roxo por padrão).
// A seção Logs é parte da central: as subvistas vêm de
// systems/logs/painel.js, mas usam o menu principal, os botões de
// navegação e a pilha do /config (sem beco e sem comando separado).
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
  eventos: { nome: 'Eventos', emoji: 'calendario', descricao: 'Anúncios de eventos agendados do Discord' },
  automacoes: { nome: 'Automações', emoji: 'robo', descricao: 'Mensagens automáticas da Yuna' },
  personalizacao: { nome: 'Personalização', emoji: 'formato', descricao: 'Nome da moeda e cor dos painéis' },
  notificacoes: { nome: 'Notificações', emoji: 'megafone', descricao: 'Canal e avisos que a Yuna envia' },
  yunapay: { nome: 'Yuna Pay', emoji: 'moeda', descricao: 'Limites de transferências neste servidor' },
  gerais: { nome: 'Configurações gerais', emoji: 'engrenagem', descricao: 'XP do servidor e restauração' },
};
const ORDEM_SECOES = Object.keys(SECOES);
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

// Quantos módulos "ativos" (só os que têm on/off de verdade).
function contarAtivos(guild) {
  const c = getCentral(guild.id);
  const logs = logsStore.getConfig(guild.id);
  const ativos = [
    isWelcomeEnabled(guild.id),
    c.despedidas.enabled,
    Object.values(logs.categorias).some((x) => x.ativo),
    c.automod.enabled,
    c.cargosAuto.enabled,
    c.automacoes.levelUpEnabled,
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

function novoContainer(guild, titulo, subtitulo) {
  const c = new ContainerBuilder();
  const icone = guild?.iconURL?.({ size: 128 });
  if (icone) {
    c.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`# ${titulo}`),
          new TextDisplayBuilder().setContent(subtitulo),
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone)),
    );
  } else {
    c.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`# ${titulo}`),
      new TextDisplayBuilder().setContent(subtitulo),
    );
  }
  c.addSeparatorComponents(new SeparatorBuilder());
  return aplicarAccent(c, guild);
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
    `Configure a Yuna em **${guild.name}**. **${ativos}/${total}** módulos ativos.`,
  );
  const linhas = [
    `${emojiText('ola')} **Boas-vindas** — ${onOff(isWelcomeEnabled(guild.id))} • ${canalTexto(getWelcomeChannelId(guild.id))}`,
    `${emojiText('msg')} **Despedidas** — ${onOff(c.despedidas.enabled)} • ${canalTexto(c.despedidas.channelId)}`,
    `${emojiText('lista')} **Logs** — ${logsAtivas}/6 categorias ativas • ${logsAtivas > 0 ? 'configurado' : 'tudo desligado'}`,
    `${emojiText('martelo')} **Moderação** — ${onOff(c.automod.enabled)}${c.automod.enabled ? ` • avisos em ${canalTexto(c.automod.canalAvisosId)}` : ''}`,
    `${emojiText('escudo')} **Cargos automáticos** — ${onOff(c.cargosAuto.enabled)} • ${c.cargosAuto.roleIds.length} cargo(s)`,
    `${emojiText('calendario')} **Eventos** — ${c.eventos.canalId ? `anúncios em ${canalTexto(c.eventos.canalId)}` : 'sem canal de anúncios'}`,
    `${emojiText('robo')} **Automações** — level-up ${onOff(c.automacoes.levelUpEnabled)}`,
    `${emojiText('formato')} **Personalização** — moeda **${nomeMoeda(guild.id)}** • cor dos painéis ${CORES_PAINEL.find((x) => x.hex === getCorPainel(guild.id))?.nome ?? 'Roxo (padrão)'}`,
    `${emojiText('megafone')} **Notificações** — ${c.notificacoes.canalId ? `avisos em ${canalTexto(c.notificacoes.canalId)}` : 'sem canal de avisos'}`,
    `${emojiText('moeda')} **Yuna Pay** — mínimo ${getLimites(guild.id).minimo} • máximo ${getLimites(guild.id).maximo} ${nomeMoeda(guild.id)} • taxa ${getLimites(guild.id).taxa === 0 ? 'desativada' : `${String(getLimites(guild.id).taxa * 100).replace('.', ',')}%`}`,
    `${emojiText('engrenagem')} **Configurações gerais** — XP ${onOff(c.gerais.xpEnabled)}`,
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
  const c = novoContainer(guild, `${emojiText('ola')} Boas-vindas`, 'Mensagem enviada quando um novo membro entra neste servidor.');
  const ligado = isWelcomeEnabled(guild.id);
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(ligado)}\n**Canal:** ${emojiText('canal')} ${canalTexto(getWelcomeChannelId(guild.id))}\n**Formato:** ${emojiText('formato')} ${NOME_FORMATO[getWelcomeFormato(guild.id)]}\n**Apagar após:** ${emojiText('apagar')} ${NOME_APAGAR[getWelcomeApagarEm(guild.id)] ?? 'Nunca'}\n**Mensagem:** ${emojiText('msg')}\n${getWelcomeMessage(guild.id)}`,
  ));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_bv', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal', 'canal', 'Escolher onde a Yuna dá boas-vindas', 'canal'),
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

function containerEscolherCanalCfg(guild, vista, titulo, subtitulo, customId, userId) {
  const c = novoContainer(guild, titulo, subtitulo);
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
  const c = novoContainer(guild, `${emojiText('formato')} Formato da mensagem`, 'Como a mensagem de boas-vindas vai aparecer no canal?');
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
  const c = novoContainer(guild, `${emojiText('apagar')} Apagar depois`, 'A mensagem de boas-vindas some sozinha depois de um tempo?');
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
  const cont = novoContainer(guild, `${emojiText('msg')} Despedidas`, 'Mensagem enviada quando alguém sai do servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(d.enabled)}\n**Canal:** ${emojiText('canal')} ${canalTexto(d.channelId)}${d.channelId ? '' : ' (usa o canal de boas-vindas ou o canal do sistema)'}\n**Formato:** ${emojiText('formato')} ${NOME_FORMATO[d.formato]}\n**Mensagem:** ${emojiText('msg')}\n${d.message}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_dp', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal', 'canal', 'Escolher onde a Yuna se despede', 'canal'),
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
  const c = novoContainer(guild, `${emojiText('formato')} Formato da despedida`, 'Como a mensagem de despedida vai aparecer no canal?');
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
  const cont = novoContainer(guild, `${emojiText('martelo')} Moderação`, 'Automod de verdade: apaga a mensagem e avisa no canal de moderação.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Automod:** ${onOff(a.enabled)}\n**Canal de avisos:** ${emojiText('canal')} ${canalTexto(a.canalAvisosId)}${a.canalAvisosId ? '' : ' (avisa no canal da mensagem)'}\n**Bloquear convites:** ${onOff(a.bloquearConvites)}\n**Bloquear links:** ${onOff(a.bloquearLinks)}\n**Bloquear palavras:** ${onOff(a.bloquearPalavras)} • ${a.palavras.length} palavra(s)${a.palavras.length > 0 ? `: ${a.palavras.slice(0, 10).join(', ')}${a.palavras.length > 10 ? '…' : ''}` : ''}\n**Cargos de moderação (isentos do automod):** ${a.cargosMod.length > 0 ? a.cargosMod.map((id) => `<@&${id}>`).join(' ') : 'nenhum'}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_mod', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Ligar / Desligar automod', 'toggle', 'Ativar ou desativar o automod', 'toggle'),
          opcaoMenu('Canal de avisos', 'canal', 'Onde a Yuna avisa a remoção', 'canal'),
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
  const cont = novoContainer(guild, `${emojiText('escudo')} Cargos automáticos`, 'Cargos que a Yuna dá sozinha para quem entra no servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Status:** ${onOff(ca.enabled)}\n**Cargos:** ${ca.roleIds.length > 0 ? ca.roleIds.map((id) => `<@&${id}>`).join(' ') : 'nenhum cargo configurado'}\n\n-# A Yuna precisa da permissão Gerenciar Cargos e o cargo dela precisa estar acima dos cargos que ela vai dar. Cargos gerenciados por integrações (@everyone e de bots) não entram.`,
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

function containerEscolherCargosCfg(guild, vista, titulo, subtitulo, customId, userId) {
  const c = novoContainer(guild, titulo, subtitulo);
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

// ---------- Eventos ----------
function containerEventos(guild, userId) {
  const c = getCentral(guild.id);
  const e = c.eventos;
  const cont = novoContainer(guild, `${emojiText('calendario')} Eventos`, 'Anúncios de eventos agendados do Discord neste servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Canal de anúncios:** ${emojiText('canal')} ${canalTexto(e.canalId)}\n**Anunciar criação:** ${onOff(e.anunciarCriacao)}\n**Anunciar início:** ${onOff(e.anunciarInicio)}\n**Anunciar fim:** ${onOff(e.anunciarFim)}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_eventos', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal de anúncios', 'canal', 'Onde a Yuna anuncia os eventos', 'canal'),
          opcaoMenu('Criação: ligar/desligar', 'criacao', 'Anunciar quando um evento é criado', 'calendario'),
          opcaoMenu('Início: ligar/desligar', 'inicio', 'Anunciar quando um evento começa', 'calendario'),
          opcaoMenu('Fim: ligar/desligar', 'fim', 'Anunciar quando um evento termina', 'calendario'),
        ),
    ),
  );
  return rodape(cont, 'eventos', '-# Sem canal de anúncios, nenhum evento é anunciado. Os interruptores valem só neste servidor.', userId);
}

// ---------- Automações ----------
function containerAutomacoes(guild, userId) {
  const c = getCentral(guild.id);
  const a = c.automacoes;
  const cont = novoContainer(guild, `${emojiText('robo')} Automações`, 'Mensagens automáticas que a Yuna envia sozinha.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Mensagem de level-up:** ${onOff(a.levelUpEnabled)}\n**Canal do level-up:** ${emojiText('canal')} ${canalTexto(a.levelUpChannelId)}${a.levelUpChannelId ? '' : ' (usa o canal de avisos de Notificações ou o canal da mensagem)'}\n**Responder quando mencionam a Yuna:** ${onOff(a.mencaoEnabled)}`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_auto', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Level-up: ligar/desligar', 'levelup', 'Mensagem quando alguém sobe de nível', 'trofeu'),
          opcaoMenu('Canal do level-up', 'canal', 'Onde a mensagem de level-up vai', 'canal'),
          opcaoMenu('Menção: ligar/desligar', 'mencao', 'Responder quando mencionam @Yuna', 'ola'),
        ),
    ),
  );
  return rodape(cont, 'automacoes', '-# O level-up só aparece para quem ganha XP por mensagem neste servidor.', userId);
}

// ---------- Personalização ----------
function containerPersonalizacao(guild, userId) {
  const c = getCentral(guild.id);
  const corAtual = CORES_PAINEL.find((x) => x.hex === getCorPainel(guild.id));
  const visual = userId ? getVisualUsuario(userId) : null;
  const cont = novoContainer(guild, `${emojiText('formato')} Personalização`, 'A cara da Yuna neste servidor — e o que é só seu, não do servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Nome da moeda neste servidor:** ${emojiText('moeda')} **${nomeMoeda(guild.id)}**\n**Cor dos painéis neste servidor:** ${emojiText('formato')} ${corAtual?.nome ?? 'Roxo (padrão)'}\n\n**Cor de fundo do /perfil:** é POR USUÁRIO, não do servidor — cada um escolhe a sua em /loja → Cor de fundo.${visual ? `\nA sua agora: **${visual.corFundo ?? 'padrão do tema'}**` : ''}`,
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
  const c = novoContainer(guild, `${emojiText('formato')} Cor dos painéis`, 'Cor de destaque dos painéis da central neste servidor.');
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_pers_cor', userId))
        .setPlaceholder('Escolha uma cor')
        .addOptions(
          [
            opcaoMenu('Roxo (padrão)', 'padrao', 'A cor clássica da Yuna', 'formato', atual === 0x8b5cf6),
            ...CORES_PAINEL.filter((x) => x.id !== 'roxo').map((x) =>
              opcaoMenu(x.nome, x.id, `Painéis em ${x.nome.toLowerCase()}`, 'formato', x.hex === atual),
            ),
          ],
        ),
    ),
  );
  return rodape(c, 'personalizacao:cor', null, userId);
}

// ---------- Notificações ----------
function containerNotificacoes(guild, userId) {
  const c = getCentral(guild.id);
  const n = c.notificacoes;
  const cont = novoContainer(guild, `${emojiText('megafone')} Notificações`, 'Para onde vão os avisos da Yuna e o que ela pode anunciar.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Canal de avisos do bot:** ${emojiText('canal')} ${canalTexto(n.canalId)}${n.canalId ? '' : ' (sem canal: level-up e avisos usam o canal da mensagem)'}\n**Aviso de level-up:** ${onOff(c.automacoes.levelUpEnabled)} (o mesmo de Automações)\n**Anúncios do bot:** ${onOff(n.anunciosBot)} (anúncios de eventos agendados)`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_notif', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('Canal de avisos', 'canal', 'Onde vão os avisos da Yuna', 'canal'),
          opcaoMenu('Level-up: ligar/desligar', 'levelup', 'Aviso quando alguém sobe de nível', 'trofeu'),
          opcaoMenu('Anúncios do bot: ligar/desligar', 'anuncios', 'Anúncios de eventos agendados', 'megafone'),
        ),
    ),
  );
  return rodape(cont, 'notificacoes', '-# O lembrete de daily é por usuário (cada um define o seu no /daily) e não tem interruptor por servidor.', userId);
}

// ---------- Yuna Pay ----------
function formatarTaxa(taxa) {
  return taxa === 0 ? 'desativada' : `${(taxa * 100).toFixed(1).replace('.', ',')}%`;
}

function containerYunaPay(guild, userId) {
  const l = getLimites(guild.id);
  const moeda = nomeMoeda(guild.id);
  const cont = novoContainer(guild, `${emojiText('moeda')} Yuna Pay`, 'Limites das transferências neste servidor.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**Mínimo por transferência:** ${l.minimo} ${moeda}\n**Máximo por transferência:** ${l.maximo} ${moeda}\n**Limite diário:** ${l.limiteDiario === 0 ? 'sem limite' : `${l.limiteDiario} ${moeda}`}\n**Máx. transferências por dia:** ${l.maxTransferenciasDia === 0 ? 'sem limite' : l.maxTransferenciasDia}\n**Taxa:** ${formatarTaxa(l.taxa)}${l.taxa === 0 ? '' : ' (cobrada do remetente, por cima do valor)'}`,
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
  const cont = novoContainer(guild, `${emojiText('engrenagem')} Configurações gerais`, 'Interruptores gerais deste servidor e restauração.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `**XP neste servidor:** ${onOff(c.gerais.xpEnabled)}${c.gerais.xpEnabled ? '' : ' (ninguém ganha XP por mensagem; o XP antigo continua salvo)'}\n**Economia neste servidor:** sem interruptor por servidor — a economia é global por usuário e os comandos não têm como ser desligados por servidor sem tocar cada comando.\n**Idioma do servidor:** sem suporte — a Yuna só fala português por enquanto.`,
  ));
  cont.addSeparatorComponents(new SeparatorBuilder());
  cont.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_cfg_geral', userId))
        .setPlaceholder('O que você quer configurar?')
        .addOptions(
          opcaoMenu('XP: ligar/desligar', 'xp', 'Ganho de XP por mensagem neste servidor', 'trofeu'),
          opcaoMenu('Resetar a central', 'reset', 'Voltar os campos da central ao padrão', 'atualizar'),
        ),
    ),
  );
  return rodape(cont, 'gerais', '-# Resetar só afeta os campos da central. Boas-vindas e nome da moeda não são apagados.', userId);
}

function containerResetConfirmar(guild, userId) {
  const cont = novoContainer(guild, `${emojiText('aviso')} Resetar a central?`, 'Volta ao padrão: despedidas, automod, cargos automáticos, eventos, automações, notificações, XP e cor dos painéis.');
  cont.addTextDisplayComponents(new TextDisplayBuilder().setContent(
    'Isso **não apaga** as boas-vindas, o nome da moeda, os logs nem nenhum dado de usuário (XP, moedas, inventário).',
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
  if (vista === 'logs' || String(vista).startsWith('logs:')) {
    return containerLogs(guild, vista, { userId, menuPrincipal, botoesNavegacao });
  }
  switch (vista) {
    case 'hub': return containerHub(guild, userId);
    case 'boas-vindas': return containerBoasVindas(guild, userId);
    case 'boas-vindas:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('canal')} Escolher canal`, 'Seleciona abaixo o canal onde a Yuna vai dar boas-vindas.', 'menu_cfg_bv_canal', userId);
    case 'boas-vindas:formato': return containerBoasVindasFormato(guild, userId);
    case 'boas-vindas:apagar': return containerBoasVindasApagar(guild, userId);
    case 'despedidas': return containerDespedidas(guild, userId);
    case 'despedidas:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('canal')} Escolher canal`, 'Seleciona abaixo o canal onde a Yuna vai se despedir.', 'menu_cfg_dp_canal', userId);
    case 'despedidas:formato': return containerDespedidasFormato(guild, userId);
    case 'moderacao': return containerModeracao(guild, userId);
    case 'moderacao:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('canal')} Canal de avisos`, 'Seleciona abaixo o canal onde a Yuna avisa as remoções do automod.', 'menu_cfg_mod_canal', userId);
    case 'moderacao:cargos': return containerEscolherCargosCfg(guild, vista, `${emojiText('escudo')} Cargos de moderação`, 'Cargos isentos do automod (podem mandar links e palavras bloqueadas).', 'menu_cfg_mod_cargos', userId);
    case 'cargos': return containerCargos(guild, userId);
    case 'cargos:cargos': return containerEscolherCargosCfg(guild, vista, `${emojiText('escudo')} Cargos automáticos`, 'Cargos que a Yuna dá para quem entra no servidor.', 'menu_cfg_cargos_roles', userId);
    case 'eventos': return containerEventos(guild, userId);
    case 'eventos:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('calendario')} Canal de anúncios`, 'Seleciona abaixo o canal onde a Yuna anuncia os eventos agendados.', 'menu_cfg_eventos_canal', userId);
    case 'automacoes': return containerAutomacoes(guild, userId);
    case 'automacoes:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('canal')} Canal do level-up`, 'Seleciona abaixo o canal onde vai a mensagem de level-up.', 'menu_cfg_auto_canal', userId);
    case 'personalizacao': return containerPersonalizacao(guild, ctx.userId);
    case 'personalizacao:cor': return containerPersonalizacaoCor(guild, userId);
    case 'notificacoes': return containerNotificacoes(guild, userId);
    case 'notificacoes:canal': return containerEscolherCanalCfg(guild, vista, `${emojiText('megafone')} Canal de avisos`, 'Seleciona abaixo o canal onde vão os avisos da Yuna.', 'menu_cfg_notif_canal', userId);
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
  containerCentral,
  containerHub,
  containerBoasVindas,
  containerDespedidas,
  containerModeracao,
  containerCargos,
  containerEventos,
  containerAutomacoes,
  containerPersonalizacao,
  containerNotificacoes,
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
