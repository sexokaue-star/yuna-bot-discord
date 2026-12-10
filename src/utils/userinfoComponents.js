// /userinfo estilo Zany: embed com as informações do usuário,
// menu "Mais informações" e seletor para ver outros membros.
// Antes de mostrar, a Yuna responde com um carregamento e depois edita.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  EmbedBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  Routes,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  UserFlagsBitField,
  UserSelectMenuBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');
const { getCorPainel } = require('../database/config');
const { getPerfil, registrarVisualizacao } = require('../database/userinfo');

const INSIGNIAS = {
  Staff: 'Equipe do Discord',
  Partner: 'Parceiro do Discord',
  HypeSquad: 'HypeSquad',
  BugHunterLevel1: 'Caçador de Bugs',
  BugHunterLevel2: 'Caçador de Bugs (nível 2)',
  HypeSquadOnlineHouse1: 'Bravery',
  HypeSquadOnlineHouse2: 'Brilliance',
  HypeSquadOnlineHouse3: 'Balance',
  PremiumEarlySupporter: 'Apoiador Inicial',
  TeamPseudoUser: 'Equipe',
  VerifiedBot: 'Bot Verificado',
  VerifiedDeveloper: 'Desenvolvedor Verificado',
  CertifiedModerator: 'Moderador Certificado',
  ActiveDeveloper: 'Desenvolvedor Ativo',
};

const NITRO = { 1: 'Nitro Classic', 2: 'Nitro', 3: 'Nitro Basic' };

// Insígnias do perfil (as que aparecem no "Suas insígnias" do Discord).
// Vêm do endpoint de perfil; o mapa cobre o id e a descrição em inglês.
const INSIGNIAS_PERFIL = {
  active_developer: 'Desenvolvedor Ativo',
  early_supporter: 'Apoiador Inicial',
  hypesquad_bravery: 'HypeSquad Bravery',
  hypesquad_brilliance: 'HypeSquad Brilliance',
  hypesquad_balance: 'HypeSquad Balance',
  hypesquad: 'HypeSquad Events',
  bug_hunter_level_1: 'Caçador de Bugs',
  bug_hunter_level_2: 'Caçador de Bugs (nível 2)',
  staff: 'Equipe do Discord',
  partner: 'Parceiro do Discord',
  verified_bot_developer: 'Desenvolvedor Verificado',
  moderator_programs_alumni: 'Moderador Certificado',
  nitro: 'Nitro',
  'Nitro Subscriber': 'Nitro',
  'Active Developer': 'Desenvolvedor Ativo',
  'Early Supporter': 'Apoiador Inicial',
  'HypeSquad Bravery': 'HypeSquad Bravery',
  'HypeSquad Brilliance': 'HypeSquad Brilliance',
  'HypeSquad Balance': 'HypeSquad Balance',
  'HypeSquad Events': 'HypeSquad Events',
  'Bug Hunter Level 1': 'Caçador de Bugs',
  'Bug Hunter Level 2': 'Caçador de Bugs (nível 2)',
  'Discord Employee': 'Equipe do Discord',
  'Partnered Server Owner': 'Parceiro do Discord',
  'Verified Bot Developer': 'Desenvolvedor Verificado',
  'Moderator Programs Alumni': 'Moderador Certificado',
  'Certified Moderator': 'Moderador Certificado',
};

// Insígnia (nome em pt-BR) -> emoji da Yuna (arte oficial do Discord).
// Sem emoji: mostra o nome.
const BADGE_EMOJI = {
  'Equipe do Discord': 'badge_staff',
  'Parceiro do Discord': 'badge_partner',
  HypeSquad: 'badge_hypesquad',
  'HypeSquad Events': 'badge_hypesquad',
  'Caçador de Bugs': 'badge_bughunter1',
  'Caçador de Bugs (nível 2)': 'badge_bughunter2',
  Bravery: 'badge_bravery',
  'HypeSquad Bravery': 'badge_bravery',
  Brilliance: 'badge_brilliance',
  'HypeSquad Brilliance': 'badge_brilliance',
  Balance: 'badge_balance',
  'HypeSquad Balance': 'badge_balance',
  'Apoiador Inicial': 'badge_early_supporter',
  'Desenvolvedor Verificado': 'badge_verified_developer',
  'Moderador Certificado': 'badge_certified_moderator',
  'Desenvolvedor Ativo': 'badge_active_developer',
  Nitro: 'badge_nitro',
  'Nitro Classic': 'badge_nitro',
  'Nitro Basic': 'badge_nitro',
};

