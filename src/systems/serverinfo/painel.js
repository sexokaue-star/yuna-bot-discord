// Painel do /serverinfo (Components V2): visão geral, membros, canais,
// cargos e segurança do servidor, no MESMO painel, sem mensagens
// duplicadas. Identidade visual: roxo como cor principal (acento do
// contêiner), cinza escuro/preto no resto. Mobile-first.
// customId dos botões: serverinfo:<view>:<guildId>:<executorId> — só o
// executor navega; qualquer outra pessoa recebe um aviso efêmero.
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

const VERIFICACAO = {
  [GuildVerificationLevel.None]: 'Nenhuma — qualquer conta pode falar',
  [GuildVerificationLevel.Low]: 'Baixa — conta com e-mail verificado',
  [GuildVerificationLevel.Medium]: 'Média — conta registrada há mais de 5 minutos',
  [GuildVerificationLevel.High]: 'Alta — membro há mais de 10 minutos',
  [GuildVerificationLevel.VeryHigh]: 'Muito alta — telefone verificado',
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
    botao('seguranca', 'Segurança', 'escudo'),
  );
}

// ---- Views ----

function viewGeral(guild, owner) {
  const linhas = [];
  const criado = Math.floor(guild.createdTimestamp / 1000);
  linhas.push(`${emojiText('id')} **ID**\n\`\`\`\n${guild.id}\n\`\`\``);
  if (owner) {
    linhas.push(`${emojiText('coracao')} **Proprietário:** ${owner} (${owner.user?.username ?? owner.id})`);
  } else {
    linhas.push(`${emojiText('coracao')} **Proprietário:** <@${guild.ownerId}>`);
  }
  linhas.push(`${emojiText('calendario')} **Criado em:** <t:${criado}:D> (<t:${criado}:R>)`);
  linhas.push(`${emojiText('escudo')} **Verificação:** ${VERIFICACAO[guild.verificationLevel] ?? 'Indisponível'}`);
  linhas.push(`${emojiText('trofeu')} **Impulsionamento:** ${TIER_BOOST[guild.premiumTier] ?? 'Indisponível'}`);
  return linhas;
}

function blocoEstatisticas(guild) {
  const boosts = guild.premiumSubscriptionCount;
  return [
    `${emojiText('usuario')} **Membros:** ${formatarNumero(guild.memberCount)}`,
    `${emojiText('canal')} **Canais:** ${formatarNumero(guild.channels.cache.size)}`,
    `${emojiText('lista')} **Cargos:** ${formatarNumero(guild.roles.cache.size)}`,
    `${emojiText('sorriso')} **Emojis:** ${formatarNumero(guild.emojis.cache.size)}`,
    `${emojiText('trofeu')} **Boosts:** ${boosts == null ? 'indisponível' : formatarNumero(boosts)}`,
  ].join('\n');
}

function viewMembros(guild) {
  const linhas = [
    `${emojiText('usuario')} **Total de membros:** ${formatarNumero(guild.memberCount)}`,
  ];
  if (guild.maxMembers) linhas.push(`${emojiText('grafico')} **Limite máximo:** ${formatarNumero(guild.maxMembers)}`);
  linhas.push(`\n-# Contagens detalhadas (online, bots) exigem uma varredura completa dos membros e não são exibidas aqui.`);
  return linhas;
}

function viewCanais(guild) {
  const canais = [...guild.channels.cache.values()];
  const porTipo = new Map();
  for (const c of canais) {
    const rotulo = TIPO_CANAL[c.type] ?? 'Outro';
    porTipo.set(rotulo, (porTipo.get(rotulo) ?? 0) + 1);
  }
  const linhas = [`${emojiText('canal')} **Total:** ${formatarNumero(canais.length)} canais`];
  for (const [rotulo, qtd] of [...porTipo.entries()].sort((a, b) => b[1] - a[1])) {
    linhas.push(`• **${rotulo}:** ${formatarNumero(qtd)}`);
  }
  // Distribuição por categoria-pai.
  const categorias = canais.filter((c) => c.type === ChannelType.GuildCategory);
  if (categorias.length > 0) {
    linhas.push('');
    linhas.push(`${emojiText('lista')} **Por categoria:**`);
    for (const cat of categorias) {
      const filhos = canais.filter((c) => c.parentId === cat.id).length;
      linhas.push(`• **${cat.name}:** ${formatarNumero(filhos)}`);
    }
    const semCategoria = canais.filter((c) => c.type !== ChannelType.GuildCategory && !c.parentId).length;
    if (semCategoria > 0) linhas.push(`• **Sem categoria:** ${formatarNumero(semCategoria)}`);
  }
  return linhas;
}

