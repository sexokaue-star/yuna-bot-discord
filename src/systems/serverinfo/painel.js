// Painel do /serverinfo V3 (Components V2): painel premium compacto —
// cabeçalho com nome + status na mesma linha (nunca "Ativo" órfão) e
// descrição em texto pequeno, cartões de estatísticas em duas colunas
// (data curta :d, sem quebra), seção de informações com proprietário
// (avatar) + Copiar ID, banner inteligente (só aparece se existir) e
// navegação entre visão geral, membros, canais, cargos e segurança.
// customId dos botões: serverinfo:<view>:<guildId>:<executorId> — só o
// executor navega; o botão Copiar ID funciona para quem clicar.
// REGRA CRÍTICA: Section SEMPRE precisa de accessory (miniatura ou
// botão) — o toJSON do Section quebra sem accessory. Sem ícone, o
// cabeçalho usa TextDisplay direto; sem avatar do dono, a linha do
// proprietário também usa TextDisplay direto.
// REGRA DE HONESTIDADE: só números reais da API. memberCount é o total
// real; contagens do cache (membros por cargo) só aparecem quando o
// cache de membros está completo — senão, são omitidas, nunca
// apresentadas como totais. NUNCA guild.members.fetch() sem argumento.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  ContainerBuilder,
  GuildExplicitContentFilter,
  GuildMFALevel,
  GuildNSFWLevel,
  GuildPremiumTier,
  GuildVerificationLevel,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiOption, emojiText } = require('../../utils/emojis');

const ROXO = 0x8b5cf6;

const VIEWS_VALIDAS = new Set(['geral', 'membros', 'canais', 'cargos', 'seguranca']);

// Valores curtos: o painel V2 é compacto, sem frases longas.
const VERIFICACAO = {
  [GuildVerificationLevel.None]: 'Nenhuma',
  [GuildVerificationLevel.Low]: 'Baixa',
  [GuildVerificationLevel.Medium]: 'Média',
  [GuildVerificationLevel.High]: 'Alta',
  [GuildVerificationLevel.VeryHigh]: 'Muito alta',
};

const FILTRO_CONTEUDO = {
  [GuildExplicitContentFilter.Disabled]: 'Desativado',
  [GuildExplicitContentFilter.MembersWithoutRoles]: 'Membros sem cargos',
  [GuildExplicitContentFilter.AllMembers]: 'Todos os membros',
};

const MFA = {
  [GuildMFALevel.None]: 'Desativado',
  [GuildMFALevel.Elevated]: 'Ativado — moderação exige 2FA',
};

const NSFW = {
  [GuildNSFWLevel.Default]: 'Padrão',
  [GuildNSFWLevel.Safe]: 'Seguro',
  [GuildNSFWLevel.AgeRestricted]: 'Restrito por idade',
  [GuildNSFWLevel.Explicit]: 'Explícito',
};

const TIER_BOOST = {
  [GuildPremiumTier.None]: 'Nenhum',
  [GuildPremiumTier.Tier1]: 'Nível 1',
  [GuildPremiumTier.Tier2]: 'Nível 2',
  [GuildPremiumTier.Tier3]: 'Nível 3',
};

const TIPO_CANAL = {
  [ChannelType.GuildText]: 'Texto',
  [ChannelType.GuildVoice]: 'Voz',
  [ChannelType.GuildCategory]: 'Categorias',
  [ChannelType.GuildAnnouncement]: 'Anúncios',
  [ChannelType.GuildForum]: 'Fórum',
  [ChannelType.GuildStageVoice]: 'Palco',
  [ChannelType.GuildMedia]: 'Mídia',
  [ChannelType.GuildDirectory]: 'Diretório',
};

function corHex(cor) {
  if (!cor) return null;
  return `#${cor.toString(16).padStart(6, '0').toUpperCase()}`;
}

function formatarNumero(n) {
  return Number(n ?? 0).toLocaleString('pt-BR');
}