function nomeInsigniaPerfil(b) {
  return INSIGNIAS_PERFIL[b.id] ?? INSIGNIAS_PERFIL[b.description] ?? b.description ?? b.id ?? null;
}

function insigniasParaEmbed(lista) {
  if (!lista.length) return 'Nenhuma';
  return lista.map((n) => (BADGE_EMOJI[n] ? emojiText(BADGE_EMOJI[n]) : n)).join(' ');
}

// Datas no fuso de Recife, no formato do Zany:
// "27 de maio de 2021, às 11:48 (5 anos 6 meses 12 dias)"
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function dataRecife(timestamp) {
  const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp));
  const [ano, mes, dia] = s.split('-').map(Number);
  return { ano, mes, dia };
}

function dataPorExtenso(timestamp) {
  const { ano, mes, dia } = dataRecife(timestamp);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(timestamp));
  return `${dia} de ${MESES[mes - 1]} de ${ano}, às ${hora}`;
}

function duracaoAte(timestamp) {
  const de = dataRecife(timestamp);
  const ate = dataRecife(Date.now());
  let anos = ate.ano - de.ano;
  let meses = ate.mes - de.mes;
  let dias = ate.dia - de.dia;
  if (dias < 0) {
    meses -= 1;
    dias += new Date(ate.ano, ate.mes - 1, 0).getDate();
  }
  if (meses < 0) { anos -= 1; meses += 12; }
  const partes = [];
  if (anos > 0) partes.push(`${anos} ${anos === 1 ? 'ano' : 'anos'}`);
  if (meses > 0) partes.push(`${meses} ${meses === 1 ? 'mês' : 'meses'}`);
  if (dias > 0 || partes.length === 0) partes.push(`${dias} ${dias === 1 ? 'dia' : 'dias'}`);
  return partes.join(' ');
}

// "Hoje às 23:24" / "Ontem às 23:24" / "09/12/2026 às 23:24"
function quando(timestamp) {
  const hoje = dataRecife(Date.now());
  const ontem = dataRecife(Date.now() - 24 * 60 * 60 * 1000);
  const dia = dataRecife(timestamp);
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(timestamp));
  if (dia.ano === hoje.ano && dia.mes === hoje.mes && dia.dia === hoje.dia) return `Hoje às ${hora}`;
  if (dia.ano === ontem.ano && dia.mes === ontem.mes && dia.dia === ontem.dia) return `Ontem às ${hora}`;
  return `${String(dia.dia).padStart(2, '0')}/${String(dia.mes).padStart(2, '0')}/${dia.ano} às ${hora}`;
}

// Container V2 do avatar: imagem grande + botão para baixar.
// Usado pelo /avatar.
function containerAvatar(user) {
  const url = user.displayAvatarURL({ size: 1024 });
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# ${emojiText('avatar')} Avatar de ${user.username}`),
  );
  container.addMediaGalleryComponents(
    new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(url),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Baixar avatar')
        .setStyle(ButtonStyle.Link)
        .setURL(url)
        .setEmoji(emojiOption('quadro')),
    ),
  );
  return container;
}

// Avatar como embed (opção Avatar do /userinfo e botão antigo).
// A cor é a dos painéis do servidor (roxo por padrão).
function embedAvatar(user, guildId = null) {
  const url = user.displayAvatarURL({ size: 1024 });
  const embed = new EmbedBuilder()
    .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
    .setTitle(`${emojiText('quadro')} Avatar de ${user.username}`)
    .setImage(url)
    .setColor(getCorPainel(guildId));
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Baixar avatar')
      .setStyle(ButtonStyle.Link)
      .setURL(url)
      .setEmoji(emojiOption('quadro')),
  );
  return { embed, components: [row] };
}

// Carregamento que aparece antes do resultado (que nem o do Zany).
function embedCarregando(nome, guildId = null) {
  return new EmbedBuilder()
    .setDescription(`${emojiText('loading')} Carregando informações${nome ? ` de **${nome}**` : ''}...`)
    .setColor(getCorPainel(guildId));
}

