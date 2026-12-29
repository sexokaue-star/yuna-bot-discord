import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MediaGalleryItemBuilder, MessageFlags, SectionBuilder, SeparatorBuilder,
  SlashCommandBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder,
  TextDisplayBuilder, ThumbnailBuilder,
  type GuildMember, type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig, getProfileHistory, getProfileViews, getUserXp, recordProfileView, snapshotProfile, type ProfileHistory } from '../../database/index.js';
import { descriptionLocalizations, t, type LocaleKey } from '../../locales/index.js';
import { emoji, EMOJIS, type EmojiName } from '../../config/emojis.js';

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|>#\-])/g, '\\$1');
}
const ts = (d: Date | null | undefined, style = 'F') =>
  d ? `<t:${Math.floor(d.getTime() / 1000)}:${style}>` : '—';

/** Idade relativa legível: "5 anos 7 meses 1 dia" / "3 horas". */
export function relativeAge(from: Date, lang?: string | null, now = new Date()): string {
  let ms = Math.max(0, now.getTime() - from.getTime());
  const minute = 60000, hour = 60 * minute, day = 24 * hour;
  const years = Math.floor(ms / (365.25 * day)); ms -= years * 365.25 * day;
  const months = Math.floor(ms / (30.44 * day)); ms -= months * 30.44 * day;
  const days = Math.floor(ms / day); ms -= days * day;
  const hours = Math.floor(ms / hour); ms -= hours * hour;
  const minutes = Math.floor(ms / minute);
  const parts: Array<[number, string]> = [
    [years, 'year'], [months, 'month'], [days, 'day'], [hours, 'hour'], [minutes, 'minute'],
  ];
  const shown = parts.filter(([n]) => n > 0).slice(0, 3);
  if (!shown.length) shown.push([0, 'minute']);
  return shown.map(([n, unit]) =>
    `${n} ${t(lang, `userinfo.unit.${unit}${n === 1 ? '' : 's'}` as LocaleKey)}`).join(' ');
}

// Insígnias públicas da API (flags). Flags internas (MFASMS, Spammer etc.)
// ficam de fora — só o que o Discord mostra como badge.
const BADGES: Record<string, string> = {
  Staff: 'Discord Staff',
  Partner: 'Partnered Server Owner',
  Hypesquad: 'HypeSquad Events',
  BugHunterLevel1: 'Bug Hunter',
  BugHunterLevel2: 'Bug Hunter Gold',
  HypeSquadOnlineHouse1: 'HypeSquad Bravery',
  HypeSquadOnlineHouse2: 'HypeSquad Brilliance',
  HypeSquadOnlineHouse3: 'HypeSquad Balance',
  PremiumEarlySupporter: 'Early Supporter',
  VerifiedBot: 'Verified Bot',
  VerifiedDeveloper: 'Early Verified Bot Developer',
  CertifiedModerator: 'Discord Certified Moderator',
  ActiveDeveloper: 'Active Developer',
};

const BADGE_EMOJI: Record<string, EmojiName> = {
  'Discord Staff': 'badgestaff', 'Partnered Server Owner': 'badgepartner',
  'HypeSquad Events': 'badgebravery', 'Bug Hunter': 'badgebughunter', 'Bug Hunter Gold': 'badgebughunter',
  'HypeSquad Bravery': 'badgebravery', 'HypeSquad Brilliance': 'badgebrilliance',
  'HypeSquad Balance': 'badgebalance', 'Early Supporter': 'badgeearlysupporter',
  'Early Verified Bot Developer': 'badgeverifieddev', 'Discord Certified Moderator': 'badgecertifiedmod',
  'Active Developer': 'badgeactivedev', 'Nitro (?)': 'badgenitro', 'Server Booster': 'badgebooster',
};
export function badgeDisplay(name: string): string {
  const e = BADGE_EMOJI[name];
  return e ? emoji(e) : '✦';
}