// Um "cartão": ícone + valor em destaque + legenda pequena.
function cartao(icone, valor, rotulo) {
  return `${icone} **${valor}** ${rotulo}`;
}

// Célula da coluna esquerda: igual ao cartão, com preenchimento para a
// segunda coluna começar sempre no mesmo ponto. O preenchimento é
// calculado pelo comprimento VISÍVEL (sem markdown, sem o markup do
// emoji e sem o markup do timestamp), não pelo tamanho da string.
// Alvo 22 (não 24): a linha mais longa — "0 Impulsionamentos" + data —
// precisa caber na largura de um celular sem quebrar ("Criado em" caía
// para a linha de baixo com alvo 24 + data por extenso).
function celulaEsq(icone, valor, rotulo, visivel = null) {
  const raw = cartao(icone, valor, rotulo);
  const vis = 2 + 1 + String(visivel ?? valor).length + 1 + rotulo.length;
  return raw + ' '.repeat(Math.max(2, 22 - vis));
}

function linhaBotoesNav(view, guildId, executorId) {
  const botao = (v, rotulo, emoji) => new ButtonBuilder()
    .setCustomId(`serverinfo:${v}:${guildId}:${executorId}`)
    .setLabel(rotulo)
    .setStyle(v === view ? ButtonStyle.Primary : ButtonStyle.Secondary)
    .setEmoji(emojiOption(emoji));
  return new ActionRowBuilder().addComponents(
    botao('geral', 'Visão geral', 'quadro'),
    botao('membros', 'Membros', 'usuario'),
    botao('canais', 'Canais', 'canal'),
    botao('cargos', 'Cargos', 'lista'),
    // Segurança usa 'cadeado', não 'escudo': o custom yuna_escudo está no
    // mapa e o GIF é saudável, mas ao vivo o botão renderizava SEM ícone
    // nenhum (nem o fallback 🛡️) — entrada do mapa ao vivo não resolvida
    // no botão. O cadeado é novo (criado na varredura, GIF verificado
    // quadro a quadro) e o fallback 🔒 é visível em qualquer estado do mapa.
    botao('seguranca', 'Segurança', 'cadeado'),
  );
}

// ---- Views ----

// Cartões de estatísticas em duas colunas. A data de criação aparece
// SÓ aqui — não se repete em nenhuma outra seção do painel.
function cartoesEstatisticas(guild) {
  const boosts = guild.premiumSubscriptionCount;
  const criado = Math.floor(guild.createdTimestamp / 1000);
  const linhas = [
    celulaEsq(emojiText('usuario'), formatarNumero(guild.memberCount), 'Membros')
      + cartao(emojiText('canal'), formatarNumero(guild.channels.cache.size), 'Canais'),
    celulaEsq(emojiText('lista'), formatarNumero(guild.roles.cache.size), 'Cargos')
      + cartao(emojiText('sorriso'), formatarNumero(guild.emojis.cache.size), 'Emojis'),
    celulaEsq(emojiText('trofeu'), boosts == null ? '—' : formatarNumero(boosts), 'Impulsionamentos')
      // Data curta numérica (:d → 07/07/2026): o formato :D renderizava a
      // data por extenso no idioma do cliente ("7 July 2026") e era longo
      // demais — "Criado em" quebrava para a linha de baixo. :d é curto e
      // independente de idioma; o rótulo continua "Criado em".
      + cartao(emojiText('calendario'), `<t:${criado}:d>`, 'Criado em'),
  ];
  return `## ${emojiText('grafico')} Estatísticas\n${linhas.join('\n')}`;
}

function viewMembros(guild) {
  const linhas = [
    celulaEsq(emojiText('usuario'), formatarNumero(guild.memberCount), 'Membros')
      + (guild.maxMembers ? cartao(emojiText('grafico'), formatarNumero(guild.maxMembers), 'Limite máximo') : ''),
    '',
    '-# Contagens detalhadas (online, bots) exigem uma varredura completa dos membros e não são exibidas aqui.',
  ];
  return linhas.join('\n');
}

