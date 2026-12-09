// /userinfo estilo Zany: container com as informações do usuário,
// menu "Mais informações" e seletor para ver outros membros.
// Antes de mostrar, a Yuna responde com um carregamento e depois edita.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  Routes,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
  UserFlagsBitField,
  UserSelectMenuBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');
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

function nomeInsigniaPerfil(b) {
  return INSIGNIAS_PERFIL[b.id] ?? INSIGNIAS_PERFIL[b.description] ?? b.description ?? b.id ?? null;
}

function horaRecife() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Recife' });
}

function dataLonga(timestamp) {
  const s = Math.floor(timestamp / 1000);
  return `<t:${s}:F> (<t:${s}:R>)`;
}

function dataRelativa(iso) {
  return `<t:${Math.floor(new Date(iso).getTime() / 1000)}:R>`;
}

// Container V2 do avatar: imagem grande + botão para baixar.
// Usado pela opção Avatar do /userinfo, pelo botão antigo e pelo /avatar.
function containerAvatar(user) {
  const url = user.displayAvatarURL({ size: 1024 });
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('quadro')} Avatar de ${user.username}`),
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

// Carregamento que aparece antes do resultado (que nem o do Zany).
function containerCarregando(nome) {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${emojiText('loading')} Carregando informações${nome ? ` de **${nome}**` : ''}...`,
    ),
  );
  return container;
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
  return { texto: lista.join(', ') || 'Nenhuma', raw, profileOk: !!profile };
}

// Aviso de perfil incompleto, no estilo do Zany: o Discord não mostra
// para bots os dados privados do perfil (bio, pronomes, conexões).
// Mostra quando a Yuna não conseguiu ver o perfil (privado ou bloqueado
// para bots) e não vê quase nada dele.
function avisoPerfil(raw, perfil, profileOk) {
  if (profileOk) return null;
  const temNitro = (raw?.premium_type ?? 0) > 0;
  const temBanner = !!raw?.banner;
  const temCor = raw?.accent_color != null;
  if (temNitro || temBanner || temCor) return null;
  const ultimoVisto = perfil.ultimoVisto ? ` — dados da última vez que vi esse perfil ${dataRelativa(perfil.ultimoVisto)}` : '';
  return `⚠️ Algumas informações do perfil podem não aparecer: **bio**, **pronomes**, **conexões** e **cores** são dados privados que o Discord não mostra para bots. Estou mostrando o que consegui ver agora${ultimoVisto}.`;
}

// Monta o container completo de um usuário (busca, registra a
// visualização e devolve o container pronto).
async function montarContainerUserinfo(client, guild, userId, executor, usuarioResolvido) {
  const user = usuarioResolvido ?? await client.users.fetch(userId).catch(() => null);
    const flagsResolvidas = usuarioResolvido?.flags?.toArray?.() ?? null;
  if (!user) return null;
  await user.fetch().catch(() => {});
  const member = guild.members.cache.get(userId)
    ?? await guild.members.fetch(userId).catch(() => null);
  const { texto: insignias, raw, profileOk } = await montarInsignias(client, user, member, flagsResolvidas);
  const bannerUrl = user.bannerURL?.({ size: 512 }) ?? null;
  const perfil = registrarVisualizacao(user, member, executor, bannerUrl);
  const aviso = avisoPerfil(raw, perfil, profileOk);
  return containerUserinfo(user, member, executor, perfil.views, insignias, aviso);
}

function containerUserinfo(user, member, executor, views, insignias, aviso) {
  const cargos = member
    ? member.roles.cache.filter((r) => r.id !== member.guild.id).map((r) => r.toString()).join(' ') || 'Nenhum'
    : '—';
  const boost = member?.premiumSinceTimestamp
    ? `Sim, desde ${dataLonga(member.premiumSinceTimestamp)}`
    : 'Não';
  const corCargo = member?.displayHexColor && member.displayHexColor !== '#000000'
    ? member.displayHexColor
    : '—';
  const corPerfil = user.accentColor ? `#${user.accentColor.toString(16).padStart(6, '0')}` : '—';

  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('lista')} ${user.username}`),
        new TextDisplayBuilder().setContent(
          `**Tag:** ${user.username}\n**Menção:** <@${user.id}>\n**ID:** ${user.id}`,
        ),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ size: 128 }))),
  );
  if (aviso) {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(aviso));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**${emojiText('estrela')} Insígnias:** ${insignias}\n**${emojiText('alfinete')} Conta criada em:** ${dataLonga(user.createdTimestamp)}\n**${emojiText('ola')} Entrou no servidor em:** ${member ? dataLonga(member.joinedTimestamp) : '—'}\n**${emojiText('escudo')} Cargos:** ${cargos}\n**${emojiText('brilho')} Boost:** ${boost}\n**${emojiText('quadro')} Cor do perfil:** ${corPerfil} • **Cor do cargo:** ${corCargo}`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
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
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId('select_userinfo_membro')
        .setPlaceholder('Ver informações de outros membros no servidor.'),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_userinfo_atualizar:${user.id}`)
        .setLabel('Atualizar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('brilho')),
      new ButtonBuilder()
        .setLabel('Baixar avatar')
        .setStyle(ButtonStyle.Link)
        .setURL(user.displayAvatarURL({ size: 1024 }))
        .setEmoji(emojiOption('quadro')),
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# Comando executado por: ${executor.username} | Visualizações: ${views} | Hoje às ${horaRecife()}`,
    ),
  );
  return container;
}

module.exports = {
  containerUserinfo,
  containerCarregando,
  containerAvatar,
  montarContainerUserinfo,
  montarInsignias,
  avisoPerfil,
  dataLonga,
  dataRelativa,
  horaRecife,
};
