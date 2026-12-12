// Painéis Components V2 de confirmação do /kick, /ban e /clear.
// Padrão da casa (igual /autorole e /antiraid): container padrão do
// Discord, SEM accent, título "## emoji Nome - Kurova", pontinhos
// •/◦, detalhes em -#, container com no máximo 10 componentes.
//
// Nada é punido/apagado no comando: o comando valida, guarda a ação
// pendente em memória (token no customId) e mostra o painel efêmero.
// Só o clique em Confirmar (handler em
// src/events/punicaoInteractions.js) executa, revalidando tudo.
// Estado em memória de propósito: painel efêmero não sobrevive a
// restart — se a Kurova reiniciar, o clique responde "expirado" e a
// pessoa roda o comando de novo. Nenhum dado vai para src/data.
const crypto = require('node:crypto');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  PermissionFlagsBits,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  escapeMarkdown,
} = require('discord.js');
const { emojiText, emojiOption } = require('../../utils/emojis');

// ------------------------------------------------------------------
// Constantes
// ------------------------------------------------------------------

const EXPIRACAO_MS = 10 * 60 * 1000; // painel vale por 10 minutos

// Janelas de apagar mensagens recentes no /ban (deleteMessageSeconds).
const OPCOES_APAGAR_BAN = [
  { valor: 0, rotulo: 'Não apagar', descricao: 'Mantém as mensagens recentes do usuário.' },
  { valor: 60 * 60, rotulo: '1 hora', descricao: 'Apaga as mensagens da última hora.' },
  { valor: 6 * 60 * 60, rotulo: '6 horas', descricao: 'Apaga as mensagens das últimas 6 horas.' },
  { valor: 12 * 60 * 60, rotulo: '12 horas', descricao: 'Apaga as mensagens das últimas 12 horas.' },
  { valor: 24 * 60 * 60, rotulo: '1 dia', descricao: 'Apaga as mensagens do último dia.' },
  { valor: 3 * 24 * 60 * 60, rotulo: '3 dias', descricao: 'Apaga as mensagens dos últimos 3 dias.' },
  { valor: 7 * 24 * 60 * 60, rotulo: '7 dias', descricao: 'Apaga as mensagens dos últimos 7 dias.' },
];

// Filtros do /clear. 'usuario' não entra no select: só aparece quando
// a opção usuario foi passada no comando (filtro fixo, sem select).
const FILTROS_CLEAR = {
  todas: { rotulo: 'Todas', descricao: 'Apaga as mensagens mais recentes do canal.', emoji: 'msg' },
  bots: { rotulo: 'Só bots', descricao: 'Apaga só mensagens enviadas por bots.', emoji: 'robo' },
  links: { rotulo: 'Só links', descricao: 'Apaga só mensagens com links.', emoji: 'mundo' },
  imagens: { rotulo: 'Só imagens', descricao: 'Apaga só mensagens com imagens anexadas.', emoji: 'quadro' },
  usuario: { rotulo: 'Só deste usuário', descricao: '', emoji: 'usuario' },
};

const INFO_TIPO = {
  kick: {
    emoji: 'bota',
    tituloConfirmar: 'Expulsar membro',
    tituloResultado: 'Membro expulso',
    rotuloConfirmar: 'Confirmar expulsão',
    permissao: PermissionFlagsBits.KickMembers,
    nomePermissao: 'Expulsar Membros',
    verboPassado: 'expulso(a)',
    substantivo: 'expulsão',
  },
  ban: {
    emoji: 'martelo',
    tituloConfirmar: 'Banir membro',
    tituloResultado: 'Membro banido',
    rotuloConfirmar: 'Confirmar banimento',
    permissao: PermissionFlagsBits.BanMembers,
    nomePermissao: 'Banir Membros',
    verboPassado: 'banido(a)',
    substantivo: 'banimento',
  },
  clear: {
    emoji: 'vassoura',
    tituloConfirmar: 'Apagar mensagens',
    tituloResultado: 'Mensagens apagadas',
    rotuloConfirmar: 'Confirmar exclusão',
    permissao: PermissionFlagsBits.ManageMessages,
    nomePermissao: 'Gerenciar Mensagens',
    substantivo: 'exclusão',
  },
};