function viewCanais(guild) {
  const canais = [...guild.channels.cache.values()];
  const porTipo = new Map();
  for (const c of canais) {
    const rotulo = TIPO_CANAL[c.type] ?? 'Outro';
    porTipo.set(rotulo, (porTipo.get(rotulo) ?? 0) + 1);
  }
  const tipos = [...porTipo.entries()].sort((a, b) => b[1] - a[1]);
  const linhas = [`**Total:** ${formatarNumero(canais.length)} canais`];
  for (let i = 0; i < tipos.length; i += 2) {
    const esq = tipos[i];
    const dir = tipos[i + 1];
    let linha = celulaEsq(emojiText('canal'), formatarNumero(esq[1]), esq[0]);
    if (dir) linha += cartao(emojiText('canal'), formatarNumero(dir[1]), dir[0]);
    linhas.push(linha);
  }
  // Distribuição por categoria-pai.
  const categorias = canais.filter((c) => c.type === ChannelType.GuildCategory);
  if (categorias.length > 0) {
    linhas.push('', '**Por categoria:**');
    for (const cat of categorias) {
      const filhos = canais.filter((c) => c.parentId === cat.id).length;
      linhas.push(`• **${cat.name}:** ${formatarNumero(filhos)}`);
    }
    const semCategoria = canais.filter((c) => c.type !== ChannelType.GuildCategory && !c.parentId).length;
    if (semCategoria > 0) linhas.push(`• **Sem categoria:** ${formatarNumero(semCategoria)}`);
  }
  return linhas.join('\n');
}

function cacheMembrosCompleto(guild) {
  // O cache só é confiável para contagens por cargo quando tem todo mundo.
  return guild.memberCount > 0 && guild.members.cache.size >= guild.memberCount;
}