export function badgeNames(
  user: User, member?: GuildMember | null, boostingElsewhere = false,
): string[] {
  const u = user as { flags?: { toArray(): string[] } | null;
    publicFlags?: { toArray(): string[] } | null };
  const flags = [...(u.flags?.toArray?.() ?? []), ...(u.publicFlags?.toArray?.() ?? [])];
  const names = flags.map((f) => BADGES[f]).filter(Boolean);
  // Deduzido: avatar animado ou banner costumam indicar Nitro
  if (user.avatar?.startsWith('a_') || user.banner) names.push('Nitro (?)');
  // Booster: premiumSince só existe por servidor. Vale o servidor atual
  // ou qualquer outro servidor onde a Kurova está (checkBoostAcrossGuilds).
  // Boost em servidor sem a Kurova a API do Discord não expõe pra bot nenhum.
  if (member?.premiumSince || boostingElsewhere) names.push('Server Booster');
  return [...new Set(names)];
}

export interface BoostCheck { boosting: boolean; servers: string[] }

/**
 * Procura o usuário em TODOS os servidores onde a Kurova está: usa o cache
 * de membros e busca (fetch) nos servidores onde ele ainda não está em cache.
 * Retorna se ele dá boost em algum deles e em quais servidores foi encontrado.
 */
export async function checkBoostAcrossGuilds(
  client: KurovaClient, targetId: string,
): Promise<BoostCheck> {
  const guilds = [...client.guilds.cache.values()];
  const members = await Promise.all(guilds.map(async (guild) => {
    const cached = guild.members.cache.get(targetId);
    if (cached) return { guild, member: cached as GuildMember | null };
    const fetched = await guild.members.fetch(targetId).catch(() => null);
    return { guild, member: fetched };
  }));
  return {
    boosting: members.some(({ member }) => !!member?.premiumSince),
    servers: members.filter(({ member }) => member).map(({ guild }) => guild.name),
  };
}

/** Data no formato da referência, sem dia da semana: "27 de maio de 2021, às 11:48". */
export function formatDate(date: Date, lang?: string | null): string {
  const locale = lang === 'en-US' || lang === 'es-ES' ? lang : 'pt-BR';
  const parts = new Intl.DateTimeFormat(locale, {
    day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hour12: locale === 'en-US', timeZone: 'America/Recife',
  }).formatToParts(date);
  const get = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  const time = `${get('hour')}:${get('minute')}${get('dayPeriod') ? ` ${get('dayPeriod')}` : ''}`;
  if (locale === 'en-US') return `${get('month')} ${get('day')}, ${get('year')}, at ${time}`;
  return `${get('day')} de ${get('month')} de ${get('year')}, ${locale === 'es-ES' ? 'a las' : 'às'} ${time}`;
}

const OPTION_EMOJI: Record<UserinfoView, EmojiName> = {
  profile: 'info', avatar: 'wave', banner: 'star', guildTag: 'shield', colors: 'heart',
  roles: 'crown', level: 'trophy', oldNames: 'clock', oldAvatars: 'clock',
  oldBanners: 'clock', lastMessages: 'info', lastCall: 'wave', servers: 'gear',
  viewHistory: 'check',
};

export function loadingContainer(name: string, lang?: string | null): ContainerBuilder {
  return new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `${emoji('loading')} ${t(lang, 'userinfo.loading', { name: escapeMarkdown(name) })}`));
}

export function errorContainer(lang?: string | null): ContainerBuilder {
  return new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
    t(lang, 'userinfo.error')));
}

export type UserinfoView = 'profile' | 'avatar' | 'banner' | 'guildTag' | 'colors' | 'roles' | 'level'
  | 'oldNames' | 'oldAvatars' | 'oldBanners' | 'lastMessages' | 'lastCall' | 'servers' | 'viewHistory';

export interface UserinfoData {
  user: User;
  member?: GuildMember | null;
  xp?: { xp: number; level: number } | null;
  lang?: string | null;
  requesterId?: string;
  requesterName?: string;
  guildId?: string | null;
  views?: number;
  view?: UserinfoView;
  history?: ProfileHistory | null;
  servers?: string[];
  /** Dá boost em algum servidor onde a Kurova está (não só o atual). */
  boosting?: boolean;
  now?: Date;
}

