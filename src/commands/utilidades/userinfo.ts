import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, Routes,
  SlashCommandBuilder, StringSelectMenuBuilder, StringSelectMenuOptionBuilder, UserSelectMenuBuilder,
  type GuildMember, type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig, getProfileHistory, getProfileViews, getUserXp, recordProfileView, snapshotProfile, type ProfileHistory } from '../../database/index.js';
import { descriptionLocalizations, t, type LocaleKey } from '../../locales/index.js';
import { emoji, EMOJIS, type EmojiName } from '../../config/emojis.js';
import { addMonths, BOOST_TIERS, currentTierIndex, evolutionImage, NITRO_TIERS, type Tier } from '../../services/evolution.js';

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

export interface BoostCheck { boosting: boolean; servers: string[]; premiumSince: Date | null }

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
  const dates = members.map(({ member }) => member?.premiumSince).filter(Boolean) as Date[];
  return {
    boosting: dates.length > 0,
    servers: members.filter(({ member }) => member).map(({ guild }) => guild.name),
    premiumSince: dates.length ? new Date(Math.min(...dates.map((d) => d.getTime()))) : null,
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

// /userinfo em embed (autorizado pelo Vitor), visual estilo referência:
// barra preta (identidade da Kurova), author com avatar, campos inline e
// menu "Mais informações.". Preto em TODAS as views, inclusive cores do
// perfil (o HEX vai só no texto).
export const EMBED_COLOR = 0x000000;

export type UserinfoView = 'profile' | 'avatar' | 'banner' | 'boostEvolution' | 'nitroEvolution' | 'guildTag' | 'colors'
  | 'oldNames' | 'oldAvatars' | 'oldBanners' | 'lastMessages' | 'lastCall'
  | 'servers' | 'viewHistory';

/** Só estas opções no menu, nesta ordem. */
export const MENU_VIEWS: Exclude<UserinfoView, 'profile'>[] = [
  'avatar', 'banner', 'boostEvolution', 'nitroEvolution', 'guildTag', 'colors',
  'oldNames', 'oldAvatars', 'oldBanners',
  'lastMessages', 'lastCall', 'servers', 'viewHistory',
];

const OPTION_EMOJI: Record<Exclude<UserinfoView, 'profile'>, EmojiName> = {
  avatar: 'ui_person', banner: 'ui_image', boostEvolution: 'badgebooster',
  nitroEvolution: 'badgenitro', guildTag: 'sword', colors: 'ui_brush', oldNames: 'ui_list',
  oldAvatars: 'ui_person', oldBanners: 'ui_image', lastMessages: 'ui_chat',
  lastCall: 'ui_speaker', servers: 'ui_list', viewHistory: 'ui_eye',
};

export interface GuildTagInfo { tag: string; guildId: string | null; badge?: string | null }

/**
 * Tag de servidor a partir do payload CRU da API (GET /users/:id).
 * O discord.js pode descartar/normalizar o campo e o payload às vezes vem
 * só no legado `clan`, ou com `identity_enabled: false` mesmo exibindo a
 * tag no perfil. Se há tag, mostra — sem exigir identity_enabled.
 * Aceita também o formato já parseado do discord.js (primaryGuild).
 */
export function parseGuildTag(raw: unknown): GuildTagInfo | null {
  if (!raw || typeof raw !== 'object') return null;
  const u = raw as Record<string, any>;
  const pg = u.primary_guild ?? u.clan ?? u.primaryGuild ?? null;
  if (!pg || typeof pg !== 'object') return null;
  const tag = typeof pg.tag === 'string' ? pg.tag.trim() : '';
  if (!tag) return null;
  const guildId = pg.identity_guild_id ?? pg.identityGuildId ?? null;
  return { tag, guildId: guildId ? String(guildId) : null, badge: pg.badge ?? null };
}

export interface TagGuildInfo {
  id: string; name: string; iconUrl?: string | null;
  memberCount?: number | null; boostCount?: number | null;
  boostTier?: number | null; description?: string | null;
}

export interface UserinfoData {
  user: User;
  member?: GuildMember | null;
  xp?: { xp: number; level: number } | null;
  lang?: string | null;
  requesterId?: string;
  requesterName?: string;
  requesterAvatarUrl?: string;
  guildId?: string | null;
  views?: number;
  view?: UserinfoView;
  history?: ProfileHistory | null;
  servers?: string[];
  boosting?: boolean;
  boostSince?: Date | null;
  nitroSince?: Date | null;
  evolutionPng?: Buffer | null;
  guildTag?: GuildTagInfo | null;
  tagGuild?: TagGuildInfo | null;
  now?: Date;
}

export interface UserinfoPayload {
  content: string;
  embeds: EmbedBuilder[];
  components: ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder | UserSelectMenuBuilder>[];
  files: AttachmentBuilder[];
}

export function loadingEmbed(name: string, lang?: string | null): EmbedBuilder {
  return new EmbedBuilder().setColor(EMBED_COLOR).setDescription(
    `${emoji('loading')} ${t(lang, 'userinfo.loading', { name: escapeMarkdown(name) })}`);
}

export function errorEmbed(lang?: string | null): EmbedBuilder {
  return new EmbedBuilder().setColor(EMBED_COLOR)
    .setDescription(t(lang, 'userinfo.error'));
}

function menuRow(data: UserinfoData, rawName: string, view: UserinfoView) {
  return new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`userinfo:${data.requesterId ?? data.user.id}:${data.user.id}:${data.guildId ?? ''}`)
      .setPlaceholder(t(data.lang, 'userinfo.more'))
      .addOptions(MENU_VIEWS.map((v) => new StringSelectMenuOptionBuilder()
        .setLabel(t(data.lang, `userinfo.opt.${v}` as LocaleKey))
        .setDescription(t(data.lang, `userinfo.opt.${v}.desc` as LocaleKey, { name: rawName }).slice(0, 100))
        .setValue(v)
        .setEmoji({ id: EMOJIS[OPTION_EMOJI[v]].id, name: EMOJIS[OPTION_EMOJI[v]].name })
        .setDefault(v === view))));
}

