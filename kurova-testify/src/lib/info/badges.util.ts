import { type Client, type GuildMember, type User } from "discord.js";

/**
 * Discord badges, resolved in one place for `/userinfo` and the public badges API.
 *
 * The official bot API exposes a user's public flags by id, with no shared server needed. It does not
 * expose another user's Nitro start date or tenure tier, so the tier emoji follows the profile only
 * as far as honest data reaches: the tier the person declared for themselves in `/userinfo` (their
 * profile shows it, Discord just does not hand it to bots), else the tenure Kurova observed from the
 * first Nitro sign, else the generic purple swirl. All of it is labelled observed/declared, never
 * confirmed by Discord.
 * A boost badge needs a member, so it only appears for a server Kurova is in.
 */

export type BadgeSource = "public_flags" | "observed" | "guild_boost" | "declared";

export interface DiscordBadge {
	/** Stable machine id, e.g. `active_developer`, `nitro`, `server_booster_6m`. */
	id: string;
	/** Human name in Portuguese. */
	name: string;
	/** The same name in English, for API consumers outside pt-BR. */
	nameEn: string;
	/** Application-emoji markup, ready to paste into a Discord message. */
	emoji: string;
	emojiId: string;
	/** The badge picture on Discord's CDN, for websites and apps. */
	iconUrl: string;
	source: BadgeSource;
	/** The raw public flag behind it, when there is one. */
	flag?: string;
	/** Tenure in months for Nitro and booster tiers. */
	months?: number;
	/** True when Discord does not confirm it and Kurova only saw the signs. */
	observed?: boolean;
}

interface BadgeDef {
	id: string;
	name: string;
	nameEn: string;
	emojiName: string;
	emojiId: string;
	flag?: string;
	months?: number;
}

const def = (entry: BadgeDef): BadgeDef => entry;

const FLAG_BADGES: readonly BadgeDef[] = [
	def({
		id: "staff",
		name: "Equipe do Discord",
		nameEn: "Discord Staff",
		emojiName: "badge_staff",
		emojiId: "1587318630738034918",
		flag: "Staff",
	}),
	def({
		id: "partner",
		name: "Parceiro do Discord",
		nameEn: "Partnered Server Owner",
		emojiName: "badge_partner",
		emojiId: "1587318626912968734",
		flag: "Partner",
	}),
	def({
		id: "hypesquad",
		name: "HypeSquad",
		nameEn: "HypeSquad Events",
		emojiName: "badge_hypesquad",
		emojiId: "1587318597875793950",
		flag: "Hypesquad",
	}),
	def({
		id: "hypesquad_bravery",
		name: "HypeSquad Bravery",
		nameEn: "HypeSquad Bravery",
		emojiName: "badge_bravery",
		emojiId: "1587318593572573376",
		flag: "HypeSquadOnlineHouse1",
	}),
	def({
		id: "hypesquad_brilliance",
		name: "HypeSquad Brilliance",
		nameEn: "HypeSquad Brilliance",
		emojiName: "badge_brilliance",
		emojiId: "1587318597875793950",
		flag: "HypeSquadOnlineHouse2",
	}),
	def({
		id: "hypesquad_balance",
		name: "HypeSquad Balance",
		nameEn: "HypeSquad Balance",
		emojiName: "badge_balance",
		emojiId: "1587318585049612489",
		flag: "HypeSquadOnlineHouse3",
	}),
	def({
		id: "bug_hunter_1",
		name: "Caçador de bugs",
		nameEn: "Bug Hunter",
		emojiName: "badge_bughunter",
		emojiId: "1587318608235724922",
		flag: "BugHunterLevel1",
	}),
	def({
		id: "bug_hunter_2",
		name: "Caçador de bugs dourado",
		nameEn: "Gold Bug Hunter",
		emojiName: "badge_bughunter",
		emojiId: "1587318608235724922",
		flag: "BugHunterLevel2",
	}),
	def({
		id: "early_supporter",
		name: "Apoiador inicial",
		nameEn: "Early Supporter",
		emojiName: "badge_earlysupporter",
		emojiId: "1587318617320718346",
		flag: "PremiumEarlySupporter",
	}),
	def({
		id: "verified_bot",
		name: "Bot verificado",
		nameEn: "Verified Bot",
		emojiName: "badge_verifiedbot",
		emojiId: "1587318633607077919",
		flag: "VerifiedBot",
	}),
	def({
		id: "verified_developer",
		name: "Desenvolvedor verificado",
		nameEn: "Verified Bot Developer",
		emojiName: "badge_verifieddev",
		emojiId: "1587318633607077919",
		flag: "VerifiedDeveloper",
	}),
	def({
		id: "certified_moderator",
		name: "Moderador certificado",
		nameEn: "Certified Moderator",
		emojiName: "badge_certifiedmod",
		emojiId: "1587318613818220584",
		flag: "CertifiedModerator",
	}),
	def({
		id: "active_developer",
		name: "Desenvolvedor ativo",
		nameEn: "Active Developer",
		emojiName: "badge_activedev",
		emojiId: "1587318580658049166",
		flag: "ActiveDeveloper",
	}),
];

