// Evento: interações da Kurova Arena.
// Arquivo separado (mesmo padrão de jobsInteractions.js): o discord.js
// chama TODOS os listeners de InteractionCreate, então este só trata
// os customIds da Arena (arena_*, btn_arena_rank_*) e ignora o resto.
// Painéis compartilhados com o comando vêm de apostar.js (o comando
// não importa este arquivo, então não há ciclo).
//
// Fluxo do duelo:
// - O convite é uma mensagem pública com Aceitar/Recusar.
// - Aceitou: a mesma mensagem vira a pergunta 1, com 4 botões de
//   resposta. Cada jogador responde uma vez por pergunta (a segunda
//   tentativa é ignorada). Quando os dois respondem, avança; se o
//   tempo (20s) acabar, quem não respondeu erra e avança.
// - O avanço é guardado pelo nº da pergunta: se dois cliques chegarem
//   quase juntos, só um deles avança (o outro vê que já avançou e não
//   mexe na mensagem).
// - No fim: card PNG com o resultado + botão de revanche.
// - Se o processo cair no meio da pergunta, o timer morre junto, mas
//   o duelo continua válido no disco: a varredura de expirados (a cada
//   interação da Arena) abandona duelos parados há 10 min.
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  Events,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  ModalBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { rejeitarSe, rejeitarSemGuild, paginaDe, responderErroInteracao } = require('../utils/interacao');
const apostar = require('../commands/economia/apostar');
const duelos = require('../systems/arena/duelos');
const campeonatos = require('../systems/arena/campeonatos');
const perguntas = require('../systems/arena/perguntas');
const store = require('../systems/arena/store');
const { gerarImagemResultado, montarArenaRankingImagem, botoesArenaRanking } = require('../systems/arena/ranking');
const { emojiText, emojiOption } = require('../utils/emojis');
const { xpLigadoNoServidor } = require('../database/config');

const LETRAS = ['A', 'B', 'C', 'D'];

// Rascunho do desafio (só memória; se o bot reiniciar, o usuário
// monta o desafio de novo): userId -> { oponente, categoria, dificuldade }
const rascunhos = new Map();
// Partida de campeonato escolhida no menu: userId -> { campId, confrontoId }
const partidaSelecionada = new Map();
// Timer da pergunta atual: dueloId -> Timeout
const timersPergunta = new Map();

function rascunhoDe(userId) {
  if (!rascunhos.has(userId)) {
    rascunhos.set(userId, { oponente: null, categoria: 'geral', dificuldade: 'medio' });
  }
  return rascunhos.get(userId);
}

async function nomeDe(guild, client, userId) {
  try {
    const membro = guild.members.cache.get(userId)
      ?? await guild.members.fetch(userId).catch(() => null);
    if (membro) return membro.displayName ?? membro.user.username;
    const user = await client.users.fetch(userId).catch(() => null);
    if (user) return user.username;
  } catch {}
  return userId;
}

async function avatarDe(guild, client, userId) {
  try {
    const membro = guild.members.cache.get(userId)
      ?? await guild.members.fetch(userId).catch(() => null);
    if (membro) return membro.user.displayAvatarURL({ size: 128 });
    const user = await client.users.fetch(userId).catch(() => null);
    if (user) return user.displayAvatarURL({ size: 128 });
  } catch {}
  return null;
}

function limparTimerDuelo(dueloId) {
  const t = timersPergunta.get(dueloId);
  if (t) clearTimeout(t);
  timersPergunta.delete(dueloId);
}

// ---- Renderização da pergunta ----
function containerPergunta(duelo, nomes) {
  const idx = duelo.perguntaAtual;
  const pergunta = duelo.perguntas[idx];
  const cat = perguntas.getCategoria(duelo.categoria);
  const dif = perguntas.getDificuldade(duelo.dificuldade);
  const [a, b] = duelos.jogadoresDoDuelo(duelo);
  const resp = duelo.respostas[idx] ?? {};
  const estadoA = resp[a] ? `${emojiText('status_on')} respondeu` : `${emojiText('loading')} aguardando`;
  const estadoB = resp[b] ? `${emojiText('status_on')} respondeu` : `${emojiText('loading')} aguardando`;
  const titulo = pergunta.desempate
    ? `${emojiText('fogo')} DESEMPATE — Pergunta ${idx + 1}`
    : `Pergunta ${idx + 1} de ${duelo.perguntas.length}`;
  const container = new ContainerBuilder();
  // Sem Section aqui: Section SEMPRE precisa de accessory (miniatura ou
  // botão) e a pergunta não tem imagem — o toJSON quebra sem accessory.
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('espada')} Duelo na Arena`),
    new TextDisplayBuilder().setContent(`${emojiText(cat.icone)} ${cat.nome} • ${dif.nome} • ${titulo}`),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`**${pergunta.p}**`),
    new TextDisplayBuilder().setContent(
      pergunta.o.map((op, i) => `**${LETRAS[i]})** ${op}`).join('\n'),
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Placar:** ${nomes[a]} **${duelo.placar[a]}** × **${duelo.placar[b]}** ${nomes[b]}\n`
      + `${nomes[a]}: ${estadoA} • ${nomes[b]}: ${estadoB}`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# 20 segundos por pergunta. Responda com os botões abaixo.'),
  );
  return container;
}