const VIEWS: UserinfoView[] = ['profile', 'avatar', 'banner', 'guildTag', 'colors', 'roles', 'level',
  'oldNames', 'oldAvatars', 'oldBanners', 'lastMessages', 'lastCall', 'servers', 'viewHistory'];

export function userinfoContainer(data: UserinfoData): ContainerBuilder {
  const { user, member, xp, lang } = data;
  const view: UserinfoView = VIEWS.includes(data.view as UserinfoView) ? data.view! : 'profile';
  const name = escapeMarkdown(member?.displayName || user.displayName || user.username);
  const rawName = member?.displayName || user.displayName || user.username;
  const now = data.now ?? new Date();

  const avatarUrl = member?.displayAvatarURL({ size: 256 }) || user.displayAvatarURL({ size: 256 });
  const container = new ContainerBuilder();

  if (view === 'profile') {
    const badges = badgeNames(user, member, data.boosting);
    const tag = user.discriminator && user.discriminator !== '0'
      ? `${user.username}#${user.discriminator}` : user.username;
    const dates = [
      `${emoji('daily')} **${t(lang, 'userinfo.created')}**\n${formatDate(user.createdAt, lang)} (**${relativeAge(user.createdAt, lang, now)}**)`,
    ];
    if (member?.joinedAt) {
      dates.push(`${emoji('ticket')} **${t(lang, 'userinfo.joined')}**\n${formatDate(member.joinedAt, lang)} (**${relativeAge(member.joinedAt, lang, now)}**)`);
    }
    // Avisos pequenos no topo, como na referência (honestos: sem dado privado).
    container
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `-# ${emoji('warning')} ${t(lang, 'userinfo.notice1')}\n` +
        `-# ${emoji('info')} ${t(lang, 'userinfo.notice2')}`))
      .addSeparatorComponents(new SeparatorBuilder());
    // Campos estilo referência: Tag e ID em caixas de código grandes,
    // Insígnias à direita com só as imagens embaixo do rótulo.
    const badgeImages = badges.length
      ? badges.map(badgeDisplay).join(' ')
      : `-# ${t(lang, 'userinfo.noBadges')}`;
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `**${name}**${user.bot ? ' `APP`' : ''}\n@ **${t(lang, 'userinfo.mention')}:** <@${user.id}>`),
        new TextDisplayBuilder().setContent(
          `${emoji('wave')} **${t(lang, 'userinfo.tag')}**　　　　　${emoji('check')} **${t(lang, 'userinfo.id')}**　　　　　　　**${t(lang, 'userinfo.badges')}**\n` +
          `\`  ${escapeMarkdown(tag)}  \`　\`  ${user.id}  \`　　${badgeImages}`),
        new TextDisplayBuilder().setContent(dates.join('\n')),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)));
  } else if (view === 'avatar') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const animated = !!(member?.avatar?.startsWith('a_') || user.avatar?.startsWith('a_'));
    const url = member
      ? member.displayAvatarURL({ size: 4096, extension: animated ? 'gif' : 'png' })
      : user.displayAvatarURL({ size: 4096, extension: animated ? 'gif' : 'png' });
    container
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(url)))
      .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setLabel(t(lang, 'banner.open')).setStyle(ButtonStyle.Link).setURL(url)));
  } else if (view === 'banner') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const animated = !!user.banner?.startsWith('a_');
    const url = user.bannerURL({ size: 4096, extension: animated ? 'gif' : 'png' });
    if (!url) {
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(t(lang, 'banner.none')));
    } else {
      container
        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
          new MediaGalleryItemBuilder().setURL(url)))
        .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setLabel(t(lang, 'banner.open')).setStyle(ButtonStyle.Link).setURL(url)));
    }
  } else if (view === 'guildTag') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const tag = user.primaryGuild?.identityEnabled ? user.primaryGuild.tag : null;
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      tag ? `**${t(lang, 'userinfo.opt.guildTag')}:** \`${escapeMarkdown(tag)}\``
        : t(lang, 'userinfo.guildTag.none')));
  } else if (view === 'colors') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const hex = user.hexAccentColor;
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      hex ? `**${t(lang, 'userinfo.colors.accent')}** \`${hex}\`` : t(lang, 'userinfo.colors.none')));
  } else if (view === 'roles') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const roles = member
      ? [...member.roles.cache.values()].filter((r) => r.id !== member.guild.id)
          .sort((a, b) => b.position - a.position).map((r) => escapeMarkdown(r.name))
      : [];
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `**${t(lang, 'userinfo.roles')}:** ${roles.length ? roles.join(' · ') : t(lang, 'userinfo.noRoles')}`));
  } else if (view === 'level') {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      xp ? `**${t(lang, 'userinfo.level')}:** ${xp.level} · **${t(lang, 'userinfo.xp')}:** ${xp.xp}`
        : t(lang, 'userinfo.level.none')));
  } else {
    container.addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`**${name}**`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)))
      .addSeparatorComponents(new SeparatorBuilder());
    const history = data.history;
    const empty = () => container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(t(lang, 'userinfo.history.empty')));
    if (view === 'oldNames') {
      const current = new Set([user.username, user.displayName, member?.displayName].filter(Boolean));
      const names = [...new Map((history?.entries ?? [])
        .filter((e) => ['username', 'displayName', 'guildDisplayName'].includes(e.kind) && !current.has(e.value))
        .map((e) => [e.value, e])).values()];
      if (!names.length) empty();
      else container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
        names.map((e) => `**${escapeMarkdown(e.value)}** — ${t(lang, 'userinfo.history.since')} ${ts(e.detectedAt, 'D')}`).join('\n')));
    } else if (view === 'oldAvatars' || view === 'oldBanners') {
      const kind = view === 'oldAvatars' ? 'avatar' : 'banner';
      const currentHash = kind === 'avatar' ? user.avatar : user.banner;
      const hashes = [...new Set((history?.entries ?? [])
        .filter((e) => e.kind === kind && e.value !== currentHash).map((e) => e.value))].slice(-10);
      if (!hashes.length) empty();
      else container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
        hashes.map((h) => new MediaGalleryItemBuilder().setURL(
          `https://cdn.discordapp.com/${kind}s/${user.id}/${h}.${h.startsWith('a_') ? 'gif' : 'png'}?size=512`))));
    } else if (view === 'lastMessages' || view === 'lastCall') {
      const rows = (history?.activity ?? [])
        .map((a) => view === 'lastMessages'
          ? { at: a.lastMessageAt, channel: a.lastMessageChannel, guild: a.guildName }
          : { at: a.lastVoiceAt, channel: a.lastVoiceChannel, guild: a.guildName })
        .filter((r) => r.at).sort((a, b) => b.at!.getTime() - a.at!.getTime());
      if (!rows.length) empty();
      else container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
        rows.map((r) => t(lang, 'userinfo.lastMessages.line', {
          when: ts(r.at, 'F'), channel: escapeMarkdown(r.channel || '?'),
          guild: escapeMarkdown(r.guild || '?'),
        })).join('\n')));
    } else if (view === 'servers') {
      const servers = data.servers ?? [];
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
        servers.length ? servers.map((n) => `**${escapeMarkdown(n)}**`).join('\n')
          : t(lang, 'userinfo.servers.none')));
    } else if (view === 'viewHistory') {
      const log = history?.viewLog ?? [];
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
        log.length
          ? log.map((v) => `**${escapeMarkdown(v.viewerName || v.viewerId)}** — ${ts(v.viewedAt, 'F')}`).join('\n')
          : t(lang, 'userinfo.viewHistory.none')));
    }
  }

  const requesterName = escapeMarkdown(data.requesterName || rawName);
  container
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `-# ${emoji('info')} ${t(lang, 'userinfo.executedBy', { name: requesterName, views: data.views ?? 0 })} • ${t(lang, 'userinfo.today')} ${ts(now, 't')}`))
    .addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`userinfo:${data.requesterId ?? user.id}:${user.id}:${data.guildId ?? ''}`)
        .setPlaceholder(t(lang, 'userinfo.more'))
        .addOptions(VIEWS.map((v) => new StringSelectMenuOptionBuilder()
          .setLabel(t(lang, `userinfo.opt.${v}` as LocaleKey))
          .setDescription(t(lang, `userinfo.opt.${v}.desc` as LocaleKey, { name: rawName }).slice(0, 100))
          .setValue(v)
          .setEmoji({ id: EMOJIS[OPTION_EMOJI[v]].id, name: EMOJIS[OPTION_EMOJI[v]].name })
          .setDefault(view !== 'profile' && v === view)))));
  return container;
}