/**
 * Generic Nitro/boost, when the tenure tier is unknown: the purple swirl and pink gem Discord itself
 * shows on a profile, never a tier colour (gold would claim six months nobody confirmed).
 */
export const NITRO_BADGE = def({
	id: "nitro",
	name: "Nitro",
	nameEn: "Nitro",
	emojiName: "badge_nitro_diamante",
	emojiId: "1587320965858070559",
});
export const BOOSTER_BADGE = def({
	id: "server_booster",
	name: "Impulsionador de servidor",
	nameEn: "Server Booster",
	emojiName: "badge_booster_24meses",
	emojiId: "1587320920941531198",
});

/** Longest first, so the first tier a tenure reaches is the one shown. */
export const NITRO_TIERS: readonly BadgeDef[] = [
	def({
		id: "nitro_opal",
		name: "Nitro Opala",
		nameEn: "Opal Nitro",
		emojiName: "badge_nitro_opala",
		emojiId: "1587320981897216063",
		months: 72,
	}),
	def({
		id: "nitro_ruby",
		name: "Nitro Rubi",
		nameEn: "Ruby Nitro",
		emojiName: "badge_nitro_rubi",
		emojiId: "1587321004344999977",
		months: 60,
	}),
	def({
		id: "nitro_emerald",
		name: "Nitro Esmeralda",
		nameEn: "Emerald Nitro",
		emojiName: "badge_nitro_esmeralda",
		emojiId: "1587320971767840908",
		months: 36,
	}),
	def({
		id: "nitro_diamond",
		name: "Nitro Diamante",
		nameEn: "Diamond Nitro",
		emojiName: "badge_nitro_diamante",
		emojiId: "1587320965858070559",
		months: 24,
	}),
	def({
		id: "nitro_platinum",
		name: "Nitro Platina",
		nameEn: "Platinum Nitro",
		emojiName: "badge_nitro_platina",
		emojiId: "1587320993666568385",
		months: 12,
	}),
	def({
		id: "nitro_gold",
		name: "Nitro Ouro",
		nameEn: "Gold Nitro",
		emojiName: "badge_nitro_ouro",
		emojiId: "1587320988528418876",
		months: 6,
	}),
	def({
		id: "nitro_silver",
		name: "Nitro Prata",
		nameEn: "Silver Nitro",
		emojiName: "badge_nitro_prata",
		emojiId: "1587320998699466752",
		months: 3,
	}),
	def({
		id: "nitro_bronze",
		name: "Nitro Bronze",
		nameEn: "Bronze Nitro",
		emojiName: "badge_nitro_bronze",
		emojiId: "1587320959998754878",
		months: 1,
	}),
];

