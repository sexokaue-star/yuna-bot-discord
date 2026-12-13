// Evento: interações dos tickets (configuração no /ticket, painel
// público e botões dentro do ticket). Listener separado; só trata
// customIds menu_ticket*/btn_ticket*/modal_ticket* e ignora o resto.
// Configuração: só quem abriu o /ticket e é administrador.
// Painel público e botões do ticket: sem executor no customId —
// quem pode agir é decidido pelo estado gravado em tickets.json
// (dono do ticket ou equipe), então tudo continua funcionando
// depois de restart/deploy.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ChannelType,
  Events,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const store = require('../systems/tickets/store');
const {
  containerTicketConfig,
  containerTicketVista,
  containerTicketCategorias,
  containerTicketCategoria,
  payloadPainelPublico,
  payloadTicketAberto,
  containerConfirmar,
} = require('../systems/tickets/painel');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

// Trava anti clique-duplo enquanto um ticket está sendo criado.
const abrindo = new Set();

function ehTicket(cid) {
  return cid.startsWith('menu_ticket') || cid.startsWith('btn_ticket_') || cid.startsWith('modal_ticket');
}

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

function cargosDoExecutor(interaction) {
  const cache = interaction.member?.roles?.cache;
  if (!cache) return [];
  if (typeof cache.keys === 'function') return [...cache.keys()];
  return [];
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function avisar(interaction, mensagem) {
  const payload = { content: mensagem, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function renderizar(interaction, container) {
  await interaction.update({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar os tickets. Abra o /ticket novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logTicket(interaction, titulo, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo,
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    canalId: interaction.channelId,
    chaveDedupe: `ticket-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

function botPodeGerenciarCanais(guild) {
  const permissoes = guild.members?.me?.permissions;
  if (!permissoes || typeof permissoes.has !== 'function') return true;
  return permissoes.has(PermissionFlagsBits.ManageChannels);
}

// Atualiza o painel público já enviado (melhor esforço): textos e
// categorias mudaram, o painel acompanha sem precisar reenviar.
async function atualizarPainelPublico(interaction) {
  const cfg = store.getConfig(interaction.guild.id);
  if (!cfg.canalPainelId || !cfg.mensagemPainelId) return;
  const canal = interaction.guild.channels?.cache?.get?.(cfg.canalPainelId)
    ?? await interaction.guild.channels?.fetch?.(cfg.canalPainelId).catch(() => null);
  if (!canal?.messages?.fetch) return;
  const mensagem = await canal.messages.fetch(cfg.mensagemPainelId).catch(() => null);
  if (!mensagem) return;
  await mensagem.edit({
    ...(await payloadPainelPublico(interaction.guild, avatarUrl(interaction))),
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function enviarPainel(interaction) {
  const guild = interaction.guild;
  const cfg = store.getConfig(guild.id);
  if (!cfg.enabled) {
    return rejeitar(interaction, 'Ative o sistema de tickets antes de enviar o painel.');
  }
  if (!cfg.canalPainelId) {
    return rejeitar(interaction, 'Defina o canal do painel antes de enviar (menu Canal do painel).');
  }
  const canal = guild.channels?.cache?.get?.(cfg.canalPainelId)
    ?? await guild.channels?.fetch?.(cfg.canalPainelId).catch(() => null);
  if (!canal || typeof canal.send !== 'function') {
    return rejeitar(interaction, 'O canal do painel não existe mais. Defina outro canal e tente de novo.');
  }
  // Se já existe painel enviado, atualiza a mesma mensagem.
  if (cfg.mensagemPainelId && canal.messages?.fetch) {
    const existente = await canal.messages.fetch(cfg.mensagemPainelId).catch(() => null);
    if (existente) {
      const editou = await existente.edit({
        ...(await payloadPainelPublico(guild, avatarUrl(interaction))),
        flags: MessageFlags.IsComponentsV2,
      }).then(() => true).catch(() => false);
      if (editou) {
        await renderizar(interaction, containerTicketConfig(guild, interaction.user.id, avatarUrl(interaction)));
        await avisar(interaction, `${emojiText('status_on')} Painel atualizado em <#${canal.id}>.`);
        return;
      }
    }
  }
  const mensagem = await canal.send({
    ...(await payloadPainelPublico(guild, avatarUrl(interaction))),
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => null);
  if (!mensagem) {
    return rejeitar(interaction, 'Não consegui enviar o painel nesse canal. Confira se a Kurova pode ver e enviar mensagens nele.');
  }
  store.setConfig(guild.id, { mensagemPainelId: mensagem.id });
  logTicket(interaction, 'Painel de tickets enviado', `Painel público de tickets enviado em <#${canal.id}> por ${interaction.user.username}.`);
  await renderizar(interaction, containerTicketConfig(guild, interaction.user.id, avatarUrl(interaction)));
  await avisar(interaction, `${emojiText('status_on')} Painel enviado em <#${canal.id}>.`);
}

// ---- Abertura de ticket pelo painel público ----

async function abrirTicket(interaction, categoriaIdBotao = null) {
  const guild = interaction.guild;
  const userId = interaction.user.id;
  const categoriaId = categoriaIdBotao ?? (interaction.values ?? [])[0];
  const chaveTrava = `${guild.id}:${userId}`;
  if (abrindo.has(chaveTrava)) {
    return rejeitar(interaction, 'Seu ticket já está sendo criado, aguarde um instante.');
  }
  const validacao = store.validarAbrir({ guildId: guild.id, userId, categoriaId });
  if (!validacao.ok) {
    if (validacao.motivo === 'desativado') {
      return rejeitar(interaction, 'Os tickets estão desativados neste servidor no momento.');
    }
    if (validacao.motivo === 'limite') {
      const canais = validacao.abertos.map((t) => `<#${t.canalId}>`).join(', ');
      return rejeitar(interaction, `Você já tem ${validacao.abertos.length} ticket(s) aberto(s) neste servidor (limite: ${validacao.cfg.limitePorUsuario}): ${canais}. Feche um para abrir outro.`);
    }
    return rejeitar(interaction, 'Essa categoria não existe mais. Escolha outra no painel.');
  }
  if (!botPodeGerenciarCanais(guild)) {
    return rejeitar(interaction, 'A Kurova precisa da permissão Gerenciar Canais para criar seu ticket. Avise um administrador.');
  }
  const { cfg, categoria } = validacao;
  abrindo.add(chaveTrava);
  try {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
    const numeroPrevisto = cfg.contador + 1;
    const permissoes = [
      { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: userId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      },
    ];
    const cargosEquipe = [...new Set([...cfg.cargosStaff, categoria.cargoStaffId].filter(Boolean))];
    for (const cargoId of cargosEquipe) {
      permissoes.push({
        id: cargoId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages,
        ],
      });
    }
    if (guild.members?.me?.id) {
      permissoes.push({
        id: guild.members.me.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages,
        ],
      });
    }
    const criar = (parentId) => guild.channels.create({
      name: store.nomeCanalTicket(interaction.user.username, numeroPrevisto),
      type: ChannelType.GuildText,
      parent: parentId ?? undefined,
      topic: `Ticket de ${interaction.user.username} (${userId}) — ${categoria.nome}`,
      permissionOverwrites: permissoes,
      reason: `Ticket de ${interaction.user.username} (${categoria.nome})`,
    });
    let canal = null;
    try {
      canal = await criar(cfg.categoriaDiscordId);
    } catch (err) {
      // Categoria cheia (50 canais) ou apagada: tenta sem categoria
      // antes de desistir, para o membro não ficar sem atendimento.
      if (cfg.categoriaDiscordId) canal = await criar(null).catch(() => null);
      if (!canal) {
        console.error('[tickets] Não consegui criar o canal do ticket:', err.message);
        await interaction.editReply({
          content: `${emojiText('status_off')} Não consegui criar o canal do ticket. A categoria pode estar cheia ou a Kurova sem permissão — avise um administrador.`,
        }).catch(() => {});
        return;
      }
    }
    const ticket = store.registrarTicket({
      guildId: guild.id, canalId: canal.id, donoId: userId, categoria,
    });
    // Nome com o número real (o previsto pode divergir em corrida).
    if (ticket.numero !== numeroPrevisto) {
      await canal.setName(store.nomeCanalTicket(interaction.user.username, ticket.numero)).catch(() => {});
    }
    const mencoes = [`<@${userId}>`, ...cargosEquipe.map((id) => `<@&${id}>`)].join(' ');
    const boasVindas = await canal.send({
      content: mencoes,
      ...(await payloadTicketAberto(guild, ticket, avatarUrl(interaction))),
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { users: [userId], roles: cargosEquipe },
    }).catch(() => null);
    if (boasVindas) {
      store.atualizarTicket(guild.id, canal.id, { mensagemBoasVindasId: boasVindas.id });
      await boasVindas.pin().catch(() => {});
    }
    logTicket(interaction, `Ticket #${ticket.numero} aberto`, `**${interaction.user.username}** abriu o ticket #${ticket.numero} (${categoria.nome}) em <#${canal.id}>.`);
    await interaction.editReply({
      content: `${emojiText('status_on')} Seu ticket foi criado: <#${canal.id}>`,
    }).catch(() => {});
  } finally {
    abrindo.delete(chaveTrava);
  }
}

// ---- Ações dentro do ticket ----

function contextoTicket(interaction) {
  const cfg = store.getConfig(interaction.guild.id);
  const ticket = store.ticketDoCanal(interaction.guild.id, interaction.channelId);
  if (!ticket) return { cfg, ticket: null };
  const staff = store.ehStaff(cfg, {
    userId: interaction.user.id,
    roleIds: cargosDoExecutor(interaction),
    ehAdmin: ehAdmin(interaction),
    categoriaId: ticket.categoriaId,
  });
  return { cfg, ticket, staff, dono: ticket.donoId === interaction.user.id };
}

// Atualiza a mensagem inicial do ticket com o estado atual.
async function atualizarMensagemTicket(interaction, ticket) {
  const canal = interaction.channel;
  if (!ticket.mensagemBoasVindasId || !canal?.messages?.fetch) return;
  const mensagem = await canal.messages.fetch(ticket.mensagemBoasVindasId).catch(() => null);
  if (!mensagem) return;
  await mensagem.edit({
    ...(await payloadTicketAberto(interaction.guild, ticket, avatarUrl(interaction))),
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function gerarTranscricao(interaction, ticket) {
  const canal = interaction.channel;
  const linhas = [
    `Transcrição do ticket #${ticket.numero} (${ticket.categoriaNome})`,
    `Servidor: ${interaction.guild.name}`,
    `Aberto por: ${ticket.donoId}`,
    `Aberto em: ${ticket.abertoEm ? new Date(ticket.abertoEm).toISOString() : '—'}`,
    `Fechado por: ${interaction.user.username} (${interaction.user.id})`,
    ticket.motivoFechamento ? `Motivo: ${ticket.motivoFechamento}` : null,
    '—'.repeat(40),
  ].filter(Boolean);
  try {
    const mensagens = [];
    let antes = null;
    // Até 500 mensagens, das mais recentes para as mais antigas.
    for (let pagina = 0; pagina < 5; pagina += 1) {
      const lote = await canal.messages.fetch({ limit: 100, ...(antes ? { before: antes } : {}) });
      if (!lote || lote.size === 0) break;
      mensagens.push(...lote.values());
      antes = lote.last()?.id;
      if (lote.size < 100) break;
    }
    mensagens.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
    for (const m of mensagens) {
      const quando = new Date(m.createdTimestamp).toISOString().replace('T', ' ').slice(0, 19);
      const anexos = m.attachments?.size ? ` [anexos: ${[...m.attachments.values()].map((a) => a.url).join(' ')}]` : '';
      linhas.push(`[${quando}] ${m.author?.username ?? 'desconhecido'}: ${m.content || '(sem texto)'}${anexos}`);
    }
    if (mensagens.length === 0) linhas.push('(nenhuma mensagem no canal)');
  } catch (err) {
    console.error('[tickets] Não consegui ler as mensagens para a transcrição:', err.message);
    linhas.push('(não foi possível ler as mensagens do canal)');
  }
  return Buffer.from(linhas.join('\n'), 'utf8');
}

async function enviarTranscricao(interaction, cfg, ticket, buffer) {
  const nomeArquivo = `transcricao-ticket-${ticket.numero}.txt`;
  const resumo = `${emojiText('lista')} Ticket **#${ticket.numero}** (${ticket.categoriaNome}) de <@${ticket.donoId}> fechado por <@${interaction.user.id}>${ticket.motivoFechamento ? ` — motivo: ${ticket.motivoFechamento}` : ''}.`;
  if (cfg.canalTranscricaoId) {
    const canal = interaction.guild.channels?.cache?.get?.(cfg.canalTranscricaoId)
      ?? await interaction.guild.channels?.fetch?.(cfg.canalTranscricaoId).catch(() => null);
    if (canal && typeof canal.send === 'function') {
      await canal.send({
        content: resumo,
        files: [new AttachmentBuilder(buffer, { name: nomeArquivo })],
        allowedMentions: { parse: [] },
      }).catch((err) => console.error('[tickets] Transcrição não foi para o canal:', err.message));
    }
  }
  if (cfg.transcricaoDm) {
    const dono = await interaction.client.users.fetch(ticket.donoId).catch(() => null);
    if (dono) {
      await dono.send({
        content: `${emojiText('lista')} Seu ticket **#${ticket.numero}** (${ticket.categoriaNome}) em **${interaction.guild.name}** foi fechado. A transcrição está anexada.`,
        files: [new AttachmentBuilder(buffer, { name: nomeArquivo })],
      }).catch(() => {}); // DM fechada: segue sem erro para o usuário
    }
  }
}

async function fecharTicket(interaction, motivo = '') {
  const { cfg, ticket, staff, dono } = contextoTicket(interaction);
  if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
  if (!staff && !dono) return rejeitar(interaction, 'Só quem abriu o ticket ou a equipe pode fechar.');
  if (ticket.status === 'fechado') return rejeitar(interaction, 'Este ticket já está fechado.');
  await interaction.deferUpdate().catch(() => {});
  const atualizado = store.atualizarTicket(interaction.guild.id, ticket.canalId, {
    status: 'fechado',
    fechadoEm: Date.now(),
    fechadoPor: interaction.user.id,
    motivoFechamento: String(motivo ?? '').slice(0, 500),
  });
  const buffer = await gerarTranscricao(interaction, atualizado);
  await enviarTranscricao(interaction, cfg, atualizado, buffer);
  // Dono perde o acesso; equipe continua vendo para reabrir/excluir.
  await interaction.channel.permissionOverwrites?.edit?.(ticket.donoId, {
    ViewChannel: false,
  }).catch(() => {});
  await interaction.channel.setName?.(store.nomeCanalFechado(interaction.channel.name)).catch(() => {});
  await atualizarMensagemTicket(interaction, atualizado);
  logTicket(interaction, `Ticket #${ticket.numero} fechado`, `Ticket #${ticket.numero} (${ticket.categoriaNome}) de <@${ticket.donoId}> fechado por ${interaction.user.username}${motivo ? ` — motivo: ${motivo}` : ''}.`);
  await interaction.channel.send({
    content: `${emojiText('cadeado')} Ticket fechado por <@${interaction.user.id}>${motivo ? ` — motivo: ${motivo}` : ''}. A transcrição foi gerada.`,
    allowedMentions: { parse: [] },
  }).catch(() => {});
}

async function reabrirTicket(interaction) {
  const { ticket, staff } = contextoTicket(interaction);
  if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
  if (!staff) return rejeitar(interaction, 'Só a equipe pode reabrir um ticket.');
  if (ticket.status !== 'fechado') return rejeitar(interaction, 'Este ticket já está aberto.');
  await interaction.deferUpdate().catch(() => {});
  const atualizado = store.atualizarTicket(interaction.guild.id, ticket.canalId, {
    status: 'aberto',
    fechadoEm: null,
    fechadoPor: null,
    motivoFechamento: '',
  });
  await interaction.channel.permissionOverwrites?.edit?.(ticket.donoId, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    AttachFiles: true,
    EmbedLinks: true,
  }).catch(() => {});
  await interaction.channel.setName?.(store.nomeCanalReaberto(interaction.channel.name)).catch(() => {});
  await atualizarMensagemTicket(interaction, atualizado);
  logTicket(interaction, `Ticket #${ticket.numero} reaberto`, `Ticket #${ticket.numero} (${ticket.categoriaNome}) de <@${ticket.donoId}> reaberto por ${interaction.user.username}.`);
  await interaction.channel.send({
    content: `${emojiText('cadeado_aberto')} Ticket reaberto por <@${interaction.user.id}>. <@${ticket.donoId}>, o atendimento continua por aqui.`,
    allowedMentions: { users: [ticket.donoId] },
  }).catch(() => {});
}

async function excluirTicket(interaction) {
  const { ticket, staff } = contextoTicket(interaction);
  if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
  if (!staff) return rejeitar(interaction, 'Só a equipe pode excluir o canal do ticket.');
  if (ticket.status !== 'fechado') {
    return rejeitar(interaction, 'Feche o ticket antes de excluir o canal (assim a transcrição é gerada).');
  }
  store.removerTicket(interaction.guild.id, ticket.canalId);
  logTicket(interaction, `Ticket #${ticket.numero} excluído`, `Canal do ticket #${ticket.numero} (${ticket.categoriaNome}) de <@${ticket.donoId}> excluído por ${interaction.user.username}.`);
  await interaction.reply({
    content: `${emojiText('apagar')} Excluindo o canal do ticket #${ticket.numero}...`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
  await interaction.channel.delete(`Ticket #${ticket.numero} excluído por ${interaction.user.username}`).catch(() => {});
}

async function assumirTicket(interaction) {
  const { ticket, staff } = contextoTicket(interaction);
  if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
  if (!staff) return rejeitar(interaction, 'Só a equipe pode assumir um ticket.');
  if (ticket.status === 'fechado') return rejeitar(interaction, 'Este ticket já está fechado.');
  if (ticket.assumidoPor === interaction.user.id) {
    return rejeitar(interaction, 'Você já assumiu este ticket.');
  }
  if (ticket.assumidoPor) {
    return rejeitar(interaction, `Este ticket já foi assumido por <@${ticket.assumidoPor}>.`);
  }
  await interaction.deferUpdate().catch(() => {});
  const atualizado = store.atualizarTicket(interaction.guild.id, ticket.canalId, {
    assumidoPor: interaction.user.id,
  });
  await atualizarMensagemTicket(interaction, atualizado);
  await interaction.channel.send({
    content: `${emojiText('escudo')} <@${interaction.user.id}> assumiu este ticket.`,
    allowedMentions: { parse: [] },
  }).catch(() => {});
}

// ---- Configuração (só admin que abriu o /ticket) ----

function modalTexto(customId, titulo, campos) {
  const modal = new ModalBuilder().setCustomId(customId).setTitle(titulo.slice(0, 45));
  for (const campo of campos) {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(campo.id)
          .setLabel(campo.label.slice(0, 45))
          .setStyle(campo.longo ? TextInputStyle.Paragraph : TextInputStyle.Short)
          .setValue(campo.valor ?? '')
          .setRequired(campo.obrigatorio !== false)
          .setMaxLength(campo.max)
          .setPlaceholder(campo.placeholder ?? ''),
      ),
    );
  }
  return modal;
}

const TEXTOS = {
  titulo: { campo: 'tituloPainel', rotulo: 'Título do painel', max: 100, longo: false },
  descricao: { campo: 'descricaoPainel', rotulo: 'Descrição do painel', max: 1000, longo: true },
  'boas-vindas': { campo: 'mensagemBoasVindas', rotulo: 'Mensagem do ticket', max: 1500, longo: true },
};

async function configurarSimples(interaction, patch, descricaoLog, vistaVoltar = null) {
  store.setConfig(interaction.guild.id, patch);
  logTicket(interaction, 'Configuração alterada nos tickets', descricaoLog);
  const container = vistaVoltar
    ? containerTicketVista(interaction.guild, interaction.user.id, vistaVoltar, avatarUrl(interaction))
    : containerTicketConfig(interaction.guild, interaction.user.id, avatarUrl(interaction));
  await renderizar(interaction, container);
  await atualizarPainelPublico(interaction);
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cid = interaction.customId ?? '';
      if (!ehTicket(cid)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'Os tickets só funcionam dentro de um servidor.');
        return;
      }
      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);

      // ---- Painel público e botões do ticket (sem executor) ----
      if (interaction.isStringSelectMenu() && cid === 'menu_ticket_abrir') {
        await abrirTicket(interaction);
        return;
      }
      if (interaction.isButton() && cid.startsWith('btn_ticket_abrir:')) {
        await abrirTicket(interaction, cid.slice('btn_ticket_abrir:'.length));
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_assumir') {
        await assumirTicket(interaction);
        return;
      }
      if (interaction.isButton() && (cid === 'btn_ticket_fechar' || cid === 'btn_ticket_excluir')) {
        const { ticket, staff, dono } = contextoTicket(interaction);
        if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
        if (cid === 'btn_ticket_fechar') {
          if (!staff && !dono) return rejeitar(interaction, 'Só quem abriu o ticket ou a equipe pode fechar.');
          if (ticket.status === 'fechado') return rejeitar(interaction, 'Este ticket já está fechado.');
          await interaction.reply({
            components: [containerConfirmar('fechar', ticket)],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
        } else {
          if (!staff) return rejeitar(interaction, 'Só a equipe pode excluir o canal do ticket.');
          if (ticket.status !== 'fechado') {
            return rejeitar(interaction, 'Feche o ticket antes de excluir o canal (assim a transcrição é gerada).');
          }
          await interaction.reply({
            components: [containerConfirmar('excluir', ticket)],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
        }
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_fechar_confirmar') {
        await fecharTicket(interaction);
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_fechar_motivo') {
        const { ticket, staff, dono } = contextoTicket(interaction);
        if (!ticket) return rejeitar(interaction, 'Este canal não é um ticket registrado.');
        if (!staff && !dono) return rejeitar(interaction, 'Só quem abriu o ticket ou a equipe pode fechar.');
        await interaction.showModal(modalTexto('modal_ticket_motivo', 'Fechar ticket', [
          { id: 'motivo', label: 'Motivo do fechamento', valor: '', max: 500, longo: true, obrigatorio: false, placeholder: 'Ex.: problema resolvido' },
        ]));
        return;
      }
      if (interaction.isModalSubmit() && cid === 'modal_ticket_motivo') {
        await fecharTicket(interaction, interaction.fields.getTextInputValue('motivo').trim());
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_reabrir') {
        await reabrirTicket(interaction);
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_excluir_confirmar') {
        await excluirTicket(interaction);
        return;
      }
      if (interaction.isButton() && cid === 'btn_ticket_cancelar') {
        const { containerTextoV2 } = require('../utils/interacao');
        await interaction.update({
          components: [containerTextoV2('-# Cancelado, nada foi alterado.')],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
        return;
      }

      // ---- Daqui para baixo é configuração: executor + admin ----
      const partes = cid.split(':');
      const executorId = partes[partes.length - 1];
      if (executorId !== userId) {
        await rejeitar(interaction, 'Só quem abriu o /ticket pode configurar aqui.');
        return;
      }
      if (!ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura os tickets.');
        return;
      }
      const base = partes.slice(0, -1).join(':');

      if (interaction.isButton() && base === 'btn_ticket_voltar') {
        await renderizar(interaction, containerTicketConfig(guild, userId, avatar));
        return;
      }
      if (interaction.isButton() && base === 'btn_ticket_voltar_categorias') {
        await renderizar(interaction, containerTicketCategorias(guild, userId, avatar));
        return;
      }
      if (interaction.isButton() && base === 'btn_ticket_transcricao_dm') {
        const cfg = store.getConfig(guild.id);
        await configurarSimples(
          interaction,
          { transcricaoDm: !cfg.transcricaoDm },
          `Transcrição na DM ${!cfg.transcricaoDm ? 'ligada' : 'desligada'} por ${interaction.user.username}.`,
          'transcricao',
        );
        return;
      }

      if (interaction.isStringSelectMenu() && base === 'menu_ticket_config') {
        const valor = interaction.values[0];
        if (valor === 'ativar' || valor === 'desativar') {
          const enabled = valor === 'ativar';
          await configurarSimples(
            interaction,
            { enabled },
            `Sistema de tickets ${enabled ? 'ativado' : 'desativado'} por ${interaction.user.username}.`,
          );
          return;
        }
        if (valor === 'enviar-painel') {
          await enviarPainel(interaction);
          return;
        }
        if (valor === 'categorias') {
          await renderizar(interaction, containerTicketCategorias(guild, userId, avatar));
          return;
        }
        await renderizar(interaction, containerTicketVista(guild, userId, valor, avatar));
        return;
      }

      if (interaction.isChannelSelectMenu() && base === 'menu_ticket_canal_painel') {
        const canalId = interaction.values[0] ?? null;
        const cfg = store.getConfig(guild.id);
        await configurarSimples(
          interaction,
          { canalPainelId: canalId, mensagemPainelId: canalId === cfg.canalPainelId ? cfg.mensagemPainelId : null },
          `Canal do painel de tickets ${canalId ? `definido para <#${canalId}>` : 'removido'} por ${interaction.user.username}.`,
        );
        return;
      }
      if (interaction.isChannelSelectMenu() && base === 'menu_ticket_categoria_discord') {
        const categoriaId = interaction.values[0] ?? null;
        await configurarSimples(
          interaction,
          { categoriaDiscordId: categoriaId },
          `Categoria dos tickets ${categoriaId ? `definida para <#${categoriaId}>` : 'removida'} por ${interaction.user.username}.`,
        );
        return;
      }
      if (interaction.isChannelSelectMenu() && base === 'menu_ticket_canal_transcricao') {
        const canalId = interaction.values[0] ?? null;
        await configurarSimples(
          interaction,
          { canalTranscricaoId: canalId },
          `Canal de transcrição de tickets ${canalId ? `definido para <#${canalId}>` : 'removido'} por ${interaction.user.username}.`,
          'transcricao',
        );
        return;
      }
      if (interaction.isRoleSelectMenu() && base === 'menu_ticket_cargos_staff') {
        const ids = [...new Set(interaction.values ?? [])].slice(0, store.MAX_CARGOS_STAFF);
        if (ids.includes(guild.id)) {
          return rejeitar(interaction, 'O @everyone não pode ser cargo da equipe — todo mundo veria os tickets.');
        }
        await configurarSimples(
          interaction,
          { cargosStaff: ids },
          `Cargos da equipe de tickets atualizados por ${interaction.user.username}: ${ids.length ? ids.map((id) => `<@&${id}>`).join(' ') : 'nenhum'}.`,
        );
        return;
      }
      if (interaction.isStringSelectMenu() && base === 'menu_ticket_limite') {
        const limite = Number(interaction.values[0]);
        await configurarSimples(
          interaction,
          { limitePorUsuario: limite },
          `Limite de tickets por usuário definido para ${limite} por ${interaction.user.username}.`,
        );
        return;
      }
      if (interaction.isStringSelectMenu() && base === 'menu_ticket_textos') {
        const info = TEXTOS[interaction.values[0]];
        if (!info) return rejeitar(interaction, 'Esse texto não está mais disponível.');
        const cfg = store.getConfig(guild.id);
        await interaction.showModal(modalTexto(
          `modal_ticket_texto:${interaction.values[0]}:${userId}`,
          `Tickets — ${info.rotulo}`,
          [{
            id: 'texto',
            label: info.rotulo,
            valor: cfg[info.campo],
            max: info.max,
            longo: info.longo,
            placeholder: '{usuario} e {servidor} são substituídos automaticamente',
          }],
        ));
        return;
      }
      if (interaction.isModalSubmit() && base.startsWith('modal_ticket_texto:')) {
        const info = TEXTOS[base.split(':')[1]];
        if (!info) return rejeitar(interaction, 'Esse texto não está mais disponível.');
        const valor = interaction.fields.getTextInputValue('texto').trim();
        if (!valor) return rejeitar(interaction, 'O texto não pode ficar vazio.');
        await configurarSimples(
          interaction,
          { [info.campo]: valor },
          `${info.rotulo} dos tickets atualizado por ${interaction.user.username}.`,
          'textos',
        );
        return;
      }

      // ---- Categorias de ticket ----
      if (interaction.isStringSelectMenu() && base === 'menu_ticket_categorias') {
        const valor = interaction.values[0];
        if (valor === 'nova') {
          const cfg = store.getConfig(guild.id);
          if (cfg.categorias.length >= store.MAX_CATEGORIAS) {
            return rejeitar(interaction, `Limite de ${store.MAX_CATEGORIAS} categorias atingido. Exclua uma para criar outra.`);
          }
          await interaction.showModal(modalTexto(`modal_ticket_categoria_nova:${userId}`, 'Nova categoria de ticket', [
            { id: 'nome', label: 'Nome', valor: '', max: 80, placeholder: 'Ex.: Suporte' },
            { id: 'descricao', label: 'Descrição', valor: '', max: 100, obrigatorio: false, placeholder: 'Ex.: Dúvidas e ajuda geral' },
            { id: 'emoji', label: 'Emoji (opcional)', valor: '', max: 32, obrigatorio: false, placeholder: 'Ex.: 🛟' },
          ]));
          return;
        }
        if (valor === 'padroes') {
          await configurarSimples(
            interaction,
            { categorias: store.categoriasPadrao() },
            `Categorias de ticket restauradas para os padrões por ${interaction.user.username}.`,
          );
          await renderizar(interaction, containerTicketCategorias(guild, userId, avatar));
          return;
        }
        if (valor.startsWith('editar:')) {
          await renderizar(interaction, containerTicketCategoria(guild, userId, valor.slice(7), avatar));
        }
        return;
      }
      if (interaction.isModalSubmit() && base === 'modal_ticket_categoria_nova') {
        const cfg = store.getConfig(guild.id);
        if (cfg.categorias.length >= store.MAX_CATEGORIAS) {
          return rejeitar(interaction, `Limite de ${store.MAX_CATEGORIAS} categorias atingido.`);
        }
        const nome = interaction.fields.getTextInputValue('nome').trim();
        if (!nome) return rejeitar(interaction, 'O nome da categoria não pode ficar vazio.');
        const categoria = {
          id: store.novoIdCategoria(cfg, nome),
          nome,
          descricao: interaction.fields.getTextInputValue('descricao').trim(),
          emoji: interaction.fields.getTextInputValue('emoji').trim(),
          cargoStaffId: null,
        };
        store.setConfig(guild.id, { categorias: [...cfg.categorias, categoria] });
        logTicket(interaction, 'Categoria de ticket criada', `Categoria **${nome}** criada por ${interaction.user.username}.`);
        await renderizar(interaction, containerTicketCategoria(guild, userId, categoria.id, avatar));
        await atualizarPainelPublico(interaction);
        return;
      }
      if (interaction.isButton() && base.startsWith('btn_ticket_categoria_editar:')) {
        const categoriaId = base.split(':')[1];
        const categoria = store.categoriaPorId(store.getConfig(guild.id), categoriaId);
        if (!categoria) return rejeitar(interaction, 'Essa categoria não existe mais.');
        await interaction.showModal(modalTexto(`modal_ticket_categoria_editar:${categoriaId}:${userId}`, 'Editar categoria', [
          { id: 'nome', label: 'Nome', valor: categoria.nome, max: 80 },
          { id: 'descricao', label: 'Descrição', valor: categoria.descricao, max: 100, obrigatorio: false },
          { id: 'emoji', label: 'Emoji (opcional)', valor: categoria.emoji, max: 32, obrigatorio: false, placeholder: 'Ex.: 🛟' },
        ]));
        return;
      }
      if (interaction.isModalSubmit() && base.startsWith('modal_ticket_categoria_editar:')) {
        const categoriaId = base.split(':')[1];
        const cfg = store.getConfig(guild.id);
        if (!store.categoriaPorId(cfg, categoriaId)) return rejeitar(interaction, 'Essa categoria não existe mais.');
        const nome = interaction.fields.getTextInputValue('nome').trim();
        if (!nome) return rejeitar(interaction, 'O nome da categoria não pode ficar vazio.');
        const categorias = cfg.categorias.map((c) => (c.id === categoriaId ? {
          ...c,
          nome,
          descricao: interaction.fields.getTextInputValue('descricao').trim(),
          emoji: interaction.fields.getTextInputValue('emoji').trim(),
        } : c));
        store.setConfig(guild.id, { categorias });
        logTicket(interaction, 'Categoria de ticket editada', `Categoria **${nome}** editada por ${interaction.user.username}.`);
        await renderizar(interaction, containerTicketCategoria(guild, userId, categoriaId, avatar));
        await atualizarPainelPublico(interaction);
        return;
      }
      if (interaction.isRoleSelectMenu() && base.startsWith('menu_ticket_categoria_cargo:')) {
        const categoriaId = base.split(':')[1];
        const cfg = store.getConfig(guild.id);
        const categoria = store.categoriaPorId(cfg, categoriaId);
        if (!categoria) return rejeitar(interaction, 'Essa categoria não existe mais.');
        const cargoId = interaction.values[0] ?? null;
        if (cargoId === guild.id) {
          return rejeitar(interaction, 'O @everyone não pode ser cargo da equipe — todo mundo veria os tickets.');
        }
        const categorias = cfg.categorias.map((c) => (c.id === categoriaId ? { ...c, cargoStaffId: cargoId } : c));
        store.setConfig(guild.id, { categorias });
        logTicket(interaction, 'Cargo da categoria de ticket', `Cargo de equipe da categoria **${categoria.nome}** ${cargoId ? `definido para <@&${cargoId}>` : 'removido'} por ${interaction.user.username}.`);
        await renderizar(interaction, containerTicketCategoria(guild, userId, categoriaId, avatar));
        return;
      }
      if (interaction.isStringSelectMenu() && base.startsWith('menu_ticket_categoria_estilo:')) {
        const categoriaId = base.split(':')[1];
        const cfg = store.getConfig(guild.id);
        const categoria = store.categoriaPorId(cfg, categoriaId);
        if (!categoria) return rejeitar(interaction, 'Essa categoria não existe mais.');
        const estilo = interaction.values[0];
        if (!store.ESTILOS_BOTAO.includes(estilo)) return rejeitar(interaction, 'Esse estilo de botão não existe.');
        const categorias = cfg.categorias.map((c) => (c.id === categoriaId ? { ...c, estilo } : c));
        store.setConfig(guild.id, { categorias });
        logTicket(interaction, 'Cor do botão da categoria', `Botão da categoria **${categoria.nome}** definido para ${estilo} por ${interaction.user.username}.`);
        await renderizar(interaction, containerTicketCategoria(guild, userId, categoriaId, avatar));
        await atualizarPainelPublico(interaction);
        return;
      }
      if (interaction.isButton() && base.startsWith('btn_ticket_categoria_excluir:')) {
        const categoriaId = base.split(':')[1];
        const cfg = store.getConfig(guild.id);
        const categoria = store.categoriaPorId(cfg, categoriaId);
        if (!categoria) return rejeitar(interaction, 'Essa categoria não existe mais.');
        if (cfg.categorias.length <= 1) {
          return rejeitar(interaction, 'O painel precisa de pelo menos 1 categoria. Crie outra antes de excluir esta.');
        }
        store.setConfig(guild.id, { categorias: cfg.categorias.filter((c) => c.id !== categoriaId) });
        logTicket(interaction, 'Categoria de ticket excluída', `Categoria **${categoria.nome}** excluída por ${interaction.user.username}.`);
        await renderizar(interaction, containerTicketCategorias(guild, userId, avatar));
        await atualizarPainelPublico(interaction);
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação dos tickets:', err);
      await rejeitar(interaction, 'Ocorreu um erro nos tickets, tente novamente.');
    }
  },
};
