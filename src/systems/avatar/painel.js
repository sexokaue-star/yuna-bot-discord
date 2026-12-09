// Painel do /avatar (Components V2): navegação entre avatar, banner e
// informações públicas do perfil, no MESMO painel, sem mensagens
// duplicadas. Identidade visual: roxo como cor principal (acento do
// contêiner), cinza escuro/preto no resto. Mobile-first.
// customId dos botões: avatar:<view>:<targetId>:<executorId> — só o
// executor navega; qualquer outra pessoa recebe um aviso efêmero.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiOption, emojiText } = require('../../utils/emojis');

const ROXO = 0x8b5cf6;

const VIEWS_VALIDAS = new Set(['avatar', 'banner', 'info']);

function avatarUrl(user) {
  return user.displayAvatarURL({ size: 1024 });
}

function bannerUrl(user) {
  return user.bannerURL?.({ size: 1024 }) ?? null;
}

function corHex(accentColor) {
  if (accentColor == null) return null;
  return `#${accentColor.toString(16).padStart(6, '0').toUpperCase()}`;
}

function linhaBotoesNav(view, targetId, executorId) {
  const botao = (v, rotulo, emoji) => new ButtonBuilder()
    .setCustomId(`avatar:${v}:${targetId}:${executorId}`)
    .setLabel(rotulo)
    .setStyle(v === view ? ButtonStyle.Primary : ButtonStyle.Secondary)
    .setEmoji(emojiOption(emoji));
  return new ActionRowBuilder().addComponents(
    botao('avatar', 'Avatar', 'quadro'),
    botao('banner', 'Banner', 'formato'),
    botao('info', 'Informações', 'lista'),
  );
}

function linhaBotoesLinks(url) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel('Ampliar')
      .setStyle(ButtonStyle.Link)
      .setURL(url)
      .setEmoji(emojiOption('mais')),
    new ButtonBuilder()
      .setLabel('Baixar')
      .setStyle(ButtonStyle.Link)
      .setURL(url)
      .setEmoji(emojiOption('quadro')),
  );
}

// Monta o contêiner de uma view. `user` é o alvo, `member` o membro no
// servidor (null fora do servidor ou na DM), `bannerUrl` a URL do banner
// em 1024 (só usada na view de banner), `executorId` quem usou o /avatar.
function containerAvatarPainel({ user, member = null, view = 'avatar', bannerUrl: banner = null, executorId }) {
  const avatar = avatarUrl(user);
  const nomeExibicao = user.globalName ?? user.username;
  const container = new ContainerBuilder().setAccentColor(ROXO);

  // Cabeçalho: miniatura + nome de usuário, exibição e ID.
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${user.username}`),
        new TextDisplayBuilder().setContent(
          `${emojiText('usuario')} **Nome de exibição:** ${nomeExibicao}\n${emojiText('id')} **ID:** \`${user.id}\``,
        ),
      )
      .setThumbnailAccessory(
        new ThumbnailBuilder().setURL(user.displayAvatarURL({ size: 128 })),
      ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  if (view === 'avatar') {
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(avatar),
      ),
    );
  } else if (view === 'banner') {
    if (banner) {
      container.addMediaGalleryComponents(
        new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(banner),
        ),
      );
    } else {
      container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${emojiText('aviso')} **Este usuário não tem banner.**\n-# Banners só aparecem quando a pessoa define um no perfil do Discord.`,
        ),
      );
    }
  } else {
    // Informações públicas do perfil.
    const criado = Math.floor(user.createdTimestamp / 1000);
    const linhas = [
      `${emojiText('usuario')} **Nome de usuário:** ${user.username}`,
      `${emojiText('usuario')} **Nome de exibição:** ${nomeExibicao}`,
      `${emojiText('id')} **ID**\n\`\`\`\n${user.id}\n\`\`\``,
      `${emojiText('calendario')} **Conta criada em:** <t:${criado}:D> (<t:${criado}:R>)`,
    ];
    // Sem membro (fora do servidor ou DM), a linha nem aparece.
    if (member?.joinedTimestamp) {
      const entrou = Math.floor(member.joinedTimestamp / 1000);
      linhas.push(`${emojiText('calendario_mais')} **Entrou no servidor em:** <t:${entrou}:D> (<t:${entrou}:R>)`);
    }
    const hex = corHex(user.accentColor);
    if (hex) linhas.push(`${emojiText('brilho')} **Cor de destaque:** \`${hex}\``);
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(linhas.join('\n')),
    );
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(linhaBotoesNav(view, user.id, executorId));
  // Ampliar/Baixar sempre apontam para a imagem da view atual (na view
  // de informações, o avatar). Sem banner, não há imagem para abrir.
  const imagemAtual = view === 'banner' ? banner : avatar;
  if (imagemAtual) container.addActionRowComponents(linhaBotoesLinks(imagemAtual));
  return container;
}

// Busca os dados do alvo para uma view: usuário com force (traz banner
// e cor de destaque) + membro por ID (nunca fetch sem argumento).
async function resolverDadosAvatar(client, guild, targetId, view) {
  const user = await client.users.fetch(targetId, { force: true }).catch(() => null);
  if (!user) return null;
  const member = guild
    ? (guild.members.cache.get(targetId) ?? await guild.members.fetch(targetId).catch(() => null))
    : null;
  const banner = view === 'banner' ? bannerUrl(user) : null;
  return { user, member, bannerUrl: banner };
}

module.exports = {
  ROXO,
  VIEWS_VALIDAS,
  avatarUrl,
  bannerUrl,
  corHex,
  containerAvatarPainel,
  resolverDadosAvatar,
};