// Busca os dados brutos do usuário (flags, Nitro, banner, decoração)
// direto na API — o objeto do Discord que vem no comando nem sempre
// traz esses campos, e era por isso que as insígnias ficavam vazias.
// Também tenta o endpoint de perfil, que traz as insígnias que aparecem
// no "Suas insígnias" (Desenvolvedor Ativo, Apoiador Inicial, Nitro...).
// Se o perfil estiver privado ou o Discord bloquear o acesso para bots,
// volta para as flags clássicas.
async function montarInsignias(client, user, member, flagsExtras) {
  let raw = null;
  try {
    raw = await client.rest.get(Routes.user(user.id));
  } catch {
    raw = null;
  }
  let profile = null;
  try {
    profile = await client.rest.get(`/users/${user.id}/profile`);
  } catch {
    profile = null;
  }
  // As insígnias podem vir de vários lugares — a API direta
  // (GET /users/{id}) devolve `flags` e `public_flags` zerados para
  // bots, então juntamos todas as fontes: as flags que vieram
  // resolvidas na interação, o usuário do membro (payload do servidor)
  // e a API direta. O log mostra cada fonte para diagnosticar.
  const fontes = {
    resolvidas: flagsExtras ?? null,
    membro: member?.user?.flags?.toArray?.() ?? null,
    usuario: user.flags?.toArray?.() ?? null,
    apiPublic: raw?.public_flags != null ? new UserFlagsBitField(raw.public_flags).toArray() : null,
    apiFlags: raw?.flags != null ? new UserFlagsBitField(raw.flags).toArray() : null,
  };
  console.log(`[userinfo] ${user.username}: perfil=${profile ? `${profile.badges?.length ?? 0} insígnias` : 'indisponível'}, flags resolvidas=${JSON.stringify(fontes.resolvidas)} membro=${JSON.stringify(fontes.membro)} usuario=${JSON.stringify(fontes.usuario)} apiPublic=${JSON.stringify(fontes.apiPublic)}`);
  const lista = [];
  for (const b of profile?.badges ?? []) {
    const nome = nomeInsigniaPerfil(b);
    if (nome && !lista.includes(nome)) lista.push(nome);
  }
  const flags = [...new Set([
    ...(fontes.resolvidas ?? []),
    ...(fontes.membro ?? []),
    ...(fontes.usuario ?? []),
    ...(fontes.apiPublic ?? []),
    ...(fontes.apiFlags ?? []),
  ])].filter((f) => f !== 'None'); // o bitfield sempre inclui 'None' (valor 0)
  for (const f of flags) {
    const nome = INSIGNIAS[f] ?? f;
    if (!lista.includes(nome)) lista.push(nome);
  }
  if (user.bot && !lista.includes('Bot')) lista.unshift('Bot');
  if (NITRO[raw?.premium_type] && !lista.includes(NITRO[raw.premium_type])) lista.push(NITRO[raw.premium_type]);
  if (raw?.avatar_decoration_data?.asset && !lista.includes('Decoração de avatar')) lista.push('Decoração de avatar');
  if (member?.premiumSinceTimestamp && !lista.includes('Impulsionando o servidor')) lista.push('Impulsionando o servidor');
  return { texto: lista.join(', ') || 'Nenhuma', lista, raw, profileOk: !!profile };
}

// Aviso de perfil privado, no estilo do Zany: o Discord não mostra
// para bots os dados privados do perfil (bio, pronomes, conexões).
// Mostra quando a Yuna não conseguiu ver o perfil (privado ou bloqueado
// para bots). Vai como texto da mensagem, acima do embed.
function avisoPerfil(perfil, profileOk) {
  if (profileOk) return null;
  const ultimo = perfil.ultimoVisto
    ? ` — há ${duracaoAte(new Date(perfil.ultimoVisto).getTime())}`
    : '';
  return `-# ${emojiText('aviso')} Este usuário privou o perfil no Discord. Informações privadas como **bio**, **pronomes**, **insígnias de perfil**, **Nitro/Boost**, **conexões** e **cores** podem não aparecer ou ficar incompletas.\n-# ${emojiText('msg')} Como o perfil está **privado** no Discord, estou exibindo os dados da última vez que foi detectado **público**${ultimo}. Algumas informações podem estar desatualizadas.`;
}

// Monta o embed completo de um usuário (busca, registra a
// visualização e devolve embed + linhas de componentes).
// usuarioResolvido é o usuário como veio na interação (slash command
// ou menu) — as flags dele vêm no payload; se buscar de novo pela API,
// as flags voltam zeradas e se perdem, então elas são guardadas antes.
// membroResolvido é o membro como veio na interação — ele já traz a
// data de entrada no servidor, sem depender do cache ou de uma busca
// na API; sem ele, a data some quando essa busca falha. Sem membro
// (usuário fora do servidor ou comando na DM), o campo "Entrou no
// servidor em" nem aparece no embed.
async function montarEmbedUserinfo(client, guild, userId, executor, usuarioResolvido, membroResolvido) {
  const user = usuarioResolvido ?? await client.users.fetch(userId).catch(() => null);
  if (!user) return null;
  const flagsResolvidas = usuarioResolvido?.flags?.toArray?.() ?? null;
  await user.fetch().catch(() => {});
  const member = membroResolvido
    ?? guild?.members.cache.get(userId)
    ?? await guild?.members.fetch(userId).catch((err) => {
      console.log(`[userinfo] ${user.username}: não consegui buscar o membro (${err?.message ?? err})`);
      return null;
    });
  const { lista: insignias, profileOk } = await montarInsignias(client, user, member, flagsResolvidas);
  const bannerUrl = user.bannerURL?.({ size: 512 }) ?? null;
  const perfil = registrarVisualizacao(user, member, executor, bannerUrl);
  const aviso = avisoPerfil(perfil, profileOk);
  const embed = embedUserinfo(user, member, executor, perfil.views, insignias, guild?.id ?? null);
  return { aviso, embed, components: linhasUserinfo(user) };
}