// ------------------------------------------------------------------
// Estado pendente (memória)
// ------------------------------------------------------------------
// pendente = {
//   token, tipo: 'kick'|'ban'|'clear', guildId, executorId,
//   alvoId, alvoTag, motivo, deleteMessageSeconds,   // kick/ban
//   canalId, quantidade, filtro,                     // clear
//   criadoEm, estado: 'pendente'|'executando'|'concluido'|'cancelado',
// }
const pendentes = new Map();

function limparExpirados(agora = Date.now()) {
  for (const [token, p] of pendentes) {
    if (agora - p.criadoEm > EXPIRACAO_MS) pendentes.delete(token);
  }
}

function criarPendente(dados) {
  limparExpirados();
  const token = crypto.randomBytes(6).toString('hex');
  const pendente = {
    deleteMessageSeconds: 0,
    filtro: 'todas',
    ...dados,
    token,
    criadoEm: Date.now(),
    estado: 'pendente',
  };
  pendentes.set(token, pendente);
  return pendente;
}

function obterPendente(token) {
  const pendente = pendentes.get(token) ?? null;
  if (!pendente) return null;
  if (Date.now() - pendente.criadoEm > EXPIRACAO_MS) {
    pendentes.delete(token);
    return null;
  }
  return pendente;
}

function encerrarPendente(pendente, estado) {
  pendente.estado = estado;
  pendentes.delete(pendente.token);
}

// customIds: btn_punicao_<acao>:<token>:<executorId> e
// menu_punicao_<acao>:<token>:<executorId>. Executor embutido no
// padrão da casa; token liga o clique à ação pendente em memória.
function cid(acao, pendente) {
  return `${acao}:${pendente.token}:${pendente.executorId}`;
}

function analisarCustomId(customId) {
  const partes = String(customId ?? '').split(':');
  if (partes.length !== 3) return null;
  const [base, token, executorId] = partes;
  if (!base.startsWith('btn_punicao_') && !base.startsWith('menu_punicao_')) return null;
  return { base, token, executorId };
}

// ------------------------------------------------------------------
// Containers
// ------------------------------------------------------------------

function cabecalho(container, emoji, titulo, avatarUrl) {
  const texto = `## ${emojiText(emoji)} ${titulo} - Kurova`;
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

function opcaoMenu(label, value, descricao, emoji, padrao = false) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label)
    .setValue(value)
    .setDescription(descricao)
    .setDefault(padrao);
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

function botoesConfirmacao(pendente) {
  const info = INFO_TIPO[pendente.tipo];
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid('btn_punicao_confirmar', pendente))
      .setLabel(info.rotuloConfirmar)
      .setStyle(ButtonStyle.Danger)
      .setEmoji(emojiOption(info.emoji)),
    new ButtonBuilder()
      .setCustomId(cid('btn_punicao_cancelar', pendente))
      .setLabel('Cancelar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('status_off')),
  );
}

function rotuloApagarBan(segundos) {
  return OPCOES_APAGAR_BAN.find((o) => o.valor === segundos)?.rotulo ?? 'Não apagar';
}

function rotuloFiltro(pendente) {
  if (pendente.filtro === 'usuario') return `Só mensagens de <@${pendente.alvoId}>`;
  return FILTROS_CLEAR[pendente.filtro]?.rotulo ?? 'Todas';
}