function botoesResposta(duelo) {
  const idx = duelo.perguntaAtual;
  const pergunta = duelo.perguntas[idx];
  const row = new ActionRowBuilder();
  pergunta.o.forEach((op, i) => {
    const rotulo = `${LETRAS[i]}) ${op}`;
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`arena_duelo_resp:${duelo.id}:${idx}:${i}`)
        .setLabel(rotulo.length > 80 ? `${rotulo.slice(0, 77)}...` : rotulo)
        .setStyle(ButtonStyle.Secondary),
    );
  });
  return row;
}

function payloadPergunta(duelo, nomes) {
  return {
    components: [containerPergunta(duelo, nomes), botoesResposta(duelo)],
    flags: MessageFlags.IsComponentsV2,
    files: [],
    embeds: [],
    content: undefined,
  };
}

// ---- Resultado ----
async function montarResultado(client, guild, resultado) {
  const duelo = resultado.duelo;
  const [a, b] = duelos.jogadoresDoDuelo(duelo);
  const contagem = (userId) => {
    let acertos = 0;
    for (const idx of Object.keys(duelo.respostas)) {
      if (duelo.respostas[idx][userId]?.correta) acertos += 1;
    }
    return acertos;
  };
  const jogadorA = {
    nome: await nomeDe(guild, client, a),
    avatarURL: await avatarDe(guild, client, a),
    placar: duelo.placar[a],
    acertos: contagem(a),
    xp: resultado.xpGanhos[a],
  };
  const jogadorB = {
    nome: await nomeDe(guild, client, b),
    avatarURL: await avatarDe(guild, client, b),
    placar: duelo.placar[b],
    acertos: contagem(b),
    xp: resultado.xpGanhos[b],
  };
  const cat = perguntas.getCategoria(duelo.categoria);
  const dif = perguntas.getDificuldade(duelo.dificuldade);
  let avatarYunaURL = null;
  try {
    avatarYunaURL = client.user.displayAvatarURL({ size: 128 });
  } catch {}
  const buffer = await gerarImagemResultado({
    jogadorA,
    jogadorB,
    vencedorId: resultado.vencedor === a ? 'A' : resultado.vencedor === b ? 'B' : 'empate',
    categoriaNome: cat.nome,
    dificuldadeNome: dif.nome,
    avatarYunaURL,
  });
  const anexo = new AttachmentBuilder(buffer, { name: `arena-resultado-${duelo.id}.png` });
  const linhas = [];
  if (resultado.vencedor === 'empate') {
    const xpEmpate = resultado.xpGanhos[a];
    linhas.push(`${emojiText('trofeu')} **Empate!**${xpEmpate > 0 ? ` Os dois ganharam +${xpEmpate} XP.` : ''}`);
  } else {
    const nomeVencedor = resultado.vencedor === a ? jogadorA.nome : jogadorB.nome;
    const xpVencedor = resultado.xpGanhos[resultado.vencedor];
    linhas.push(`${emojiText('trofeu')} **${nomeVencedor}** venceu o duelo!${xpVencedor > 0 ? ` (+${xpVencedor} XP)` : ''}`);
  }
  for (const [userId, lista] of Object.entries(resultado.conquistasNovas)) {
    for (const c of lista) {
      linhas.push(`${emojiText(c.icone)} <@${userId}> desbloqueou **${c.nome}**!`);
    }
  }
  // Resultado em Components V2: a mensagem do duelo JÁ é V2, e editar
  // uma mensagem V2 com `content` ou embed legado dá erro 50035 (o
  // resultado sumia em silêncio). O texto vai num TextDisplay e o card
  // PNG numa MediaGallery; o botão Revanche continua numa ActionRow.
  // Sem acento roxo (regra da Arena).
  const container = new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(linhas.join('\n')),
    )
    .addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(`attachment://arena-resultado-${duelo.id}.png`),
      ),
    );
  const components = [container];
  if (!duelo.campeonatoId) {
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`arena_revanche:${duelo.id}`).setLabel('Revanche').setEmoji(emojiOption('espada')).setStyle(ButtonStyle.Primary),
      ),
    );
  }
  return {
    files: [anexo],
    components,
    flags: MessageFlags.IsComponentsV2,
  };
}