function embedUserinfo(user, member, executor, views, insignias, guildId = null) {
  const embed = new EmbedBuilder()
    .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
    .setThumbnail(user.displayAvatarURL({ size: 256 }))
    .setDescription(
      `${emojiText('mencao')} **Menção:** <@${user.id}>\n`
      + `${emojiText('usuario')} **Tag**\n\`\`\`\n${user.username}\n\`\`\`\n`
      + `${emojiText('id')} **ID**\n\`\`\`\n${user.id}\n\`\`\`\n`
      + `${emojiText('brilho')} **Insígnias**\n${insigniasParaEmbed(insignias)}\n`
      + `${emojiText('calendario')} **Conta criada em**\n${dataPorExtenso(user.createdTimestamp)} (${duracaoAte(user.createdTimestamp)})`
      // Sem membro (fora do servidor ou DM), a linha nem aparece:
      // não faz sentido mostrar "Entrou no servidor em —".
      + (member?.joinedTimestamp
        ? `\n${emojiText('calendario_mais')} **Entrou no servidor em**\n${dataPorExtenso(member.joinedTimestamp)} (${duracaoAte(member.joinedTimestamp)})`
        : ''),
    )
    .setFooter({ text: `Comando executado por: ${executor.username} | Visualizações: ${views} | ${quando(Date.now())}`, iconURL: executor.displayAvatarURL() })
    .setColor(getCorPainel(guildId));
  return embed;
}

function linhasUserinfo(user) {
  return [
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`menu_userinfo_mais:${user.id}`)
        .setPlaceholder('Mais informações.')
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel('Avatar')
            .setValue('avatar')
            .setDescription('Visualizar o avatar')
            .setEmoji(emojiOption('quadro')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Tag de servidor')
            .setValue('tag')
            .setDescription('Nome que aparece neste servidor')
            .setEmoji(emojiOption('msg')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Cores do perfil')
            .setValue('cores')
            .setDescription('Códigos HEX das cores do perfil')
            .setEmoji(emojiOption('brilho')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Nomes anteriores')
            .setValue('nomes')
            .setDescription('Nomes que a Yuna já viu')
            .setEmoji(emojiOption('lista')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Ícones antigos')
            .setValue('icones')
            .setDescription('Avatares que a Yuna já viu')
            .setEmoji(emojiOption('robo')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Banners antigos')
            .setValue('banners')
            .setDescription('Banners que a Yuna já viu')
            .setEmoji(emojiOption('quadro')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Últimas mensagens')
            .setValue('mensagens')
            .setDescription('Últimas mensagens que a Yuna viu')
            .setEmoji(emojiOption('msg')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Última call')
            .setValue('call')
            .setDescription('Última call que a Yuna viu')
            .setEmoji(emojiOption('megafone')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Servidores')
            .setValue('servidores')
            .setDescription('Servidores em comum com a Yuna')
            .setEmoji(emojiOption('escudo')),
          new StringSelectMenuOptionBuilder()
            .setLabel('Histórico de visualizações')
            .setValue('historico')
            .setDescription('Quem já viu esse perfil')
            .setEmoji(emojiOption('lista')),
        ),
    ),
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('select_userinfo_membro')
        .setPlaceholder('Ver informações de outros membros no servidor.'),
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_userinfo_atualizar:${user.id}`)
        .setLabel('Atualizar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('atualizar')),
      new ButtonBuilder()
        .setLabel('Baixar avatar')
        .setStyle(ButtonStyle.Link)
        .setURL(user.displayAvatarURL({ size: 1024 }))
        .setEmoji(emojiOption('quadro')),
    ),
  ];
}

module.exports = {
  containerAvatar,
  embedAvatar,
  embedCarregando,
  montarEmbedUserinfo,
  montarInsignias,
  avisoPerfil,
  dataPorExtenso,
  duracaoAte,
  quando,
};