function containerConfirmacaoPunicao(pendente, guild, avatarUrl = null) {
  const info = INFO_TIPO[pendente.tipo];
  const container = new ContainerBuilder();
  cabecalho(container, info.emoji, info.tituloConfirmar, avatarUrl);
  const linhas = [
    `• **Confirme o ${info.substantivo}**`,
    `  ◦ **Usuário:** ${escapeMarkdown(pendente.alvoTag)} (<@${pendente.alvoId}>)`,
    `  ◦ **Motivo:** ${escapeMarkdown(pendente.motivo)}`,
    `  ◦ **Servidor:** ${escapeMarkdown(guild.name)}`,
  ];
  if (pendente.tipo === 'ban') {
    linhas.push(`  ◦ **Apagar mensagens recentes:** \`${rotuloApagarBan(pendente.deleteMessageSeconds)}\``);
    if (pendente.foraDoServidor) {
      linhas.push('-# Este usuário não está no servidor. O banimento vale mesmo assim e impede a entrada dele.');
    }
  }
  linhas.push('-# O usuário receberá uma mensagem direta com o motivo antes da punição, quando possível.');
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (pendente.tipo === 'ban') {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(cid('menu_punicao_apagar', pendente))
          .setPlaceholder('Apagar mensagens recentes do usuário?')
          .addOptions(OPCOES_APAGAR_BAN.map((o) => opcaoMenu(
            o.rotulo,
            String(o.valor),
            o.descricao,
            o.valor === 0 ? 'status_off' : 'relogio',
            o.valor === pendente.deleteMessageSeconds,
          ))),
      ),
    );
  }
  container.addActionRowComponents(botoesConfirmacao(pendente));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent('-# Apenas quem executou o comando pode confirmar ou cancelar.'));
  return container;
}

function containerConfirmacaoClear(pendente, guild, avatarUrl = null) {
  const info = INFO_TIPO.clear;
  const container = new ContainerBuilder();
  cabecalho(container, info.emoji, info.tituloConfirmar, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Confirme a exclusão**',
    `  ◦ **Canal:** <#${pendente.canalId}>`,
    `  ◦ **Quantidade:** até **${pendente.quantidade}** ${pendente.quantidade === 1 ? 'mensagem' : 'mensagens'}`,
    `  ◦ **Filtro:** ${rotuloFiltro(pendente)}`,
    '-# Só é possível apagar mensagens com menos de 14 dias. Mensagens mais antigas permanecem no canal.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  // Com usuario no comando o filtro é fixo nesse usuário e o select
  // some; sem usuario, o select escolhe o filtro antes de confirmar.
  if (pendente.filtro !== 'usuario') {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(cid('menu_punicao_filtro', pendente))
          .setPlaceholder('Selecione o filtro das mensagens.')
          .addOptions(Object.entries(FILTROS_CLEAR)
            .filter(([valor]) => valor !== 'usuario')
            .map(([valor, f]) => opcaoMenu(f.rotulo, valor, f.descricao, f.emoji, valor === pendente.filtro))),
      ),
    );
  }
  container.addActionRowComponents(botoesConfirmacao(pendente));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent('-# Apenas quem executou o comando pode confirmar ou cancelar.'));
  return container;
}

function containerConfirmacao(pendente, guild, avatarUrl = null) {
  return pendente.tipo === 'clear'
    ? containerConfirmacaoClear(pendente, guild, avatarUrl)
    : containerConfirmacaoPunicao(pendente, guild, avatarUrl);
}

function timestamp(agora = Date.now()) {
  return `<t:${Math.floor(agora / 1000)}:f>`;
}

function containerResultadoPunicao(pendente, { dmEnviada = false, agora = Date.now() } = {}) {
  const info = INFO_TIPO[pendente.tipo];
  const container = new ContainerBuilder();
  cabecalho(container, info.emoji, info.tituloResultado, null);
  const linhas = [
    `• **${pendente.tipo === 'ban' ? 'Banimento' : 'Expulsão'} concluída**`,
    `  ◦ **Usuário:** ${escapeMarkdown(pendente.alvoTag)} (<@${pendente.alvoId}>)`,
    `  ◦ **Motivo:** ${escapeMarkdown(pendente.motivo)}`,
  ];
  if (pendente.tipo === 'ban') {
    linhas.push(pendente.deleteMessageSeconds > 0
      ? `  ◦ **Mensagens recentes apagadas:** últimas \`${rotuloApagarBan(pendente.deleteMessageSeconds)}\``
      : '  ◦ **Mensagens recentes apagadas:** `nenhuma`');
  }
  linhas.push(`-# ${pendente.tipo === 'ban' ? 'Banido' : 'Expulso'} por <@${pendente.executorId}> em ${timestamp(agora)}.`);
  linhas.push(dmEnviada
    ? '-# O usuário foi avisado por mensagem direta antes da punição.'
    : '-# Não foi possível avisar o usuário por mensagem direta.');
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  return container;
}