function userSelectRow(data: UserinfoData) {
  return new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId(`userinfo-user:${data.requesterId ?? data.user.id}:${data.guildId ?? ''}`)
      .setPlaceholder(t(data.lang, 'userinfo.otherMembers'))
      .setMinValues(1).setMaxValues(1));
}

function linkRow(label: string, url: string) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url));
}


function tierFields(embed: EmbedBuilder, tiers: Tier[], since: Date, lang: string | null | undefined,
  now: Date, currentKey: string, nextKey: string) {
  const idx = currentTierIndex(tiers, since, now);
  const cur = tiers[idx];
  embed.addFields({ name: `${emoji(cur.emoji)} ${t(lang, currentKey as LocaleKey)}`,
    value: `${emoji(cur.emoji)} | ${relativeAge(since, lang, now)}`, inline: true });
  const next = tiers[idx + 1];
  embed.addFields({ name: `${emoji(next?.emoji ?? cur.emoji)} ${t(lang, nextKey as LocaleKey)}`,
    value: next ? `${emoji(next.emoji)} | ${t(lang, 'userinfo.badgeIn', { time: relativeAge(now, lang, addMonths(since, next.months)) })}`
      : t(lang, 'userinfo.badgeMax'), inline: true });
}

export function userinfoPayload(data: UserinfoData): UserinfoPayload {
  const { user, member, lang } = data;
  const view: UserinfoView = MENU_VIEWS.includes(data.view as never) ? data.view! : 'profile';
  const rawName = member?.displayName || user.displayName || user.username;
  const name = escapeMarkdown(rawName);
  const now = data.now ?? new Date();
  const avatarUrl = member?.displayAvatarURL({ size: 256 }) || user.displayAvatarURL({ size: 256 });
  const requesterName = data.requesterName || rawName;
  const components: UserinfoPayload['components'] = [];
  let content = '';

  const embed = new EmbedBuilder().setColor(EMBED_COLOR)
    .setAuthor({ name: rawName, iconURL: avatarUrl })
    .setTimestamp(now);

  if (view === 'profile') {
    // Avisos pequenos acima do embed, como na referência (honestos).
    content = `-# ${emoji('warning')} ${t(lang, 'userinfo.notice1')}\n` +
      `-# ${emoji('info')} ${t(lang, 'userinfo.notice2')}`;
    const badges = badgeNames(user, member, data.boosting);
    const tag = user.discriminator && user.discriminator !== '0'
      ? `${user.username}#${user.discriminator}` : user.username;
    embed
      .setDescription(`@ **${t(lang, 'userinfo.mention')}:** <@${user.id}>`)
      .setThumbnail(avatarUrl)
      .addFields(
        { name: `${emoji('ui_person')} ${t(lang, 'userinfo.tag')}`, value: '```' + escapeMarkdown(tag) + '```', inline: true },
        { name: `${emoji('ui_id')} ${t(lang, 'userinfo.id')}`, value: '```' + user.id + '```', inline: true },
        { name: `${emoji('ui_sparkle')} ${t(lang, 'userinfo.badges')}`, value: badges.length ? badges.map(badgeDisplay).join(' ') : t(lang, 'userinfo.noBadges'), inline: true },
        { name: `${emoji('ui_calendar')} ${t(lang, 'userinfo.created')}`,
          value: `${formatDate(user.createdAt, lang)} (**${relativeAge(user.createdAt, lang, now)}**)` },
      );
    if (member?.joinedAt) {
      embed.addFields({ name: `${emoji('ui_door')} ${t(lang, 'userinfo.joined')}`,
        value: `${formatDate(member.joinedAt, lang)} (**${relativeAge(member.joinedAt, lang, now)}**)` });
    }
    if (data.nitroSince) {
      embed.addFields({ name: `${emoji('badgenitro')} ${t(lang, 'userinfo.nitroSince')}`,
        value: `${formatDate(data.nitroSince, lang)} (**${relativeAge(data.nitroSince, lang, now)}**)` });
      tierFields(embed, NITRO_TIERS, data.nitroSince, lang, now,
        'userinfo.nitroBadgeCurrent', 'userinfo.nitroBadgeNext');
    }
    if (data.boostSince) {
      embed.addFields({ name: `${emoji('badgebooster')} ${t(lang, 'userinfo.boostingSince')}`,
        value: `${formatDate(data.boostSince, lang)} (**${relativeAge(data.boostSince, lang, now)}**)` });
      tierFields(embed, BOOST_TIERS, data.boostSince, lang, now,
        'userinfo.boostBadgeCurrent', 'userinfo.boostBadgeNext');
    }
    embed.setFooter({ text: t(lang, 'userinfo.executedBy', { name: requesterName, views: data.views ?? 0 }), iconURL: data.requesterAvatarUrl || avatarUrl });
  } else {
    embed.setTitle(`${emoji(OPTION_EMOJI[view])} ${t(lang, `userinfo.opt.${view}` as LocaleKey)}`)
      .setFooter({ text: t(lang, 'userinfo.interactionBy', { name: requesterName }), iconURL: data.requesterAvatarUrl || avatarUrl });
    const history = data.history;
    const empty = () => embed.setDescription(t(lang, 'userinfo.history.empty'));

    if (view === 'avatar') {
      const animated = !!(member?.avatar?.startsWith('a_') || user.avatar?.startsWith('a_'));
      const url = member
        ? member.displayAvatarURL({ size: 4096, extension: animated ? 'gif' : 'png' })
        : user.displayAvatarURL({ size: 4096, extension: animated ? 'gif' : 'png' });
      embed.setImage(url);
      components.push(linkRow(t(lang, 'userinfo.openBrowser'), url));
    } else if (view === 'banner') {
      const url = user.bannerURL({ size: 4096 });
      if (!url) embed.setDescription(t(lang, 'userinfo.banner.none'));
      else { embed.setImage(url); components.push(linkRow(t(lang, 'userinfo.openBrowser'), url)); }
    } else if (view === 'boostEvolution' || view === 'nitroEvolution') {
      const since = view === 'boostEvolution' ? data.boostSince : data.nitroSince;
      if (!since) {
        embed.setDescription(t(lang, view === 'boostEvolution'
          ? 'userinfo.boostEvolution.none' : 'userinfo.nitroEvolution.none'));
      } else if (data.evolutionPng) {
        embed.setImage('attachment://evolucao.png');
      } else {
        // Sem imagem gerada: lista textual das datas (fallback honesto).
        const tiers = view === 'boostEvolution' ? BOOST_TIERS : NITRO_TIERS;
        embed.setDescription(tiers.map((tier, i) =>
          `${emoji(tier.emoji)} **${t(lang, 'userinfo.evolution.level')} ${i + 1}** — ${formatDate(addMonths(since, tier.months), lang)}`).join('\n'));
      }
    } else if (view === 'guildTag') {
      const info = data.guildTag ?? parseGuildTag(user);
      const tag = info?.tag ?? null;
      if (!tag) {
        embed.setDescription(t(lang, 'userinfo.guildTag.none'));
      } else {
        const g = data.tagGuild;
        const badgeUrl = info?.guildId && info.badge
          ? `https://cdn.discordapp.com/clan-badges/${info.guildId}/${info.badge}.png?size=256` : null;
        embed.setTitle(`${emoji('sword')} ${escapeMarkdown(tag)}`);
        if (g?.iconUrl) embed.setThumbnail(g.iconUrl);
        else if (badgeUrl) embed.setThumbnail(badgeUrl);
        const lines = [`@ **${t(lang, 'userinfo.username')}:** \`${escapeMarkdown(user.username)}\``];
        if (g) lines.push(`${emoji('ui_id')} **${t(lang, 'userinfo.guildTag.server')}:** \`${escapeMarkdown(g.name)} (${g.id})\``);
        embed.setDescription(lines.join('\n'));
        if (g) {
          embed.addFields(
            { name: `${emoji('ui_person')} ${t(lang, 'userinfo.guildTag.members')}`,
              value: '```' + (g.memberCount != null ? g.memberCount.toLocaleString(lang === 'en-US' ? 'en-US' : 'pt-BR') : '—') + '```', inline: true },
            { name: `${emoji('ui_id')} ${t(lang, 'userinfo.guildTag.serverId')}`, value: '```' + g.id + '```', inline: true },
            { name: `${emoji('badgebooster')} ${t(lang, 'userinfo.guildTag.boosts')}`,
              value: '```' + t(lang, 'userinfo.guildTag.boostValue', { count: g.boostCount ?? 0, tier: g.boostTier ?? 0 }) + '```', inline: true },
          );
          if (g.description) {
            embed.addFields({ name: `${emoji('info')} ${t(lang, 'userinfo.guildTag.description')}`,
              value: '```' + g.description.slice(0, 900) + '```' });
          }
        } else if (info?.guildId) {
          embed.addFields({ name: `${emoji('ui_id')} ${t(lang, 'userinfo.guildTag.serverId')}`,
            value: '```' + info.guildId + '```', inline: true });
        }
        if (badgeUrl) components.push(linkRow(t(lang, 'userinfo.openBadge'), badgeUrl));
      }
    } else if (view === 'colors') {
      const hex = user.hexAccentColor;
      // Barra continua preta (Kurova); a cor do perfil vai só no texto.
      if (hex) {
        embed.setDescription(`${t(lang, 'userinfo.colors.hex')}\n\`${hex.toUpperCase()}\``);
      } else embed.setDescription(t(lang, 'userinfo.colors.none'));
    } else if (view === 'oldNames') {
      const current = new Set([user.username, user.displayName, member?.displayName].filter(Boolean));
      const names = [...new Map((history?.entries ?? [])
        .filter((e) => ['username', 'displayName', 'guildDisplayName'].includes(e.kind) && !current.has(e.value))
        .map((e) => [e.value, e])).values()];
      if (!names.length) empty();
      else embed.setDescription(names.map((e) =>
        `**${escapeMarkdown(e.value)}** — ${t(lang, 'userinfo.history.since')} ${ts(e.detectedAt, 'D')}`).join('\n'));
    } else if (view === 'oldAvatars' || view === 'oldBanners') {
      const kind = view === 'oldAvatars' ? 'avatar' : 'banner';
      const currentHash = kind === 'avatar' ? user.avatar : user.banner;
      const hashes = [...new Set((history?.entries ?? [])
        .filter((e) => e.kind === kind && e.value !== currentHash).map((e) => e.value))].slice(-10);
      if (!hashes.length) empty();
      else {
        const urls = hashes.map((h) =>
          `https://cdn.discordapp.com/${kind}s/${user.id}/${h}.${h.startsWith('a_') ? 'gif' : 'png'}?size=512`);
        embed.setImage(urls[urls.length - 1])
          .setDescription(urls.map((u, i) => `[${i + 1}](${u})`).join(' · '));
        components.push(linkRow(t(lang, 'userinfo.openBrowser'), urls[urls.length - 1]));
      }
    } else if (view === 'lastMessages' || view === 'lastCall') {
      const rows = (history?.activity ?? [])
        .map((a) => view === 'lastMessages'
          ? { at: a.lastMessageAt, channel: a.lastMessageChannel, guild: a.guildName }
          : { at: a.lastVoiceAt, channel: a.lastVoiceChannel, guild: a.guildName })
        .filter((r) => r.at).sort((a, b) => b.at!.getTime() - a.at!.getTime());
      if (!rows.length) empty();
      else embed.setDescription(rows.map((r) => t(lang, 'userinfo.lastMessages.line', {
        when: ts(r.at, 'F'), channel: escapeMarkdown(r.channel || '?'),
        guild: escapeMarkdown(r.guild || '?'),
      })).join('\n'));
    } else if (view === 'servers') {
      const servers = data.servers ?? [];
      embed.setDescription(servers.length
        ? servers.map((n) => `**${escapeMarkdown(n)}**`).join('\n')
        : t(lang, 'userinfo.servers.none'));
    } else if (view === 'viewHistory') {
      const log = history?.viewLog ?? [];
      embed.setDescription(log.length
        ? log.map((v) => `**${escapeMarkdown(v.viewerName || v.viewerId)}** — ${ts(v.viewedAt, 'F')}`).join('\n')
        : t(lang, 'userinfo.viewHistory.none'));
    }
    void name;
  }

  if (view === 'profile') components.push(menuRow(data, rawName, view), userSelectRow(data));
  const files = data.evolutionPng && (view === 'boostEvolution' || view === 'nitroEvolution')
    ? [new AttachmentBuilder(data.evolutionPng, { name: 'evolucao.png' })] : [];
  return { content, embeds: [embed], components, files };
}