/** Shortest first: a booster's current tier is the last one reached, the next is the first one ahead. */
export const BOOST_TIERS: readonly BadgeDef[] = [
	def({
		id: "server_booster_1m",
		name: "Impulsionador há 1 mês",
		nameEn: "Server Booster (1 month)",
		emojiName: "badge_booster_1mes",
		emojiId: "1587320915492999298",
		months: 1,
	}),
	def({
		id: "server_booster_2m",
		name: "Impulsionador há 2 meses",
		nameEn: "Server Booster (2 months)",
		emojiName: "badge_booster_2meses",
		emojiId: "1587320926574477362",
		months: 2,
	}),
	def({
		id: "server_booster_3m",
		name: "Impulsionador há 3 meses",
		nameEn: "Server Booster (3 months)",
		emojiName: "badge_booster_3meses",
		emojiId: "1587320932350034052",
		months: 3,
	}),
	def({
		id: "server_booster_6m",
		name: "Impulsionador há 6 meses",
		nameEn: "Server Booster (6 months)",
		emojiName: "badge_booster_6meses",
		emojiId: "1587320937651376138",
		months: 6,
	}),
	def({
		id: "server_booster_9m",
		name: "Impulsionador há 9 meses",
		nameEn: "Server Booster (9 months)",
		emojiName: "badge_booster_9meses",
		emojiId: "1587320942944583741",
		months: 9,
	}),
	def({
		id: "server_booster_12m",
		name: "Impulsionador há 12 meses",
		nameEn: "Server Booster (12 months)",
		emojiName: "badge_booster_12meses",
		emojiId: "1587320897155629096",
		months: 12,
	}),
	def({
		id: "server_booster_15m",
		name: "Impulsionador há 15 meses",
		nameEn: "Server Booster (15 months)",
		emojiName: "badge_booster_15meses",
		emojiId: "1587320904525021214",
		months: 15,
	}),
	def({
		id: "server_booster_18m",
		name: "Impulsionador há 18 meses",
		nameEn: "Server Booster (18 months)",
		emojiName: "badge_booster_18meses",
		emojiId: "1587320910141194270",
		months: 18,
	}),
	def({
		id: "server_booster_24m",
		name: "Impulsionador há 24 meses",
		nameEn: "Server Booster (24 months)",
		emojiName: "badge_booster_24meses",
		emojiId: "1587320920941531198",
		months: 24,
	}),
];

function toBadge(entry: BadgeDef, source: BadgeSource, observed = false): DiscordBadge {
	return {
		id: entry.id,
		name: entry.name,
		nameEn: entry.nameEn,
		emoji: `<:${entry.emojiName}:${entry.emojiId}>`,
		emojiId: entry.emojiId,
		iconUrl: `https://cdn.discordapp.com/emojis/${entry.emojiId}.png?size=128`,
		source,
		...(entry.flag === undefined ? {} : { flag: entry.flag }),
		...(entry.months === undefined ? {} : { months: entry.months }),
		...(observed ? { observed: true } : {}),
	};
}

/** Every badge Kurova knows how to show, for the API catalogue and for picking one by id. */
export function badgeCatalogue(): DiscordBadge[] {
	return [
		...FLAG_BADGES.map((entry) => toBadge(entry, "public_flags")),
		toBadge(NITRO_BADGE, "observed", true),
		...NITRO_TIERS.map((entry) => toBadge(entry, "observed", true)),
		toBadge(BOOSTER_BADGE, "guild_boost"),
		...BOOST_TIERS.map((entry) => toBadge(entry, "guild_boost")),
	];
}

export function addMonths(at: Date, months: number): Date {
	const next = new Date(at);
	next.setMonth(next.getMonth() + months);
	return next;
}

/** The booster tier reached and the next one ahead, by the date the boost started in that server. */
export function boostTier(
	since: Date | null,
	now = new Date(),
): { current: DiscordBadge | null; next: DiscordBadge | null } {
	if (since === null) return { current: null, next: toBadge(BOOST_TIERS[0]!, "guild_boost") };
	const reached = BOOST_TIERS.filter((tier) => addMonths(since, tier.months ?? 0) <= now);
	const ahead = BOOST_TIERS.find((tier) => addMonths(since, tier.months ?? 0) > now);
	return {
		current: reached.length === 0 ? null : toBadge(reached.at(-1)!, "guild_boost"),
		next: ahead === undefined ? null : toBadge(ahead, "guild_boost"),
	};
}