function containerResultadoClear(pendente, resultado, agora = Date.now()) {
  const { apagadas, antigas, haAntigas, antigasIncompleto } = resultado;
  const container = new ContainerBuilder();
  cabecalho(container, 'vassoura', apagadas > 0 ? 'Mensagens apagadas' : 'Nenhuma mensagem apagada', null);
  const linhas = apagadas > 0
    ? [
      '• **Exclusão concluída**',
      `  ◦ **Apagadas:** **${apagadas}** ${apagadas === 1 ? 'mensagem' : 'mensagens'}`,
      `  ◦ **Canal:** <#${pendente.canalId}>`,
      `  ◦ **Filtro:** ${rotuloFiltro(pendente)}`,
    ]
    : [
      '• **Nenhuma mensagem foi apagada**',
      `  ◦ **Canal:** <#${pendente.canalId}>`,
      `  ◦ **Filtro:** ${rotuloFiltro(pendente)}`,
    ];
  if (antigas > 0) {
    linhas.push(`-# ${antigasIncompleto ? 'Pelo menos ' : ''}${antigas} ${antigas === 1 ? 'mensagem era antiga demais' : 'mensagens eram antigas demais'} (14+ dias) e ${antigas === 1 ? 'permaneceu' : 'permaneceram'} no canal.`);
  } else if (haAntigas) {
    linhas.push('-# Algumas mensagens eram antigas demais (14+ dias) e permaneceram no canal.');
  } else if (apagadas === 0) {
    linhas.push('-# Não havia mensagens recentes correspondentes ao filtro neste canal.');
  }
  linhas.push(`-# Executado por <@${pendente.executorId}> em ${timestamp(agora)}.`);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  return container;
}

function containerCancelado(pendente, agora = Date.now()) {
  const info = INFO_TIPO[pendente.tipo];
  const container = new ContainerBuilder();
  cabecalho(container, info.emoji, info.tituloConfirmar, null);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Ação cancelada**',
    pendente.tipo === 'clear'
      ? '  ◦ Nenhuma mensagem foi apagada.'
      : '  ◦ Nenhuma punição foi aplicada.',
    `-# Cancelado por <@${pendente.executorId}> em ${timestamp(agora)}.`,
  ].join('\n')));
  return container;
}

function containerErro(pendente, mensagem) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Não foi possível concluir', null);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **A ação não foi executada**',
    `  ◦ ${mensagem}`,
    '-# Verifique as permissões e tente novamente.',
  ].join('\n')));
  return container;
}

