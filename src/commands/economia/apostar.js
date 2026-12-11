// /apostar — Arena: duelos e campeonatos de conhecimento.
// Só habilidade, sem moedas e sem azar: as recompensas são XP e
// medalhas. O comando antigo (aposta de moedas) foi substituído.
// Uso:
// - /apostar → hub da Arena (painel com botões)
// - /apostar duelo adversário:@alguém [categoria] [dificuldade]
// - /apostar ranking → card PNG do ranking competitivo
// - /apostar campeonato → campeonatos do servidor
// - /apostar conquistas [usuário] → medalhas
// Os painéis (containerHub, containerCampeonatos, containerConquistas,
// containerDesafioSetup) são exportados para o listener
// (src/events/arenaInteractions.js) reutilizar na hora de atualizar
// as mensagens — o comando não importa o listener, então não há ciclo.
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  UserSelectMenuBuilder,
} = require('discord.js');
const perguntas = require('../../systems/arena/perguntas');
const duelos = require('../../systems/arena/duelos');
const campeonatos = require('../../systems/arena/campeonatos');
const store = require('../../systems/arena/store');
const conquistas = require('../../systems/arena/conquistas');
const { montarArenaRankingImagem, botoesArenaRanking } = require('../../systems/arena/ranking');
const { responderErro } = require('../../utils/ranking');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');


function containerHub(client, guildId = null) {
  const avatar = client.user.displayAvatarURL({ size: 128 });
  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('espada')} Arena`),
        new TextDisplayBuilder().setContent('Duelos de conhecimento, campeonatos e ranking — só habilidade, sem apostas.'),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**${emojiText('espada')} Desafiar** — duelo de 5 perguntas contra um membro\n`
      + `**${emojiText('trofeu')} Ranking** — os melhores do servidor por pontos\n`
      + `**${emojiText('coroa')} Campeonatos** — mata-mata com inscrições e final\n`
      + `**${emojiText('medalha')} Conquistas** — suas medalhas na Arena`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Vencedor do duelo +50 XP • Perdedor +10 XP • Campeão +200 XP • A Arena não usa ${nomeMoeda(guildId)}.`),
  );
  return container;
}

function botoesHub() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('arena_hub_desafiar').setLabel('Desafiar').setEmoji(emojiOption('espada')).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('arena_hub_ranking').setLabel('Ranking').setEmoji(emojiOption('trofeu')).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('arena_hub_camp').setLabel('Campeonatos').setEmoji(emojiOption('coroa')).setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('arena_hub_conquistas').setLabel('Conquistas').setEmoji(emojiOption('medalha')).setStyle(ButtonStyle.Secondary),
  );
}

function containerDesafioSetup(rascunho) {
  const cat = perguntas.getCategoria(rascunho.categoria);
  const dif = perguntas.getDificuldade(rascunho.dificuldade);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('espada')} Novo desafio`),
    new TextDisplayBuilder().setContent(
      `Escolha o adversário, a categoria e a dificuldade, e envie o desafio.\n-# **Categoria:** ${cat.nome} • **Dificuldade:** ${dif.nome} • 5 perguntas • 20s por pergunta`,
    ),
  );
  return container;
}

function menuOponente() {
  return new ActionRowBuilder().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId('arena_sel_oponente')
      .setPlaceholder('Escolha o adversário'),
  );
}

function menuCategoria(categoriaAtual) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('arena_sel_categoria')
      .setPlaceholder('Escolha a categoria')
      .addOptions(
        perguntas.CATEGORIAS.map((c) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(c.nome)
            .setValue(c.id)
            .setEmoji(emojiOption(c.icone))
            .setDefault(c.id === categoriaAtual),
        ),
      ),
  );
}

function menuDificuldade(dificuldadeAtual) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('arena_sel_dificuldade')
      .setPlaceholder('Escolha a dificuldade')
      .addOptions(
        perguntas.DIFICULDADES.map((d) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(d.nome)
            .setValue(d.id)
            .setEmoji(emojiOption(d.icone))
            .setDefault(d.id === dificuldadeAtual),
        ),
      ),
  );
}

function botaoEnviarDesafio() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('arena_enviar_desafio').setLabel('Enviar desafio').setEmoji(emojiOption('espada')).setStyle(ButtonStyle.Primary),
  );
}