/** The Nitro tier badge for a tenure start, or the generic swirl when no tier is reached yet. */
export function nitroTierBadge(since: Date | null, now = new Date()): DiscordBadge {
	const tier = since === null ? undefined : NITRO_TIERS.find((entry) => addMonths(since, entry.months ?? 0) <= now);
	return toBadge(tier ?? NITRO_BADGE, "observed", true);
}

/** A tier the person declared for themselves, by catalogue id; anything else is not a tier. */
export function declaredNitroBadge(tierId: string | null | undefined): DiscordBadge | null {
	const tier = NITRO_TIERS.find((entry) => entry.id === tierId);
	return tier === undefined ? null : toBadge(tier, "declared", true);
}

/** Signs of Nitro a bot can actually see; none of them is Discord confirming a subscription. */
export function nitroSigns(user: User): string[] {
	const signs: string[] = [];
	if (user.avatar?.startsWith("a_") === true) signs.push("animated_avatar");
	if (user.banner !== null && user.banner !== undefined) signs.push("banner");
	if (user.primaryGuild?.tag) signs.push("server_tag");
	return signs;
}

export interface BadgeInput {
	user: User;
	/** The member in the server being asked about, when there is one; only this gives a boost badge. */
	member?: GuildMember | null;
	/** When Kurova first saw Nitro signs on this person, from the profile tracker. */
	nitroSeenAt?: Date | null;
	/** Tier id the person declared for themselves, e.g. `nitro_gold`; wins over the observed tenure. */
	nitroTierId?: string | null;
	now?: Date;
}

/** All of a person's badges that the official API and Kurova's own observation can honestly support. */
export function resolveBadges({
	user,
	member = null,
	nitroSeenAt = null,
	nitroTierId = null,
	now = new Date(),
}: BadgeInput): DiscordBadge[] {
	const flags = new Set<string>(user.flags?.toArray() ?? []);
	const found = FLAG_BADGES.filter((entry) => entry.flag !== undefined && flags.has(entry.flag)).map((entry) =>
		toBadge(entry, "public_flags"),
	);

	const declared = declaredNitroBadge(nitroTierId);
	if (declared !== null) {
		found.push(declared);
	} else if (nitroSigns(user).length > 0 || nitroSeenAt !== null) {
		found.push(nitroTierBadge(nitroSeenAt, now));
	}

	if (member?.premiumSince !== null && member?.premiumSince !== undefined) {
		found.push(boostTier(member.premiumSince, now).current ?? toBadge(BOOSTER_BADGE, "guild_boost"));
	}

	const seen = new Set<string>();
	return found.filter((badge) => {
		if (seen.has(badge.emojiId)) return false;
		seen.add(badge.emojiId);
		return true;
	});
}

/** Just the emoji markup, in order, which is how `/userinfo` draws the Insígnias field. */
export function badgeEmojis(input: BadgeInput): string {
	const badges = resolveBadges(input);
	return badges.length === 0 ? "Nenhuma" : badges.map((badge) => badge.emoji).join(" ");
}

export interface UserBadges {
	user: {
		id: string;
		username: string;
		displayName: string;
		bot: boolean;
		avatarUrl: string;
		createdAt: string;
	};
	badges: DiscordBadge[];
	count: number;
	/** Emoji markup joined, ready for a Discord message. */
	emojiText: string;
	nitro: {
		signs: string[];
		observedSince: string | null;
		/** The tier badge shown, e.g. `nitro_gold`, or plain `nitro` when the tier is unknown. */
		tier: string | null;
		/** True when the tier is the one the person declared for themselves in `/userinfo`. */
		declared: boolean;
		confirmedByDiscord: false;
	};
	boost: { guildId: string; since: string; current: DiscordBadge | null; next: DiscordBadge | null } | null;
	/** Whether the person is in a server Kurova is in, which is what makes a boost badge possible. */
	seenInGuild: boolean;
	profile: {
		animatedAvatar: boolean;
		hasBanner: boolean;
		/** The server tag shown beside the name, when the profile carries one. */
		serverTag: string | null;
		serverTagGuildId: string | null;
	};
}