export async function buildUserinfoData(
  client: KurovaClient, targetId: string, requesterId: string, requesterName: string,
  guildId: string | null, view: UserinfoView = 'profile', countView = false,
): Promise<UserinfoData> {
  const cfg = guildId ? await getGuildConfig(guildId).catch(() => null) : null;
  const user = await client.users.fetch(targetId, { force: true });
  const requester = requesterId === targetId ? user : await client.users.fetch(requesterId).catch(() => null);
  const guild = guildId ? client.guilds.cache.get(guildId) : undefined;
  const member = guild ? await guild.members.fetch(targetId).catch(() => null) : null;
  const xp = guildId ? await getUserXp(guildId, targetId).catch(() => null) : null;
  await snapshotProfile(user, member).catch(() => undefined);
  const views = countView
    ? await recordProfileView(targetId, requesterId, requesterName, guildId).catch(() => 0)
    : await getProfileViews(targetId).catch(() => 0);
  const history = await getProfileHistory(targetId).catch(() => null);
  const { boosting, servers, premiumSince } = await checkBoostAcrossGuilds(client, targetId)
    .catch(() => ({ boosting: !!member?.premiumSince, servers: [] as string[],
      premiumSince: member?.premiumSince ?? null }));
  const boostSince = premiumSince ?? member?.premiumSince ?? null;
  // Tag de servidor: payload CRU via REST (primary_guild/clan), sem exigir
  // identity_enabled — o objeto parseado do discord.js pode vir sem a tag.
  const rawUser = await client.rest?.get(Routes.user(targetId)).catch(() => null);
  const guildTag = parseGuildTag(rawUser) ?? parseGuildTag(user);
  // Nitro: a API de bot NÃO entrega premium_since/premium_type (conferido no
  // payload cru). Só usa se um dia vier — nunca inventa data.
  const rawPremium = (rawUser as Record<string, any> | null)?.premium_since;
  const nitroSince = rawPremium ? new Date(rawPremium) : null;
  let evolutionPng: Buffer | null = null;
  const evoSince = view === 'boostEvolution' ? boostSince : view === 'nitroEvolution' ? nitroSince : null;
  if (evoSince && (view === 'boostEvolution' || view === 'nitroEvolution')) {
    evolutionPng = await evolutionImage({
      kind: view === 'boostEvolution' ? 'boost' : 'nitro',
      name: member?.displayName || user.displayName || user.username,
      avatarUrl: (member?.displayAvatarURL({ size: 256 }) || user.displayAvatarURL({ size: 256 })),
      since: evoSince, lang: cfg?.language,
    }).catch(() => null);
  }
  let tagGuild: TagGuildInfo | null = null;
  const tagGuildId = guildTag?.guildId ?? null;
  const tg = tagGuildId ? client.guilds.cache.get(tagGuildId) : undefined;
  if (tg) {
    tagGuild = {
      id: tg.id, name: tg.name, iconUrl: tg.iconURL({ size: 256 }),
      memberCount: tg.memberCount, boostCount: tg.premiumSubscriptionCount,
      boostTier: tg.premiumTier, description: tg.description,
    };
  } else if (tagGuildId) {
    // Kurova fora daquele servidor: tenta detalhes via REST de guild
    // (a API de bot pode recusar — aí fica só tag + ID do servidor).
    const rawGuild = (await client.rest?.get(Routes.guild(tagGuildId), {
      query: new URLSearchParams({ with_counts: 'true' }),
    }).catch(() => null) ?? await client.rest?.get(`/guilds/${tagGuildId}/preview`)
      .catch(() => null)) as Record<string, any> | null;
    if (rawGuild?.id) {
      tagGuild = {
        id: String(rawGuild.id), name: String(rawGuild.name ?? tagGuildId),
        iconUrl: rawGuild.icon
          ? `https://cdn.discordapp.com/icons/${rawGuild.id}/${rawGuild.icon}.png?size=256` : null,
        memberCount: rawGuild.approximate_member_count ?? rawGuild.member_count ?? null,
        boostCount: rawGuild.premium_subscription_count ?? null,
        boostTier: rawGuild.premium_tier ?? null,
        description: rawGuild.description ?? null,
      };
    }
  }
  return {
    user, member, xp, lang: cfg?.language, requesterId, requesterName,
    requesterAvatarUrl: requester?.displayAvatarURL({ size: 64 }), guildId, views, view,
    history, servers, boosting, boostSince, nitroSince, evolutionPng, guildTag, tagGuild,
  };
}

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId).catch(() => null) : null;
  const lang = cfg?.language;
  const argId = ctx.args?.[0]?.replace(/[<@!>]/g, '');
  const targetId = ctx.targetUser?.id
    || (argId && /^\d{17,20}$/.test(argId) ? argId : ctx.userId);
  const knownName = ctx.targetUser?.displayName || ctx.targetUser?.username || targetId;
  // Carregamento em embed primeiro, edita a mesma mensagem com o resultado.
  const handle = await ctx.reply({ content: '', embeds: [loadingEmbed(knownName, lang)], components: [], ephemeral: false });
  try {
    const requester = await client.users.fetch(ctx.userId).catch(() => null);
    const data = await buildUserinfoData(client, targetId, ctx.userId,
      requester?.displayName || requester?.username || ctx.userId, ctx.guildId, 'profile', true);
    const payload = { ...userinfoPayload(data), ephemeral: false };
    if (handle?.edit) await handle.edit(payload); else await ctx.reply(payload);
  } catch {
    const payload = { content: '', embeds: [errorEmbed(lang)], components: [], ephemeral: false };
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
      reply: async (payload) => {
        await interaction.reply({
          content: payload.content || undefined,
          embeds: payload.embeds as never,
          components: payload.components as never,
          allowedMentions: { parse: [] },
        });
        return { edit: async (next) => {
          await interaction.editReply({
            content: next.content ?? '',
            embeds: next.embeds as never,
            components: next.components as never,
            allowedMentions: { parse: [] },
          });
        } };
      },
    }, client);
  },
};
export default userinfo;