function containerConvite({ desafianteNome, desafiadoNome, categoriaNome, dificuldadeNome }) {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('espada')} Desafio na Arena!`),
    new TextDisplayBuilder().setContent(
      `**${desafianteNome}** desafiou **${desafiadoNome}** para um duelo!\n`
      + `**${categoriaNome}** • ${dificuldadeNome} • 5 perguntas • 20s por pergunta`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Só o desafiado pode aceitar ou recusar. O convite expira em 10 minutos.'),
  );
  return container;
}

function botoesConvite(dueloId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`arena_duelo_aceitar:${dueloId}`).setLabel('Aceitar').setEmoji(emojiOption('status_on')).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`arena_duelo_recusar:${dueloId}`).setLabel('Recusar').setEmoji(emojiOption('status_off')).setStyle(ButtonStyle.Danger),
  );
}

function containerCampeonatos(guildId) {
  const { abertos, emAndamento, recentes } = campeonatos.listarCampeonatos(guildId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('coroa')} Campeonatos da Arena`),
    new TextDisplayBuilder().setContent('Mata-mata por servidor: inscreva-se, vença as partidas e seja o campeão (+200 XP).'),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = [];
  if (abertos.length === 0 && emAndamento.length === 0 && recentes.length === 0) {
    linhas.push('Nenhum campeonato ainda. Crie o primeiro no botão abaixo!');
  }
  for (const c of abertos) {
    linhas.push(`**${c.nome}** — inscrições abertas (${c.participantes.length}/${c.maxParticipantes})`);
  }
  for (const c of emAndamento) {
    const rodada = c.rodadas[c.rodadaAtual];
    linhas.push(`**${c.nome}** — em andamento (${rodada?.nome ?? ''} • ${c.participantes.length} participantes)`);
  }
  for (const c of recentes) {
    linhas.push(`**${c.nome}** — campeão: <@${c.campeao}>`);
  }
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent('-# Mínimo de 4 inscritos para começar. O campeonato começa quando lota ou quando o criador inicia.'),
  );
  return container;
}

function botoesCampeonatos() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('arena_camp_criar').setLabel('Criar campeonato').setEmoji(emojiOption('coroa')).setStyle(ButtonStyle.Primary),
  );
}

