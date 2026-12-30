import { AuditLogEvent } from "discord.js";
import {
	type AuditEntryLike,
	dashboardChange,
	dedupeChanges,
	discordChange,
	pageChanges,
	readAuditWindow,
} from "@lib/moderation/serverChanges.util";
import { CHANGE_LIMITS, changeMatches, changesQuery, type ServerChange } from "@testify/shared";

jest.mock("@database/repositories/dashboardAuditRepository", () => ({ auditsSince: jest.fn() }));

const NOW = Date.parse("2026-09-27T12:00:00.000Z");
const DAY = 24 * 60 * 60_000;
const MOD = "100000000000000001";

function entry(overrides: Partial<AuditEntryLike> = {}): AuditEntryLike {
	return {
		id: "1",
		action: AuditLogEvent.ChannelCreate,
		actionType: "Create",
		targetType: "Channel",
		target: { name: "general" },
		executorId: MOD,
		executor: { username: "kate" },
		reason: null,
		createdTimestamp: NOW,
		changes: [],
		...overrides,
	};
}

describe("discordChange", () => {
	it("words an ordinary create, update or delete from its target and action", () => {
		expect(discordChange(entry())).toMatchObject({
			kind: "channel",
			verb: "created",
			target: "general",
			actorTag: "kate",
		});
		expect(discordChange(entry({ actionType: "Update", targetType: "Role", target: { name: "Mods" } }))).toMatchObject({
			kind: "role",
			verb: "updated",
			target: "Mods",
		});
	});

	it("names what a moderation action did to a member", () => {
		const banned = entry({
			action: AuditLogEvent.MemberBanAdd,
			actionType: "Delete",
			targetType: "User",
			target: { username: "marcus" },
		});

		expect(discordChange(banned)).toMatchObject({ kind: "member", verb: "banned", target: "marcus" });
	});

	/** A timeout is recorded by Discord as a plain member update, and read as one it said nothing useful. */
	it("recognises a timeout inside a member update", () => {
		const timedOut = entry({
			action: AuditLogEvent.MemberUpdate,
			actionType: "Update",
			targetType: "User",
			changes: [{ key: "communication_disabled_until", new: "2026-09-28T00:00:00.000Z" }],
		});

		expect(discordChange(timedOut).verb).toBe("timedOut");
		expect(discordChange({ ...timedOut, changes: [{ key: "nick", new: "k" }] }).verb).toBe("updated");
	});

	it("keeps a deleted thing's name from the change record", () => {
		const deleted = entry({ actionType: "Delete", target: { id: "5" }, changes: [{ key: "name", old: "old-chat" }] });

		expect(discordChange(deleted).target).toBe("old-chat");
	});

	it("falls back rather than guessing for a target it does not know", () => {
		expect(discordChange(entry({ targetType: "SoundboardSound", actionType: "All", executor: null }))).toMatchObject({
			kind: "other",
			verb: "other",
			actorTag: MOD,
		});
	});
});

describe("readAuditWindow", () => {
	const full = (from: number, count = 100): AuditEntryLike[] =>
		Array.from({ length: count }, (_, index) =>
			entry({ id: String(from + index), createdTimestamp: NOW - (from + index) * 1_000 }),
		);

	/** A server with thousands of changes a fortnight would otherwise cost a request per hundred on every search. */
	it("stops at the cap and says the list is cut short", async () => {
		let from = 0;
		const read = jest.fn(() => {
			from += 100;
			return Promise.resolve(full(from));
		});

		const window = await readAuditWindow(read, NOW - 14 * DAY);

		expect(window.changes).toHaveLength(CHANGE_LIMITS.maxDiscordEntries);
		expect(window.truncated).toBe(true);
	});
});

describe("dashboardChange", () => {
	const record = (action: string, before: unknown, after: unknown) =>
		dashboardChange({
			actorId: MOD,
			actorTag: "kate",
			guildId: "1",
			action,
			summary: "Changed it",
			before,
			after,
			at: new Date(NOW),
		});

	/** A record from before put-back existed kept only the fields it changed, and still offers those. */
	it("offers a settings change back with the values it replaced, and nothing else back", () => {
		expect(record("starboard.update", { threshold: 3 }, { threshold: 5 }).restore).toEqual({
			action: "starboard.update",
			put: { threshold: 3 },
			expect: { threshold: 5 },
		});
		expect(record("member.kick", { userId: "1" }, undefined).restore).toBeNull();
	});

	/** A record made before commands were recorded has no source, and was made on the dashboard. */
	it("says a command's record came from a command, and an older one from the dashboard", () => {
		expect(record("starboard.update", {}, {}).source).toBe("dashboard");
		expect(
			dashboardChange({
				actorId: MOD,
				actorTag: "kate",
				guildId: "1",
				action: "x",
				summary: "y",
				source: "command",
				at: new Date(NOW),
			}).source,
		).toBe("command");
	});
});