// DM ao punido, enviada ANTES da punição. Container simples, sem
// botões. Falha de DM (fechada, sem servidor em comum) nunca bloqueia.
function containerDmPunicao(pendente, guild) {
  const info = INFO_TIPO[pendente.tipo];
  const container = new ContainerBuilder();
  cabecalho(container, info.emoji, `Você foi ${info.verboPassado}`, null);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${pendente.tipo === 'ban' ? 'Banimento' : 'Expulsão'} em ${escapeMarkdown(guild.name)}**`,
    `  ◦ **Servidor:** ${escapeMarkdown(guild.name)}`,
    `  ◦ **Motivo:** ${escapeMarkdown(pendente.motivo)}`,
    `  ◦ **Tipo:** ${pendente.tipo === 'ban' ? 'Banimento' : 'Expulsão'}`,
    '-# Mensagem automática da Kurova, enviada no momento da punição.',
  ].join('\n')));
  return container;
}

// ------------------------------------------------------------------
// Validações (comando e clique em Confirmar usam as mesmas)
// ------------------------------------------------------------------

function temPermissao(memberPermissions, flag) {
  return !!memberPermissions && typeof memberPermissions.has === 'function' && memberPermissions.has(flag);
}

async function buscarMembro(guild, userId) {
  const emCache = guild.members?.cache?.get?.(userId);
  if (emCache) return emCache;
  if (typeof guild.members?.fetch === 'function') {
    return guild.members.fetch(userId).catch(() => null);
  }
  return null;
}

// Valida kick/ban. Retorna { ok:true, member|null } (member null só
// no ban de quem está fora do servidor) ou { ok:false, erro }.
async function validarPunicao({ guild, executorId, executorMember, memberPermissions, botId, tipo, alvoId }) {
  const info = INFO_TIPO[tipo];
  if (!guild) return { ok: false, erro: 'Este comando só funciona dentro de um servidor.' };
  if (!temPermissao(memberPermissions, info.permissao)) {
    return { ok: false, erro: `Você não tem a permissão "${info.nomePermissao}" neste servidor.` };
  }
  if (alvoId === executorId) {
    return { ok: false, erro: `Você não pode aplicar ${info.substantivo} em si mesmo.` };
  }
  if (botId && alvoId === botId) {
    return { ok: false, erro: 'Não é possível punir a Kurova.' };
  }
  if (alvoId === guild.ownerId) {
    return { ok: false, erro: 'Não é possível punir o dono do servidor.' };
  }

  const member = await buscarMembro(guild, alvoId);
  if (tipo === 'kick' && !member) {
    return { ok: false, erro: 'Esse usuário não está no servidor.' };
  }
  if (member) {
    // Hierarquia do executor: precisa estar acima do alvo. Dono do
    // servidor e administradores são a exceção (padrão da casa).
    const executorEhDono = executorId === guild.ownerId;
    const executorEhAdmin = temPermissao(memberPermissions, PermissionFlagsBits.Administrator);
    const posExecutor = executorMember?.roles?.highest?.position;
    const posAlvo = member.roles?.highest?.position;
    if (!executorEhDono && !executorEhAdmin
      && Number.isFinite(posExecutor) && Number.isFinite(posAlvo)
      && posExecutor <= posAlvo) {
      return { ok: false, erro: 'Você não pode punir um membro com cargo igual ou superior ao seu.' };
    }
    // Hierarquia/permissão da Kurova (kickable/bannable já incluem
    // permissão do bot, posição do cargo dela e dono do servidor).
    if (tipo === 'kick' && member.kickable === false) {
      return { ok: false, erro: 'Não é possível expulsar esse membro: verifique a permissão e a posição do cargo da Kurova.' };
    }
    if (tipo === 'ban' && member.bannable === false) {
      return { ok: false, erro: 'Não é possível banir esse membro: verifique a permissão e a posição do cargo da Kurova.' };
    }
  } else {
    // Hackban (alvo fora do servidor): sem member não há bannable,
    // então confere a permissão da Kurova diretamente.
    const permissoesBot = guild.members?.me?.permissions;
    if (permissoesBot && !temPermissao(permissoesBot, PermissionFlagsBits.BanMembers)) {
      return { ok: false, erro: 'A Kurova não tem a permissão "Banir Membros" neste servidor.' };
    }
  }
  return { ok: true, member };
}

// ------------------------------------------------------------------
// Execução kick/ban (chamada só pelo clique em Confirmar)
// ------------------------------------------------------------------

async function executarPunicao(interaction, pendente) {
  const guild = interaction.guild;
  const validacao = await validarPunicao({
    guild,
    executorId: pendente.executorId,
    executorMember: interaction.member,
    memberPermissions: interaction.memberPermissions,
    botId: interaction.client?.user?.id,
    tipo: pendente.tipo,
    alvoId: pendente.alvoId,
  });
  if (!validacao.ok) return { ok: false, erro: validacao.erro };
  const member = validacao.member;

  // DM antes da punição, quando o alvo está no servidor (fora dele
  // não há servidor em comum e a DM falharia de qualquer forma).
  let dmEnviada = false;
  if (member?.user && typeof member.user.send === 'function') {
    try {
      await member.user.send({
        components: [containerDmPunicao(pendente, guild)],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
      });
      dmEnviada = true;
    } catch {
      dmEnviada = false; // DM fechada não bloqueia a punição
    }
  }

  try {
    if (pendente.tipo === 'kick') {
      await member.kick(pendente.motivo);
    } else {
      await guild.members.ban(pendente.alvoId, {
        reason: pendente.motivo,
        deleteMessageSeconds: pendente.deleteMessageSeconds,
      });
    }
  } catch (err) {
    console.error(`[punicao] Falha ao executar ${pendente.tipo}:`, err);
    return { ok: false, erro: 'O Discord recusou a punição. Verifique as permissões da Kurova e tente novamente.', dmEnviada };
  }
  return { ok: true, dmEnviada };
}

// ------------------------------------------------------------------
// Execução do /clear
// ------------------------------------------------------------------
// O Discord só apaga 100 mensagens por chamada e só as com menos de
// 14 dias. Para limpar até 500, repete em lotes de 100 com pausa
// entre eles. Sem filtro usa bulkDelete(quantidade) direto; com
// filtro busca em lotes e apaga só as que correspondem.

const POR_LOTE = 100;
const MAX_TOTAL_CLEAR = 500;
const IDADE_MAXIMA_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_BUSCAS = 50; // teto de lotes buscados ao filtrar
let pausaEntreLotesMs = 1000;

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Só para os testes não esperarem a pausa real entre lotes.
function definirPausaEntreLotes(ms) {
  pausaEntreLotesMs = ms;
}

const REGEX_LINK = /(https?:\/\/|www\.)\S+/i;

function correspondeFiltro(mensagem, pendente) {
  switch (pendente.filtro) {
    case 'bots':
      return mensagem.author?.bot === true;
    case 'links':
      return typeof mensagem.content === 'string' && REGEX_LINK.test(mensagem.content);
    case 'imagens': {
      const anexos = mensagem.attachments ? [...mensagem.attachments.values()] : [];
      return anexos.some((a) => (typeof a.contentType === 'string' && a.contentType.startsWith('image/'))
        || /\.(png|jpe?g|gif|webp|bmp)$/i.test(a.name ?? a.url ?? ''));
    }
    case 'usuario':
      return mensagem.author?.id === pendente.alvoId;
    default:
      return true;
  }
}

// Retorna { apagadas, antigas, haAntigas, antigasIncompleto }.
// Em erro no meio, lança com err.apagadas = quantas já foram.
async function executarClear(canal, pendente) {
  const qtd = pendente.quantidade;
  let apagadas = 0;
  let antigas = 0;
  let haAntigas = false;
  let antigasIncompleto = false;
  try {
    if (pendente.filtro === 'todas') {
      let restante = qtd;
      while (restante > 0) {
        const lote = await canal.bulkDelete(Math.min(POR_LOTE, restante), true);
        apagadas += lote.size;
        restante -= lote.size;
        if (lote.size === 0) break; // canal vazio ou só mensagens com 14+ dias
        if (restante > 0) await esperar(pausaEntreLotesMs);
      }
      if (apagadas < qtd) {
        // Conta as antigas que sobraram. Exato só até 100: acima
        // disso, só dá para afirmar que há antigas.
        const restantes = await canal.messages.fetch({ limit: POR_LOTE });
        const velhas = [...restantes.values()]
          .filter((m) => Date.now() - m.createdTimestamp >= IDADE_MAXIMA_MS).length;
        if (restantes.size < POR_LOTE) antigas = velhas;
        else if (velhas > 0) haAntigas = true;
      }
    } else {
      let antesDe = null;
      let buscas = 0;
      while (apagadas < qtd && buscas < MAX_BUSCAS) {
        buscas += 1;
        const buscadas = await canal.messages.fetch({
          limit: POR_LOTE,
          ...(antesDe ? { before: antesDe } : {}),
        });
        if (buscadas.size === 0) break;
        antesDe = buscadas.last().id;
        const recentes = [];
        for (const m of buscadas.values()) {
          if (!correspondeFiltro(m, pendente)) continue;
          if (Date.now() - m.createdTimestamp < IDADE_MAXIMA_MS) recentes.push(m);
          else antigas += 1; // corresponde ao filtro, mas é antiga demais
        }
        const loteAlvo = recentes.slice(0, qtd - apagadas);
        if (loteAlvo.length > 0) {
          const lote = await canal.bulkDelete(loteAlvo, true);
          apagadas += lote.size;
          antigas += loteAlvo.length - lote.size;
          if (apagadas < qtd) await esperar(pausaEntreLotesMs);
        }
        if (buscadas.size < POR_LOTE) break; // chegou no fim do canal
        const algumaRecente = [...buscadas.values()]
          .some((m) => Date.now() - m.createdTimestamp < IDADE_MAXIMA_MS);
        if (!algumaRecente) {
          // O resto do canal é só mensagem antiga: a contagem de
          // antigas do filtro pode continuar além deste lote.
          if (antigas > 0) antigasIncompleto = true;
          break;
        }
        if (buscas >= MAX_BUSCAS && antigas > 0) antigasIncompleto = true;
      }
    }
  } catch (err) {
    err.apagadas = apagadas;
    throw err;
  }
  return { apagadas, antigas, haAntigas, antigasIncompleto };
}

// Abertura do painel pelo /kick e /ban: valida, guarda o pendente e
// responde com a confirmação efêmera. Nenhuma punição aqui.
async function abrirPainelPunicao(interaction, tipo) {
  if (!interaction.guild) {
    return interaction.reply({
      content: `${emojiText('status_off')} Este comando só funciona dentro de um servidor.`,
      flags: MessageFlags.Ephemeral,
    });
  }
  const user = interaction.options.getUser('usuario');
  const motivo = interaction.options.getString('motivo') ?? 'Sem motivo';
  const validacao = await validarPunicao({
    guild: interaction.guild,
    executorId: interaction.user.id,
    executorMember: interaction.member,
    memberPermissions: interaction.memberPermissions,
    botId: interaction.client?.user?.id,
    tipo,
    alvoId: user.id,
  });
  if (!validacao.ok) {
    return interaction.reply({
      content: `${emojiText('status_off')} ${validacao.erro}`,
      flags: MessageFlags.Ephemeral,
    });
  }
  const pendente = criarPendente({
    tipo,
    guildId: interaction.guild.id,
    executorId: interaction.user.id,
    alvoId: user.id,
    alvoTag: user.tag ?? user.username ?? user.id,
    motivo,
    foraDoServidor: !validacao.member,
  });
  const avatarUrl = interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
  return interaction.reply({
    components: [containerConfirmacao(pendente, interaction.guild, avatarUrl)],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  });
}

module.exports = {
  EXPIRACAO_MS,
  OPCOES_APAGAR_BAN,
  FILTROS_CLEAR,
  INFO_TIPO,
  MAX_TOTAL_CLEAR,
  criarPendente,
  obterPendente,
  encerrarPendente,
  analisarCustomId,
  containerConfirmacao,
  containerResultadoPunicao,
  containerResultadoClear,
  containerCancelado,
  containerErro,
  containerDmPunicao,
  validarPunicao,
  abrirPainelPunicao,
  executarPunicao,
  executarClear,
  correspondeFiltro,
  definirPausaEntreLotes,
  rotuloFiltro,
  rotuloApagarBan,
};