function containerConquistas(guildId, userId, nomeAlvo) {
  const perfil = store.getUsuario(guildId, userId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('medalha')} Conquistas de ${nomeAlvo}`),
    new TextDisplayBuilder().setContent(`${perfil.conquistas.length} de ${conquistas.CONQUISTAS.length} medalhas desbloqueadas.`),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  const linhas = conquistas.CONQUISTAS.map((c) => {
    const tem = perfil.conquistas.includes(c.id);
    return tem
      ? `${emojiText(c.icone)} **${c.nome}** — ${c.descricao}`
      : `${emojiText('cadeado')} **${c.nome}** — ${c.descricao}`;
  });
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# ${perfil.vitorias} ${perfil.vitorias === 1 ? 'vitória' : 'vitórias'} • ${perfil.partidas} ${perfil.partidas === 1 ? 'partida' : 'partidas'} • sequência atual: ${perfil.sequencia}`,
    ),
  );
  return container;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('apostar')
    .setDescription('Duele na Arena e ganhe XP respondendo perguntas')
    .addSubcommand((s) =>
      s.setName('duelo').setDescription('Desafie um membro para um duelo de 5 perguntas')
        .addUserOption((o) => o.setName('adversario').setDescription('Quem você quer desafiar').setRequired(true))
        .addStringOption((o) =>
          o.setName('categoria').setDescription('Categoria das perguntas').setRequired(false)
            .addChoices(...perguntas.CATEGORIAS.map((c) => ({ name: c.nome, value: c.id }))),
        )
        .addStringOption((o) =>
          o.setName('dificuldade').setDescription('Dificuldade das perguntas').setRequired(false)
            .addChoices(...perguntas.DIFICULDADES.map((d) => ({ name: d.nome, value: d.id }))),
        ),
    )
    .addSubcommand((s) => s.setName('ranking').setDescription('Veja o ranking da Arena'))
    .addSubcommand((s) => s.setName('campeonato').setDescription('Veja os campeonatos da Arena neste servidor'))
    .addSubcommand((s) =>
      s.setName('conquistas').setDescription('Veja suas conquistas da Arena')
        .addUserOption((o) => o.setName('usuario').setDescription('De quem ver as conquistas').setRequired(false)),
    ),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} A Arena só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const sub = interaction.options.getSubcommand(false);

    // ---- Hub (sem subcomando) ----
    if (!sub) {
      await interaction.reply({
        components: [containerHub(interaction.client, interaction.guild.id), botoesHub()],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    // ---- /apostar duelo ----
    if (sub === 'duelo') {
      const adversario = interaction.options.getUser('adversario');
      const categoria = interaction.options.getString('categoria') ?? 'geral';
      const dificuldade = interaction.options.getString('dificuldade') ?? 'medio';
      if (adversario.bot) {
        await interaction.reply({ content: `${emojiText('status_off')} Não é possível desafiar um bot.`, flags: MessageFlags.Ephemeral });
        return;
      }
      const res = duelos.criarDesafio({
        guildId: interaction.guild.id,
        canalId: interaction.channelId,
        desafiante: interaction.user.id,
        desafiado: adversario.id,
        categoria,
        dificuldade,
      });
      if (!res.ok && res.erro === 'proprio-desafio') {
        await interaction.reply({ content: `${emojiText('status_off')} Você não pode desafiar a si mesmo.`, flags: MessageFlags.Ephemeral });
        return;
      }
      if (!res.ok && res.erro === 'duelo-existente') {
        await interaction.reply({ content: `${emojiText('status_off')} Vocês já têm um duelo ativo. Conclua o duelo atual antes de desafiar novamente.`, flags: MessageFlags.Ephemeral });
        return;
      }
      if (!res.ok) {
        await interaction.reply({ content: `${emojiText('status_off')} Não foi possível criar o desafio. Tente novamente.`, flags: MessageFlags.Ephemeral });
        return;
      }
      const cat = perguntas.getCategoria(categoria);
      const dif = perguntas.getDificuldade(dificuldade);
      const msg = await interaction.reply({
        components: [containerConvite({
          desafianteNome: interaction.user.username,
          desafiadoNome: adversario.username,
          categoriaNome: cat.nome,
          dificuldadeNome: dif.nome,
        }), botoesConvite(res.duelo.id)],
        flags: MessageFlags.IsComponentsV2,
        fetchReply: true,
      });
      res.duelo.mensagemId = msg.id;
      duelos.salvarDuelo(interaction.guild.id, res.duelo);
      return;
    }

    // ---- /apostar ranking ----
    if (sub === 'ranking') {
      await interaction.deferReply();
      try {
        const { buffer, pagina, totalPaginas, total } = await montarArenaRankingImagem(interaction.client, interaction.guild, 1);
        const anexo = new AttachmentBuilder(buffer, { name: 'arena-ranking-p1.png' });
        const payload = { files: [anexo] };
        if (total > 0) payload.components = [botoesArenaRanking(pagina, totalPaginas)];
        await interaction.editReply(payload);
      } catch (err) {
        console.error('[arena] Imagem do ranking falhou, usando texto:', err.message);
        try {
          const { rankingArena } = require('../../systems/arena/ranking');
          const ids = [...interaction.guild.members.cache.keys()];
          const entradas = rankingArena(interaction.guild.id, ids).slice(0, 10);
          const texto = entradas.length === 0
            ? 'Ninguém jogou na Arena ainda. Use o /apostar e desafie alguém!'
            : entradas.map((p, i) => {
              const medalha = [emojiText('medalha_ouro'), emojiText('medalha_prata'), emojiText('medalha_bronze')][i] ?? `${i + 1}.`;
              return `${medalha} <@${p.userId}> — **${p.pontos} pontos** (${p.vitorias}V/${p.derrotas}D)`;
            }).join('\n');
          await interaction.editReply({
            content: `${emojiText('trofeu')} **Ranking da Arena — ${interaction.guild.name}**\n${texto}`,
            components: [],
            embeds: [],
          });
        } catch (err2) {
          await responderErro(interaction, err2, 'arena-ranking');
        }
      }
      return;
    }

    // ---- /apostar campeonato ----
    if (sub === 'campeonato') {
      await interaction.reply({
        components: [containerCampeonatos(interaction.guild.id), botoesCampeonatos()],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }

    // ---- /apostar conquistas ----
    if (sub === 'conquistas') {
      const alvo = interaction.options.getUser('usuario') ?? interaction.user;
      await interaction.reply({
        components: [containerConquistas(interaction.guild.id, alvo.id, alvo.username)],
        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      });
      return;
    }
  },
  containerHub,
  botoesHub,
  containerDesafioSetup,
  menuOponente,
  menuCategoria,
  menuDificuldade,
  botaoEnviarDesafio,
  containerConvite,
  botoesConvite,
  containerCampeonatos,
  botoesCampeonatos,
  containerConquistas,
};