describe("dedupeChanges", () => {
	const BOT = "100000000000000099";
	const recorded: ServerChange = {
		id: "d1",
		source: "dashboard",
		at: new Date(NOW).toISOString(),
		actorId: MOD,
		actorTag: "kate",
		kind: "member",
		verb: "banned",
		summary: "Banned marcus",
		target: "marcus",
		reason: null,
		restore: null,
	};
	const discord: ServerChange = {
		...recorded,
		id: "a1",
		source: "discord",
		at: new Date(NOW - 5_000).toISOString(),
		actorId: BOT,
		actorTag: "kurova",
		summary: null,
		reason: "Spamming invites",
	};

	/** The bot bans for kate and Discord records the bot doing it: one ban, named for kate, with Discord's reason. */
	it("keeps the bot's record of an action Discord also recorded, with Discord's reason", () => {
		expect(dedupeChanges([recorded, discord], BOT)).toEqual([{ ...recorded, reason: "Spamming invites" }]);
	});

	it("keeps both when the actor, target or moment does not line up", () => {
		expect(dedupeChanges([recorded, { ...discord, actorId: "100000000000000002" }], BOT)).toHaveLength(2);
		expect(dedupeChanges([recorded, { ...discord, target: "somebody" }], BOT)).toHaveLength(2);
		expect(dedupeChanges([recorded, { ...discord, at: new Date(NOW - 10 * 60_000).toISOString() }], BOT)).toHaveLength(
			2,
		);
		expect(dedupeChanges([recorded, { ...discord, verb: "kicked" }], BOT)).toHaveLength(2);
	});

	it("matches the same person acting in Discord, and consumes each Discord entry once", () => {
		const again = { ...recorded, id: "d2", at: new Date(NOW + 60_000).toISOString() };
		const mine = { ...discord, actorId: MOD };

		expect(dedupeChanges([recorded, again, mine], BOT).map((change) => change.id)).toEqual(["d1", "d2"]);
	});
});

describe("pageChanges", () => {
	const change = (overrides: Partial<ServerChange>): ServerChange => ({
		id: "x",
		source: "discord",
		at: new Date(NOW).toISOString(),
		actorId: MOD,
		actorTag: "kate",
		kind: "channel",
		verb: "created",
		summary: null,
		target: "general",
		reason: null,
		restore: null,
		...overrides,
	});
	const query = (raw: Record<string, string> = {}) => changesQuery.parse(raw);

	it("filters by where the change was made and by what was typed", () => {
		const all = [
			change({ id: "d", source: "dashboard", kind: "settings", summary: "Turned levelling on" }),
			change({ id: "c" }),
			change({ id: "m", source: "command", kind: "settings", summary: "Turned the starboard on" }),
		];

		expect(pageChanges(all, query({ source: "dashboard" }), NOW).items.map((c) => c.id)).toEqual(["d"]);
		expect(pageChanges(all, query({ source: "command" }), NOW).items.map((c) => c.id)).toEqual(["m"]);
		expect(pageChanges(all, query({ q: "LEVELLING" }), NOW).items.map((c) => c.id)).toEqual(["d"]);
	});

	it("refuses a window it does not offer", () => {
		expect(changesQuery.safeParse({ days: "5" }).success).toBe(false);
	});
});

describe("changeMatches", () => {
	const base: ServerChange = {
		id: "x",
		source: "discord",
		at: "",
		actorId: MOD,
		actorTag: "kate",
		kind: "member",
		verb: "banned",
		summary: null,
		target: "marcus",
		reason: "Spamming",
		restore: null,
	};

	/** A pasted ID is somebody specific, so part of one appearing in a name must not match. */
	it("matches a Discord ID against the actor exactly", () => {
		expect(changeMatches(base, MOD)).toBe(true);
		expect(changeMatches({ ...base, target: `x${MOD}` }, "100000000000000002")).toBe(false);
	});
});