function viewCargos(guild) {
  const cargos = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id) // fora o @everyone
    .sort((a, b) => b.position - a.position);
  const linhas = [`**Total:** ${formatarNumero(guild.roles.cache.size)} cargos`];
  const completo = cacheMembrosCompleto(guild);
  const top = cargos.slice(0, 10);
  if (top.length === 0) {
    linhas.push('-# Nenhum cargo além do @everyone.');
    return linhas.join('\n');
  }
  linhas.push('', '**Principais cargos:**');
  for (const cargo of top) {
    const hex = corHex(cargo.color);
    const membros = completo && cargo.members ? ` — ${formatarNumero(cargo.members.size)} membros` : '';
    linhas.push(`• **${cargo.name}**${hex ? ` (\`${hex}\`)` : ''}${membros}`);
  }
  if (cargos.length > 10) linhas.push(`-# ...e mais ${formatarNumero(cargos.length - 10)} cargos.`);
  if (!completo) linhas.push('\n-# Contagem de membros por cargo omitida: o cache de membros está incompleto.');
  return linhas.join('\n');
}

function viewSeguranca(guild) {
  return [
    `${emojiText('escudo')} **Verificação:** ${VERIFICACAO[guild.verificationLevel] ?? 'Indisponível'}`,
    `${emojiText('aviso')} **Filtro de conteúdo:** ${FILTRO_CONTEUDO[guild.explicitContentFilter] ?? 'Indisponível'}`,
    `${emojiText('engrenagem')} **MFA (2FA):** ${MFA[guild.mfaLevel] ?? 'Indisponível'}`,
    `${emojiText('aviso')} **NSFW:** ${NSFW[guild.nsfwLevel] ?? 'Indisponível'}`,
    `${emojiText('trofeu')} **Impulsionamento:** ${TIER_BOOST[guild.premiumTier] ?? 'Indisponível'}`,
  ];
}

// Monta o contêiner de uma view. `owner` é o dono (GuildMember ou null,
// quando o fetch falhou — aí mostra só a menção pelo ID).
function containerServerinfoPainel({ guild, owner = null, view = 'geral', executorId }) {
  const container = new ContainerBuilder().setAccentColor(ROXO);
  const icone = guild.iconURL?.({ size: 128 }) ?? null;
  const descricao = guild.description ?? null;

  // Cabeçalho: nome + status na MESMA linha (o "✓ Ativo" sozinho numa
  // linha era um órfão no meio do nada quando não havia ícone nem
  // descrição) + descrição em texto pequeno (só se existir). Sem ícone:
  // TextDisplay direto, sem Section.
  const titulo = `# ${guild.name} • ${emojiText('status_on')} Ativo`;
  const cabecalho = [new TextDisplayBuilder().setContent(titulo)];
  if (descricao) cabecalho.push(new TextDisplayBuilder().setContent(`-# ${descricao}`));
  if (icone) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(...cabecalho)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(icone)),
    );
  } else {
    container.addTextDisplayComponents(...cabecalho);
  }
  container.addSeparatorComponents(new SeparatorBuilder());

  if (view === 'geral') {
    // Banner inteligente: só aparece se o servidor tiver banner.
    const banner = guild.bannerURL?.({ size: 1024 }) ?? null;
    if (banner) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(banner),
        ),
      );
    }
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(cartoesEstatisticas(guild)),
    );
    container.addSeparatorComponents(new SeparatorBuilder());

    // Proprietário com avatar (avatar de usuário sempre existe, então a
    // Section é segura aqui). Sem dono/avatar: TextDisplay direto.
    const avatarDono = owner?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
    if (avatarDono) {
      container.addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
              `${emojiText('usuario')} **Proprietário**\n${owner} · ${owner.user?.username ?? owner.id}`,
            ),
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarDono)),
      );
    } else {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          owner
            ? `${emojiText('usuario')} **Proprietário:** ${owner} · ${owner.user?.username ?? owner.id}`
            : `${emojiText('usuario')} **Proprietário:** <@${guild.ownerId}>`,
        ),
      );
    }

    // ID + verificação + tier, com botão Copiar ID.
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(
          new TextDisplayBuilder().setContent(`${emojiText('id')} **ID do servidor**\n\`${guild.id}\``),
          new TextDisplayBuilder().setContent(
            `${emojiText('escudo')} **Verificação:** ${VERIFICACAO[guild.verificationLevel] ?? 'Indisponível'}\n`
            + `${emojiText('trofeu')} **Impulsionamento:** ${TIER_BOOST[guild.premiumTier] ?? 'Indisponível'}`,
          ),
        )
        .setButtonAccessory(
          new ButtonBuilder()
            .setCustomId(`serverinfo:copiar:${guild.id}:${executorId}`)
            .setLabel('Copiar ID')
            .setStyle(ButtonStyle.Secondary)
            .setEmoji(emojiOption('id')),
        ),
    );
  } else if (view === 'membros') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('usuario')} Membros\n${viewMembros(guild)}`),
    );
  } else if (view === 'canais') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('canal')} Canais\n${viewCanais(guild)}`),
    );
  } else if (view === 'cargos') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('lista')} Cargos\n${viewCargos(guild)}`),
    );
  } else {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('cadeado')} Segurança\n${viewSeguranca(guild).join('\n')}`),
    );
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(linhaBotoesNav(view, guild.id, executorId));
  return container;
}

// Busca os dados do servidor: dono via fetchOwner (nunca quebra —
// devolve null e o painel mostra a menção pelo ID).
async function resolverDadosServerinfo(client, guild) {
  const owner = await guild.fetchOwner().catch(() => null);
  return { guild, owner };
}

module.exports = {
  ROXO,
  VIEWS_VALIDAS,
  corHex,
  formatarNumero,
  cartao,
  celulaEsq,
  cartoesEstatisticas,
  containerServerinfoPainel,
  resolverDadosServerinfo,
  viewMembros,
  viewCanais,
  viewCargos,
  viewSeguranca,
};
