import { Collection, type GuildMember, type User } from "discord.js";
import { badgeCatalogue, badgeEmojis, fetchUserBadges, forgetBadgeCache, resolveBadges } from "@lib/info/badges.util";
import { createMockUser } from "@tests/helpers/mocks";

const user = (overrides: Record<string, unknown> = {}): User =>
	createMockUser({
		displayName: "Alice",
		createdAt: new Date(1_700_000_000_000),
		avatar: null,
		banner: null,
		primaryGuild: null,
		flags: null,
		displayAvatarURL: () => "https://cdn.discord/avatar.png",
		...overrides,
	});

const flagsOf = (...flags: string[]) => ({ toArray: () => flags });

describe("resolveBadges", () => {
	it("reads public flags by id, with no shared server", () => {
		const badges = resolveBadges({ user: user({ flags: flagsOf("ActiveDeveloper", "HypeSquadOnlineHouse1") }) });
		expect(badges.map((badge) => badge.id)).toEqual(["hypesquad_bravery", "active_developer"]);
		expect(badges[0]).toMatchObject({ source: "public_flags", flag: "HypeSquadOnlineHouse1" });
		expect(badges[0]!.iconUrl).toContain("cdn.discordapp.com/emojis/");
		expect(badges[0]!.emoji).toMatch(/^<:badge_bravery:\d+>$/);
	});

	it("marks Nitro as observed, never confirmed, and tiers it only from the observed date", () => {
		const plain = resolveBadges({ user: user({ avatar: "a_abc" }) });
		expect(plain.map((badge) => badge.id)).toEqual(["nitro"]);
		expect(plain[0]).toMatchObject({ source: "observed", observed: true });

		const seen = resolveBadges({
			user: user(),
			nitroSeenAt: new Date("2026-01-01T00:00:00Z"),
			now: new Date("2026-08-01T00:00:00Z"),
		});
		expect(seen.map((badge) => badge.id)).toEqual(["nitro_gold"]);
		expect(resolveBadges({ user: user() })).toEqual([]);
		expect(badgeEmojis({ user: user() })).toBe("Nenhuma");
	});

	it("uses the tier the person declared, gold over the generic purple, and ignores a made-up tier", () => {
		const gold = resolveBadges({ user: user({ primaryGuild: { tag: "GOAT" } }), nitroTierId: "nitro_gold" });
		expect(gold.map((badge) => badge.id)).toEqual(["nitro_gold"]);
		expect(gold[0]).toMatchObject({ source: "declared", observed: true, months: 6 });
		expect(gold[0]!.emoji).toContain("badge_nitro_ouro");

		const fake = resolveBadges({ user: user({ avatar: "a_abc" }), nitroTierId: "nitro_inventado" });
		expect(fake.map((badge) => badge.id)).toEqual(["nitro"]);
		expect(resolveBadges({ user: user({ avatar: "a_abc" }), nitroTierId: "none" }).map((b) => b.id)).toEqual(["nitro"]);
	});

	it("adds the boost tier only from a member record", () => {
		const member = { premiumSince: new Date("2026-01-15T00:00:00Z") } as GuildMember;
		const badges = resolveBadges({ user: user(), member, now: new Date("2026-08-01T00:00:00Z") });
		expect(badges.map((badge) => badge.id)).toEqual(["server_booster_6m"]);
		expect(resolveBadges({ user: user(), member: null })).toEqual([]);
	});

	it("catalogue has every badge once, with markup and icon", () => {
		const catalogue = badgeCatalogue();
		expect(new Set(catalogue.map((badge) => badge.id)).size).toBe(catalogue.length);
		expect(catalogue.length).toBeGreaterThanOrEqual(30);
		for (const badge of catalogue) {
			expect(badge.emoji).toContain(badge.emojiId);
			expect(badge.iconUrl).toContain(badge.emojiId);
		}
	});
});

describe("fetchUserBadges", () => {
	beforeEach(() => forgetBadgeCache());

	it("fetches by id and uses a cached boost from a server Kurova is in", async () => {
		const target = user({ flags: flagsOf("PremiumEarlySupporter"), fetch: jest.fn(() => Promise.resolve(target)) });
		const member = {
			premiumSince: new Date("2026-01-15T00:00:00Z"),
			guild: { id: "400000000000000004" },
		} as GuildMember;
		const client = {
			users: { fetch: jest.fn(() => Promise.resolve(target)) },
			guilds: {
				cache: new Collection([["400000000000000004", { members: { cache: new Collection([[target.id, member]]) } }]]),
			},
		};

		const result = await fetchUserBadges(client as never, target.id);
		expect(result.badges.map((badge) => badge.id)).toContain("early_supporter");
		expect(result.boost?.guildId).toBe("400000000000000004");
		expect(result.seenInGuild).toBe(true);
		expect(result.nitro.confirmedByDiscord).toBe(false);
		expect(result.emojiText).toContain("badge_earlysupporter");
	});

	it("finds the boost in another of Kurova's servers when the asked server has no such member", async () => {
		const target = user({ banner: "abc", fetch: jest.fn(() => Promise.resolve(target)) });
		const booster = {
			premiumSince: new Date("2024-12-31T00:00:00Z"),
			guild: { id: "500000000000000005" },
		} as GuildMember;
		const guildOf = (member: GuildMember | null) => ({
			members: {
				cache: new Collection(),
				fetch: jest.fn(() => (member === null ? Promise.reject(new Error("unknown")) : Promise.resolve(member))),
			},
		});
		const client = {
			users: { fetch: jest.fn(() => Promise.resolve(target)) },
			guilds: {
				cache: new Collection([
					["400000000000000004", guildOf(null)],
					["500000000000000005", guildOf(booster)],
				]),
			},
		};

		const result = await fetchUserBadges(client as never, target.id, { guildId: "400000000000000004" });
		expect(result.boost?.guildId).toBe("500000000000000005");
		expect(result.badges.map((badge) => badge.id)).toContain("server_booster_24m");
		expect(result.seenInGuild).toBe(true);
		// Generic Nitro is the purple swirl, never the gold tier colour.
		expect(result.badges.find((badge) => badge.id === "nitro")?.emoji).toContain("badge_nitro_diamante");
	});
});