export async function buildUserinfoData(
  client: KurovaClient, targetId: string, requesterId: string, requesterName: string,
  guildId: string | null, view: UserinfoView = 'profile', countView = false,
): Promise<UserinfoData> {
  const cfg = guildId ? await getGuildConfig(guildId).catch(() => null) : null;
  const user = await client.users.fetch(targetId, { force: true });
  const guild = guildId ? client.guilds.cache.get(guildId) : undefined;
  const member = guild ? await guild.members.fetch(targetId).catch(() => null) : null;
  const xp = guildId ? await getUserXp(guildId, targetId).catch(() => null) : null;
  await snapshotProfile(user, member).catch(() => undefined);
  const views = countView
    ? await recordProfileView(targetId, requesterId, requesterName, guildId).catch(() => 0)
    : await getProfileViews(targetId).catch(() => 0);
  const history = await getProfileHistory(targetId).catch(() => null);
  // Boost pode estar em outro servidor da Kurova, não no atual: confere todos.
  const { boosting, servers } = await checkBoostAcrossGuilds(client, targetId)
    .catch(() => ({ boosting: !!member?.premiumSince, servers: [] as string[] }));
  return {
    user, member, xp, lang: cfg?.language, requesterId, requesterName, guildId, views, view,
    history, servers, boosting,
  };
}

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId).catch(() => null) : null;
  const lang = cfg?.language;
  const argId = ctx.args?.[0]?.replace(/[<@!>]/g, '');
  const targetId = ctx.targetUser?.id
    || (argId && /^\d{17,20}$/.test(argId) ? argId : ctx.userId);
  const knownName = ctx.targetUser?.displayName || ctx.targetUser?.username || targetId;
  // Carregamento primeiro, sem espera artificial: edita a mesma mensagem
  // assim que os dados chegam (slash: editReply; prefixo: edit).
  const handle = await ctx.reply({ components: [loadingContainer(knownName, lang)], ephemeral: false });
  try {
    const requester = await client.users.fetch(ctx.userId).catch(() => null);
    const data = await buildUserinfoData(client, targetId, ctx.userId,
      requester?.displayName || requester?.username || ctx.userId, ctx.guildId, 'profile', true);
    const payload = { components: [userinfoContainer(data)], ephemeral: false };
    if (handle?.edit) await handle.edit(payload); else await ctx.reply(payload);
  } catch {
    const payload = { components: [errorContainer(lang)], ephemeral: false };
    if (handle?.edit) await handle.edit(payload).catch(() => undefined);
    else await ctx.reply(payload).catch(() => undefined);
  }
}

const userinfo: Command = {
  data: new SlashCommandBuilder().setName('userinfo')
    .setDescription(t('pt-BR', 'slash.userinfo.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.userinfo.description'))
    .addUserOption((o) => o.setName('membro')
      .setDescription(t('pt-BR', 'slash.userinfo.member'))
      .setDescriptionLocalizations(descriptionLocalizations('slash.userinfo.member'))
      .setRequired(false)),
  run,
  execute: async (interaction, client) => {
    await run({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      targetUser: interaction.options.getUser('membro') ?? interaction.user,
      reply: async ({ components }) => {
        await interaction.reply({
          components: components as never,
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });
        return { edit: async ({ components: next }) => {
          await interaction.editReply({
            components: next as never,
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
          });
        } };
      },
    }, client);
  },
};
export default userinfo;