const CACHE_MS = 5 * 60_000;
const CACHE_MAX = 500;
const cache = new Map<string, { at: number; value: UserBadges }>();

export function forgetBadgeCache(): void {
	cache.clear();
}

/**
 * The earliest boost Kurova can see anywhere: every server she is in is asked for the member record,
 * not just the cache and not just the server the command ran in, because a booster of another of her
 * servers (or someone who is not in the current server at all) still carries `premiumSince` there.
 * A boost in a server she is not in stays invisible; Discord gives bots no other way to see it.
 */
export async function findBoostMember(
	client: Client,
	userId: string,
	preferred?: GuildMember | null,
): Promise<GuildMember | null> {
	if (preferred?.premiumSince !== null && preferred?.premiumSince !== undefined) return preferred;
	let best: GuildMember | null = preferred ?? null;
	for (const guild of client.guilds.cache.values()) {
		if (preferred !== null && preferred !== undefined && guild.id === preferred.guild.id) continue;
		const member = guild.members.cache.get(userId) ?? (await guild.members.fetch(userId).catch(() => null));
		if (member === null) continue;
		if (
			member.premiumSince !== null &&
			(best?.premiumSince === null || best?.premiumSince === undefined || member.premiumSince < best.premiumSince)
		) {
			best = member;
		} else if (best === null) {
			best = member;
		}
	}
	return best;
}

/**
 * Fetches a user by id through the bot and resolves their badges. No shared server is needed for the
 * public flags. `guildId` prefers that server's boost; either way every server Kurova is in is
 * checked for a boost, so the badge does not vanish just because the person boosts elsewhere.
 */
export async function fetchUserBadges(
	client: Client,
	userId: string,
	options: { guildId?: string | undefined; nitroSeenAt?: Date | null; nitroTierId?: string | null } = {},
): Promise<UserBadges> {
	const key = `${userId}:${options.guildId ?? ""}`;
	const hit = cache.get(key);
	if (
		hit !== undefined &&
		Date.now() - hit.at < CACHE_MS &&
		options.nitroSeenAt === undefined &&
		options.nitroTierId === undefined
	)
		return hit.value;

	const fetched = await client.users.fetch(userId, { force: true });
	const user = await fetched.fetch(true).catch(() => fetched);

	let preferred: GuildMember | null = null;
	if (options.guildId !== undefined) {
		const guild = client.guilds.cache.get(options.guildId);
		preferred = guild === undefined ? null : await guild.members.fetch(userId).catch(() => null);
	}
	const member = await findBoostMember(client, userId, preferred);

	const badges = resolveBadges({
		user,
		member,
		nitroSeenAt: options.nitroSeenAt ?? null,
		nitroTierId: options.nitroTierId ?? null,
	});
	const value: UserBadges = {
		user: {
			id: user.id,
			username: user.username,
			displayName: user.displayName,
			bot: user.bot,
			avatarUrl: user.displayAvatarURL({ size: 256 }),
			createdAt: user.createdAt.toISOString(),
		},
		badges,
		count: badges.length,
		emojiText: badges.map((badge) => badge.emoji).join(" "),
		nitro: {
			signs: nitroSigns(user),
			observedSince: options.nitroSeenAt?.toISOString() ?? null,
			tier: badges.find((badge) => badge.id.startsWith("nitro"))?.id ?? null,
			declared: declaredNitroBadge(options.nitroTierId) !== null,
			confirmedByDiscord: false,
		},
		boost:
			member?.premiumSince === null || member?.premiumSince === undefined
				? null
				: {
						guildId: member.guild.id,
						since: member.premiumSince.toISOString(),
						...boostTier(member.premiumSince),
					},
		seenInGuild: member !== null,
		profile: {
			animatedAvatar: user.avatar?.startsWith("a_") === true,
			hasBanner: user.banner !== null && user.banner !== undefined,
			serverTag: user.primaryGuild?.tag ?? null,
			serverTagGuildId: user.primaryGuild?.identityGuildId ?? null,
		},
	};

	if (options.nitroSeenAt === undefined && options.nitroTierId === undefined) {
		if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!);
		cache.set(key, { at: Date.now(), value });
	}
	return value;
}