function cacheMembrosCompleto(guild) {
  // O cache só é confiável para contagens por cargo quando tem todo mundo.
  return guild.memberCount > 0 && guild.members.cache.size >= guild.memberCount;
}

function viewCargos(guild) {
  const cargos = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id) // fora o @everyone
    .sort((a, b) => b.position - a.position);
  const linhas = [`${emojiText('lista')} **Total:** ${formatarNumero(guild.roles.cache.size)} cargos`];
  const completo = cacheMembrosCompleto(guild);
  const top = cargos.slice(0, 10);
  if (top.length === 0) {
    linhas.push('-# Nenhum cargo além do @everyone.');
    return linhas;
  }
  linhas.push('');
  linhas.push(`${emojiText('estrela')} **Principais cargos:**`);
  for (const cargo of top) {
    const hex = corHex(cargo.color);
    const membros = completo && cargo.members ? ` — ${formatarNumero(cargo.members.size)} membros` : '';
    linhas.push(`• **${cargo.name}**${hex ? ` (\`${hex}\`)` : ''}${membros}`);
  }
  if (cargos.length > 10) linhas.push(`-# ...e mais ${formatarNumero(cargos.length - 10)} cargos.`);
  if (!completo) linhas.push(`\n-# Contagem de membros por cargo omitida: o cache de membros está incompleto.`);
  return linhas;
}

function viewSeguranca(guild) {
  return [
    `${emojiText('escudo')} **Nível de verificação:** ${VERIFICACAO[guild.verificationLevel] ?? 'Indisponível'}`,
    `${emojiText('aviso')} **Filtro de conteúdo explícito:** ${FILTRO_CONTEUDO[guild.explicitContentFilter] ?? 'Indisponível'}`,
    `${emojiText('engrenagem')} **MFA (2FA):** ${MFA[guild.mfaLevel] ?? 'Indisponível'}`,
    `${emojiText('aviso')} **Nível NSFW:** ${NSFW[guild.nsfwLevel] ?? 'Indisponível'}`,
    `${emojiText('trofeu')} **Tier de boost:** ${TIER_BOOST[guild.premiumTier] ?? 'Indisponível'}`,
  ];
}

// Monta o contêiner de uma view. `owner` é o dono (GuildMember ou null,
// quando o fetch falhou — aí mostra só a menção pelo ID).
function containerServerinfoPainel({ guild, owner = null, view = 'geral', executorId }) {
  const container = new ContainerBuilder().setAccentColor(ROXO);
  const icone = guild.iconURL?.({ size: 128 }) ?? null;

  // Cabeçalho: ícone + nome e ID do servidor.
  // Section SEMPRE precisa de accessory (miniatura ou botão): o toJSON
  // do Section quebra sem accessory. Sem ícone, usa TextDisplay direto.
  const cabecalho = [
    new TextDisplayBuilder().setContent(`# ${guild.name}`),
    new TextDisplayBuilder().setContent(
      `${emojiText('quadro')} **Informações do servidor**\n${emojiText('id')} **ID:** \`${guild.id}\``,
    ),
  ];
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
    const banner = guild.bannerURL?.({ size: 1024 }) ?? null;
    if (banner) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(banner),
        ),
      );
      container.addSeparatorComponents(new SeparatorBuilder());
    } else {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent('-# Este servidor não tem banner.'),
      );
      container.addSeparatorComponents(new SeparatorBuilder());
    }
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(viewGeral(guild, owner).join('\n')));
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('grafico')} Estatísticas\n${blocoEstatisticas(guild)}`),
    );
  } else if (view === 'membros') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('usuario')} Membros\n${viewMembros(guild).join('\n')}`),
    );
  } else if (view === 'canais') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('canal')} Canais\n${viewCanais(guild).join('\n')}`),
    );
  } else if (view === 'cargos') {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('lista')} Cargos\n${viewCargos(guild).join('\n')}`),
    );
  } else {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('escudo')} Segurança\n${viewSeguranca(guild).join('\n')}`),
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
  containerServerinfoPainel,
  resolverDadosServerinfo,
  viewGeral,
  blocoEstatisticas,
  viewMembros,
  viewCanais,
  viewCargos,
  viewSeguranca,
};