// ---- Timer da pergunta ----
function agendarTimeoutPergunta(client, duelo) {
  limparTimerDuelo(duelo.id);
  const perguntaIdx = duelo.perguntaAtual;
  const t = setTimeout(() => {
    aoTempoEsgotar(client, duelo.id, perguntaIdx).catch((err) => {
      console.error('[arena] Erro no timeout da pergunta:', err.message);
    });
  }, duelos.TEMPO_PERGUNTA_MS);
  if (typeof t.unref === 'function') t.unref();
  timersPergunta.set(duelo.id, t);
}

async function aoTempoEsgotar(client, dueloId, perguntaIdx) {
  timersPergunta.delete(dueloId);
  // guildId não fica no timer: procuramos o duelo nas guilds do bot.
  let guildId = null;
  let dueloEncontrado = null;
  for (const guild of client.guilds.cache.values()) {
    const d = duelos.dueloPorId(guild.id, dueloId);
    if (d) {
      guildId = guild.id;
      dueloEncontrado = d;
      break;
    }
  }
  if (!dueloEncontrado || dueloEncontrado.estado !== 'em_andamento') return;
  if (dueloEncontrado.perguntaAtual !== perguntaIdx) return;
  const res = duelos.expirarPergunta(guildId, dueloId);
  if (!res.ok) return;
  const guild = client.guilds.cache.get(guildId);
  if (!guild) return;
  const canal = await client.channels.fetch(dueloEncontrado.canalId).catch(() => null);
  const msg = canal?.isTextBased()
    ? await canal.messages.fetch(dueloEncontrado.mensagemId).catch(() => null)
    : null;
  if (!msg) return;
  if (res.finalizado) {
    limparTimerDuelo(dueloId);
    const payload = await montarResultado(client, guild, res.resultado);
    await msg.edit(payload).catch(() => {});
    await aposFinalizar(client, guild, res.resultado);
  } else {
    const dueloAtual = duelos.dueloPorId(guildId, dueloId);
    const nomes = {};
    for (const j of duelos.jogadoresDoDuelo(dueloAtual)) nomes[j] = await nomeDe(guild, client, j);
    await msg.edit(payloadPergunta(dueloAtual, nomes)).catch(() => {});
    agendarTimeoutPergunta(client, dueloAtual);
  }
}

// Depois de um duelo finalizado: se era partida de campeonato,
// registra o resultado no campeonato e atualiza a mensagem dele.
async function aposFinalizar(client, guild, resultado) {
  const duelo = resultado.duelo;
  if (!duelo.campeonatoId || !duelo.confrontoId) return;
  const reg = campeonatos.registrarResultadoPartida(guild.id, duelo.campeonatoId, duelo.confrontoId, resultado.vencedor);
  if (!reg.ok) return;
  await atualizarMensagemCamp(client, guild, reg.camp);
  if (reg.campeao) {
    const nomeCampeao = await nomeDe(guild, client, reg.campeao);
    const canal = await client.channels.fetch(reg.camp.canalId).catch(() => null);
    const linhas = [`${emojiText('coroa')} **${nomeCampeao}** é o campeão do campeonato **${reg.camp.nome}**!${xpLigadoNoServidor(guild.id) ? ' (+200 XP)' : ''}`];
    for (const c of reg.conquistasNovas ?? []) {
      linhas.push(`${emojiText(c.icone)} <@${reg.campeao}> desbloqueou **${c.nome}**!`);
    }
    if (canal?.isTextBased()) {
      await canal.send({ content: linhas.join('\n') }).catch(() => {});
    }
  }
}

// ---- Campeonato: painel de detalhe ----
function nomesDaLista(guild, userIds) {
  return userIds.map((id) => {
    const m = guild.members.cache.get(id);
    return m ? (m.displayName ?? m.user.username) : `<@${id}>`;
  });
}

function containerCampDetalhe(guild, camp) {
  const nomes = nomesDaLista(guild, camp.participantes);
  const container = new ContainerBuilder();
  const estadoTxt = camp.estado === 'inscricao'
    ? `Inscrições abertas (${camp.participantes.length}/${camp.maxParticipantes})`
    : camp.estado === 'em_andamento'
      ? `Em andamento — ${camp.rodadas[camp.rodadaAtual]?.nome ?? ''}`
      : camp.campeao
        ? `Finalizado — campeão: ${nomesDaLista(guild, [camp.campeao])[0]}`
        : 'Finalizado';
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('coroa')} ${camp.nome}`),
    new TextDisplayBuilder().setContent(`${estadoTxt} • Criado por <@${camp.criadorId}>`),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [];
  linhas.push(`**Participantes (${nomes.length}):** ${nomes.join(', ') || 'ninguém ainda'}`);
  if (camp.estado !== 'inscricao') {
    for (const rodada of camp.rodadas) {
      linhas.push(`\n**${rodada.nome}:**`);
      for (const conf of rodada.confrontos) {
        const nomeA = nomesDaLista(guild, [conf.a])[0];
        const nomeB = nomesDaLista(guild, [conf.b])[0];
        const status = conf.estado === 'finalizado'
          ? `— venceu ${nomesDaLista(guild, [conf.vencedor])[0]}`
          : conf.estado === 'em_andamento'
            ? '— jogando agora'
            : '— aguardando';
        linhas.push(`• ${nomeA} × ${nomeB} ${status}`);
      }
      if (rodada.isentos?.length) {
        linhas.push(`• ${nomesDaLista(guild, rodada.isentos).join(', ')} ${rodada.isentos.length === 1 ? 'avançou' : 'avançaram'} direto (bye)`);
      }
    }
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(xpLigadoNoServidor(guild.id)
      ? '-# Campeão ganha +200 XP e a medalha de campeão. Mínimo de 4 inscritos para começar.'
      : '-# Campeão ganha a medalha de campeão (o XP está desligado neste servidor). Mínimo de 4 inscritos para começar.'),
  );
  return container;
}

function linhasCamp(guild, camp) {
  const linhas = [];
  if (camp.estado === 'inscricao') {
    linhas.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`arena_camp_inscrever:${camp.id}`).setLabel('Inscrever-se').setEmoji(emojiOption('status_on')).setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`arena_camp_iniciar:${camp.id}`).setLabel('Iniciar').setEmoji(emojiOption('seta_dir')).setStyle(ButtonStyle.Primary),
      ),
    );
  }
  if (camp.estado === 'em_andamento') {
    const rodada = camp.rodadas[camp.rodadaAtual];
    const pendentes = rodada.confrontos.filter((c) => c.estado === 'aguardando');
    if (pendentes.length > 0) {
      linhas.push(
        new ActionRowBuilder().addComponents(
          new StringSelectMenuBuilder()
            .setCustomId(`arena_sel_partida:${camp.id}`)
            .setPlaceholder('Escolha a partida para jogar')
            .addOptions(
              pendentes.map((c) => {
                const [na, nb] = nomesDaLista(guild, [c.a, c.b]);
                return new StringSelectMenuOptionBuilder()
                  .setLabel(`${na} × ${nb}`)
                  .setValue(c.id)
                  .setDescription(rodada.nome);
              }),
            ),
        ),
        new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`arena_camp_jogar:${camp.id}`).setLabel('Iniciar partida').setEmoji(emojiOption('espada')).setStyle(ButtonStyle.Primary),
        ),
      );
    }
  }
  return linhas;
}

async function atualizarMensagemCamp(client, guild, camp) {
  if (!camp.mensagemId) return;
  const canal = await client.channels.fetch(camp.canalId).catch(() => null);
  const msg = canal?.isTextBased()
    ? await canal.messages.fetch(camp.mensagemId).catch(() => null)
    : null;
  if (!msg) return;
  await msg.edit({
    components: [containerCampDetalhe(guild, camp), ...linhasCamp(guild, camp)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // Varredura de expirados a cada interação da Arena: convites
      // vencidos expiram, duelos parados são abandonados.
      if (interaction.guild) {
        duelos.verificarExpirados(interaction.guild.id);
      }

      // ---- Botões ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        // ---- Hub: Desafiar ----
        if (acao === 'arena_hub_desafiar') {
          const r = rascunhoDe(interaction.user.id);
          await interaction.update({
            components: [
              apostar.containerDesafioSetup(r),
              apostar.menuOponente(),
              apostar.menuCategoria(r.categoria),
              apostar.menuDificuldade(r.dificuldade),
              apostar.botaoEnviarDesafio(),
            ],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // ---- Hub: Ranking ----
        if (acao === 'arena_hub_ranking') {
          if (await rejeitarSemGuild(interaction)) return;
          await interaction.deferReply();
          try {
            const { buffer, pagina, totalPaginas, total } = await montarArenaRankingImagem(interaction.client, interaction.guild, 1);
            const anexo = new AttachmentBuilder(buffer, { name: 'arena-ranking-p1.png' });
            const payload = { files: [anexo] };
            if (total > 0) payload.components = [botoesArenaRanking(pagina, totalPaginas)];
            await interaction.editReply(payload);
          } catch (err) {
            console.error('[arena] Ranking falhou:', err.message);
            await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível gerar o ranking. Tente novamente.`, components: [] }).catch(() => {});
          }
          return;
        }

        // ---- Hub: Campeonatos ----
        if (acao === 'arena_hub_camp') {
          if (await rejeitarSemGuild(interaction)) return;
          await interaction.reply({
            components: [apostar.containerCampeonatos(interaction.guild.id), apostar.botoesCampeonatos()],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
          return;
        }

        // ---- Hub: Conquistas ----
        if (acao === 'arena_hub_conquistas') {
          if (await rejeitarSemGuild(interaction)) return;
          await interaction.reply({
            components: [apostar.containerConquistas(interaction.guild.id, interaction.user.id, interaction.user.username)],
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
          });
          return;
        }

        // ---- Enviar desafio (do painel de setup) ----
        if (acao === 'arena_enviar_desafio') {
          if (await rejeitarSemGuild(interaction)) return;
          const r = rascunhoDe(interaction.user.id);
          if (!r.oponente) {
            await interaction.reply({ content: `${emojiText('status_off')} Escolha o adversário no menu acima antes de enviar.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (r.oponente === interaction.user.id) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não pode desafiar a si mesmo.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const membro = await interaction.guild.members.fetch(r.oponente).catch(() => null);
          if (!membro) {
            await interaction.reply({ content: `${emojiText('status_off')} Esse usuário não está neste servidor.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (membro.user.bot) {
            await interaction.reply({ content: `${emojiText('status_off')} Não é possível desafiar um bot.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const res = duelos.criarDesafio({
            guildId: interaction.guild.id,
            canalId: interaction.channelId,
            desafiante: interaction.user.id,
            desafiado: r.oponente,
            categoria: r.categoria,
            dificuldade: r.dificuldade,
          });
          if (!res.ok && res.erro === 'duelo-existente') {
            await interaction.reply({ content: `${emojiText('status_off')} Vocês já têm um duelo ativo. Conclua o duelo atual antes de desafiar novamente.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível criar o desafio. Tente novamente.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const cat = perguntas.getCategoria(r.categoria);
          const dif = perguntas.getDificuldade(r.dificuldade);
          const canal = interaction.channel;
          if (!canal?.isTextBased()) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível enviar o desafio neste canal.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const msg = await canal.send({
            components: [apostar.containerConvite({
              desafianteNome: interaction.user.username,
              desafiadoNome: membro.user.username,
              categoriaNome: cat.nome,
              dificuldadeNome: dif.nome,
            }), apostar.botoesConvite(res.duelo.id)],
            flags: MessageFlags.IsComponentsV2,
          });
          res.duelo.mensagemId = msg.id;
          duelos.salvarDuelo(interaction.guild.id, res.duelo);
          rascunhos.delete(interaction.user.id);
          await interaction.reply({ content: `Desafio enviado para ${membro.user.username}!`, flags: MessageFlags.Ephemeral });
          return;
        }

        // ---- Duelo: aceitar ----
        if (acao === 'arena_duelo_aceitar') {
          if (await rejeitarSemGuild(interaction)) return;
          const dueloId = resto[0];
          const res = duelos.aceitarDesafio(interaction.guild.id, dueloId, interaction.user.id);
          if (!res.ok && res.erro === 'nao-desafiado') {
            await interaction.reply({ content: `${emojiText('status_off')} Esse desafio não é para você.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok && res.erro === 'expirado') {
            await interaction.reply({ content: `${emojiText('status_off')} O convite expirou.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível aceitar o desafio (ele já foi respondido ou expirou).`, flags: MessageFlags.Ephemeral });
            return;
          }
          const duelo = res.duelo;
          const nomes = {};
          for (const j of duelos.jogadoresDoDuelo(duelo)) nomes[j] = await nomeDe(interaction.guild, interaction.client, j);
          await interaction.update(payloadPergunta(duelo, nomes));
          agendarTimeoutPergunta(interaction.client, duelo);
          return;
        }

        // ---- Duelo: recusar ----
        if (acao === 'arena_duelo_recusar') {
          if (await rejeitarSemGuild(interaction)) return;
          const dueloId = resto[0];
          const res = duelos.recusarDesafio(interaction.guild.id, dueloId, interaction.user.id);
          if (!res.ok && res.erro === 'nao-desafiado') {
            await interaction.reply({ content: `${emojiText('status_off')} Esse desafio não é para você.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível recusar o desafio (ele já foi respondido ou expirou).`, flags: MessageFlags.Ephemeral });
            return;
          }
          const container = new ContainerBuilder();
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`# ${emojiText('espada')} Desafio recusado`),
            new TextDisplayBuilder().setContent(`<@${res.duelo.desafiado}> recusou o desafio de <@${res.duelo.desafiante}>.`),
          );
          await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2, embeds: [], files: [] });
          return;
        }

        // ---- Duelo: responder ----
        if (acao === 'arena_duelo_resp') {
          if (await rejeitarSemGuild(interaction)) return;
          const [dueloId, perguntaIdxTxt, opcaoTxt] = resto;
          const perguntaIdx = Number(perguntaIdxTxt);
          const opcaoIdx = Number(opcaoTxt);
          const res = duelos.responder(interaction.guild.id, dueloId, interaction.user.id, perguntaIdx, opcaoIdx);
          if (!res.ok && res.erro === 'ja-respondeu') {
            await interaction.reply({ content: `${emojiText('status_off')} Você já respondeu a esta pergunta.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok && res.erro === 'nao-jogador') {
            await interaction.reply({ content: `${emojiText('status_off')} Você não está jogando este duelo.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível registrar a resposta (a pergunta já passou ou o duelo acabou).`, flags: MessageFlags.Ephemeral });
            return;
          }
          await interaction.deferUpdate();
          const dueloAtual = duelos.dueloPorId(interaction.guild.id, dueloId);
          const pergunta = dueloAtual.perguntas[perguntaIdx];
          await interaction.followUp({
            content: res.correta
              ? `${emojiText('status_on')} Você acertou!`
              : `${emojiText('status_off')} Errado! A certa era: **${pergunta.o[pergunta.c]}**`,
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
          // Guarda de corrida: se a pergunta já avançou (o outro
          // jogador avançou antes), não mexe na mensagem.
          if (!dueloAtual || dueloAtual.estado !== 'em_andamento' || dueloAtual.perguntaAtual !== perguntaIdx) return;
          const resp = dueloAtual.respostas[perguntaIdx] ?? {};
          const ambos = duelos.jogadoresDoDuelo(dueloAtual).every((j) => resp[j]);
          if (!ambos) {
            const nomes = {};
            for (const j of duelos.jogadoresDoDuelo(dueloAtual)) nomes[j] = await nomeDe(interaction.guild, interaction.client, j);
            await interaction.editReply(payloadPergunta(dueloAtual, nomes)).catch(() => {});
            return;
          }
          limparTimerDuelo(dueloId);
          const av = duelos.avancarPergunta(interaction.guild.id, dueloId);
          if (av.finalizado) {
            const payload = await montarResultado(interaction.client, interaction.guild, av.resultado);
            await interaction.editReply(payload).catch(() => {});
            await aposFinalizar(interaction.client, interaction.guild, av.resultado);
          } else {
            const dueloNovo = duelos.dueloPorId(interaction.guild.id, dueloId);
            const nomes = {};
            for (const j of duelos.jogadoresDoDuelo(dueloNovo)) nomes[j] = await nomeDe(interaction.guild, interaction.client, j);
            await interaction.editReply(payloadPergunta(dueloNovo, nomes)).catch(() => {});
            agendarTimeoutPergunta(interaction.client, dueloNovo);
          }
          return;
        }

        // ---- Revanche ----
        if (acao === 'arena_revanche') {
          if (await rejeitarSemGuild(interaction)) return;
          const dueloId = resto[0];
          const antigo = duelos.dueloPorId(interaction.guild.id, dueloId);
          if (!antigo) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível encontrar esse duelo.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (await rejeitarSe(interaction, !duelos.jogadoresDoDuelo(antigo).includes(interaction.user.id), 'Só quem jogou pode pedir revanche.')) return;
          const outro = antigo.desafiante === interaction.user.id ? antigo.desafiado : antigo.desafiante;
          const res = duelos.criarDesafio({
            guildId: interaction.guild.id,
            canalId: interaction.channelId,
            desafiante: interaction.user.id,
            desafiado: outro,
            categoria: antigo.categoria,
            dificuldade: antigo.dificuldade,
          });
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Vocês já têm um duelo ativo. Conclua o duelo atual antes da revanche.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const cat = perguntas.getCategoria(antigo.categoria);
          const dif = perguntas.getDificuldade(antigo.dificuldade);
          const outroUser = await interaction.client.users.fetch(outro).catch(() => null);
          const msg = await interaction.reply({
            components: [apostar.containerConvite({
              desafianteNome: interaction.user.username,
              desafiadoNome: outroUser?.username ?? outro,
              categoriaNome: cat.nome,
              dificuldadeNome: dif.nome,
            }), apostar.botoesConvite(res.duelo.id)],
            flags: MessageFlags.IsComponentsV2,
            fetchReply: true,
          });
          res.duelo.mensagemId = msg.id;
          duelos.salvarDuelo(interaction.guild.id, res.duelo);
          return;
        }

        // ---- Campeonato: criar (abre o modal) ----
        if (acao === 'arena_camp_criar') {
          const modal = new ModalBuilder()
            .setCustomId('arena_modal_camp')
            .setTitle('Criar campeonato');
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('nome')
                .setLabel('Nome do campeonato')
                .setStyle(TextInputStyle.Short)
                .setMinLength(3)
                .setMaxLength(40)
                .setRequired(true),
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('max')
                .setLabel('Máx. de participantes (4, 8 ou 16)')
                .setStyle(TextInputStyle.Short)
                .setMinLength(1)
                .setMaxLength(2)
                .setPlaceholder('8')
                .setRequired(true),
            ),
          );
          await interaction.showModal(modal);
          return;
        }

        // ---- Campeonato: inscrever-se ----
        if (acao === 'arena_camp_inscrever') {
          if (await rejeitarSemGuild(interaction)) return;
          const campId = resto[0];
          const res = campeonatos.inscrever(interaction.guild.id, campId, interaction.user.id);
          if (!res.ok && res.erro === 'ja-inscrito') {
            await interaction.reply({ content: `${emojiText('status_off')} Você já está inscrito neste campeonato.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok && res.erro === 'lotado') {
            await interaction.reply({ content: `${emojiText('status_off')} Esse campeonato já lotou.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível concluir a inscrição (as inscrições já fecharam).`, flags: MessageFlags.Ephemeral });
            return;
          }
          const camp = res.camp;
          if (res.lotou) {
            const inicio = campeonatos.iniciarCampeonato(interaction.guild.id, campId, camp.criadorId);
            if (inicio.ok) {
              await interaction.update({
                components: [containerCampDetalhe(interaction.guild, inicio.camp), ...linhasCamp(interaction.guild, inicio.camp)],
                flags: MessageFlags.IsComponentsV2,
              });
              await interaction.followUp({ content: `${emojiText('coroa')} O campeonato **${camp.nome}** lotou e começou! ${camp.rodadas[0].nome} definida — escolham a partida no menu e joguem!` }).catch(() => {});
              return;
            }
          }
          await interaction.update({
            components: [containerCampDetalhe(interaction.guild, camp), ...linhasCamp(interaction.guild, camp)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // ---- Campeonato: iniciar ----
        if (acao === 'arena_camp_iniciar') {
          if (await rejeitarSemGuild(interaction)) return;
          const campId = resto[0];
          const res = campeonatos.iniciarCampeonato(interaction.guild.id, campId, interaction.user.id);
          if (await rejeitarSe(interaction, !res.ok && res.erro === 'nao-criador', 'Só quem criou o campeonato pode iniciar.')) return;
          if (!res.ok && res.erro === 'minimo-4') {
            await interaction.reply({ content: `Faltam inscritos: precisa de no mínimo 4 (agora: ${res.inscritos}).`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível iniciar o campeonato.`, flags: MessageFlags.Ephemeral });
            return;
          }
          await interaction.update({
            components: [containerCampDetalhe(interaction.guild, res.camp), ...linhasCamp(interaction.guild, res.camp)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // ---- Campeonato: iniciar partida ----
        if (acao === 'arena_camp_jogar') {
          if (await rejeitarSemGuild(interaction)) return;
          const campId = resto[0];
          const sel = partidaSelecionada.get(interaction.user.id);
          if (!sel || sel.campId !== campId) {
            await interaction.reply({ content: `${emojiText('status_off')} Escolha a partida no menu acima antes de iniciar.`, flags: MessageFlags.Ephemeral });
            return;
          }
          const res = campeonatos.iniciarPartida(interaction.guild.id, campId, sel.confrontoId, interaction.user.id);
          if (!res.ok && res.erro === 'nao-jogador') {
            await interaction.reply({ content: `${emojiText('status_off')} Só os dois jogadores dessa partida podem iniciá-la.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok && res.erro === 'partida-ja-iniciada') {
            await interaction.reply({ content: `${emojiText('status_off')} Essa partida já começou.`, flags: MessageFlags.Ephemeral });
            return;
          }
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Não foi possível iniciar a partida.`, flags: MessageFlags.Ephemeral });
            return;
          }
          partidaSelecionada.delete(interaction.user.id);
          const duelo = res.duelo;
          const nomes = {};
          for (const j of duelos.jogadoresDoDuelo(duelo)) nomes[j] = await nomeDe(interaction.guild, interaction.client, j);
          const msg = await interaction.reply({
            ...payloadPergunta(duelo, nomes),
            fetchReply: true,
          });
          duelo.mensagemId = msg.id;
          duelos.salvarDuelo(interaction.guild.id, duelo);
          agendarTimeoutPergunta(interaction.client, duelo);
          await atualizarMensagemCamp(interaction.client, interaction.guild, res.camp);
          return;
        }

        // ---- Ranking da Arena: paginação ----
        if (acao === 'btn_arena_rank_pag' || acao === 'btn_arena_rank_atualizar') {
          if (await rejeitarSemGuild(interaction)) return;
          const pagina = paginaDe(resto);
          await interaction.deferUpdate().catch(() => {});
          try {
            const { buffer, pagina: paginaFinal, totalPaginas, total } = await montarArenaRankingImagem(interaction.client, interaction.guild, pagina);
            const anexo = new AttachmentBuilder(buffer, { name: `arena-ranking-p${paginaFinal}.png` });
            const payload = { files: [anexo] };
            if (total > 0) payload.components = [botoesArenaRanking(paginaFinal, totalPaginas)];
            else payload.components = [];
            await interaction.editReply(payload);
          } catch (err) {
            console.error('[arena] Não consegui atualizar o ranking:', err.message);
            await interaction.editReply({ content: `${emojiText('status_off')} Não foi possível atualizar o ranking. Tente novamente.`, components: [] }).catch(() => {});
          }
          return;
        }
        return;
      }

      // ---- Modal: criar campeonato ----
      if (interaction.isModalSubmit() && interaction.customId === 'arena_modal_camp') {
        if (await rejeitarSemGuild(interaction)) return;
        const nome = interaction.fields.getTextInputValue('nome');
        const max = Number(interaction.fields.getTextInputValue('max'));
        const res = campeonatos.criarCampeonato(interaction.guild.id, {
          nome,
          maxParticipantes: max,
          criadorId: interaction.user.id,
          canalId: interaction.channelId,
        });
        if (!res.ok && res.erro === 'nome-invalido') {
          await interaction.reply({ content: `${emojiText('status_off')} O nome precisa ter entre 3 e 40 caracteres.`, flags: MessageFlags.Ephemeral });
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: `${emojiText('status_off')} O máximo de participantes precisa ser 4, 8 ou 16.`, flags: MessageFlags.Ephemeral });
          return;
        }
        const msg = await interaction.reply({
          components: [containerCampDetalhe(interaction.guild, res.camp), ...linhasCamp(interaction.guild, res.camp)],
          flags: MessageFlags.IsComponentsV2,
          fetchReply: true,
        });
        res.camp.mensagemId = msg.id;
        campeonatos.salvarCamp(interaction.guild.id, res.camp);
        return;
      }

      // ---- Menu: escolher adversário ----
      if (interaction.isUserSelectMenu() && interaction.customId === 'arena_sel_oponente') {
        const r = rascunhoDe(interaction.user.id);
        r.oponente = interaction.values[0];
        await interaction.update({
          components: [
            apostar.containerDesafioSetup(r),
            apostar.menuOponente(),
            apostar.menuCategoria(r.categoria),
            apostar.menuDificuldade(r.dificuldade),
            apostar.botaoEnviarDesafio(),
          ],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Menu: escolher categoria / dificuldade ----
      if (interaction.isStringSelectMenu() && (interaction.customId === 'arena_sel_categoria' || interaction.customId === 'arena_sel_dificuldade')) {
        const r = rascunhoDe(interaction.user.id);
        if (interaction.customId === 'arena_sel_categoria') r.categoria = interaction.values[0];
        else r.dificuldade = interaction.values[0];
        await interaction.update({
          components: [
            apostar.containerDesafioSetup(r),
            apostar.menuOponente(),
            apostar.menuCategoria(r.categoria),
            apostar.menuDificuldade(r.dificuldade),
            apostar.botaoEnviarDesafio(),
          ],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Menu: escolher partida do campeonato ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('arena_sel_partida:')) {
        const campId = interaction.customId.split(':')[1];
        partidaSelecionada.set(interaction.user.id, { campId, confrontoId: interaction.values[0] });
        await interaction.deferUpdate().catch(() => {});
        return;
      }
    } catch (err) {
      // Interação expirada (10062): o usuário clicou tarde demais e
      // não há como responder — só ignora, sem erro no chat.
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação (arena):', err);
      await responderErroInteracao(interaction);
    }
  },
  containerPergunta,
  montarResultado,
};
