import { Collection } from "discord.js";
import { createApi } from "@api/server";
import { type Env } from "@config/env";
import { type TestifyClient } from "@core/client";
import { forgetBadgeCache } from "@lib/info/badges.util";
import { createMockClient, createMockUser } from "@tests/helpers/mocks";

jest.mock("@database/connection", () => ({ databaseConnected: jest.fn(() => true) }));
jest.mock("@database/repositories/profileHistoryRepository", () => ({
	readProfileHistory: jest.fn(() =>
		Promise.resolve([
			{ kind: "nitroTier", value: "nitro_gold", at: new Date() },
			{ kind: "nitroSeen", value: "sim", at: new Date("2026-12-01T00:00:00Z") },
		]),
	),
}));

const USER_ID = "200000000000000002";

function apiFor(overrides: Record<string, unknown> = {}) {
	const target = createMockUser({
		id: USER_ID,
		displayName: "Alice",
		createdAt: new Date(1_700_000_000_000),
		avatar: "a_abc",
		banner: null,
		primaryGuild: null,
		flags: { toArray: () => ["ActiveDeveloper"] },
		fetch: jest.fn(() => Promise.resolve(target)),
	} as never);
	const client = createMockClient({
		isReady: () => true,
		users: { fetch: jest.fn(() => Promise.resolve(target)) },
		guilds: { cache: new Collection() },
		...overrides,
	} as unknown as Partial<TestifyClient>);
	return createApi(client, { DASHBOARD_PORT: 3_000, DASHBOARD_BIND: "127.0.0.1" } as Env);
}

beforeEach(() => forgetBadgeCache());

describe("the public badges API", () => {
	it("answers the catalogue and manual without a session", async () => {
		const response = await apiFor().request("/api/badges");
		expect(response.status).toBe(200);
		const body = (await response.json()) as { badges: { id: string }[]; usage: Record<string, string> };
		expect(body.usage.user).toContain("/api/badges/:userId");
		expect(body.badges.map((badge) => badge.id)).toContain("active_developer");
	});

	it("answers one person's badges by id, with CORS and a public cache", async () => {
		const response = await apiFor().request(`/api/badges/${USER_ID}`);
		expect(response.status).toBe(200);
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
		expect(response.headers.get("Cache-Control")).toContain("public");
		const body = (await response.json()) as {
			user: { id: string };
			badges: { id: string; observed?: boolean }[];
			count: number;
			nitro: { confirmedByDiscord: boolean };
		};
		expect(body.user.id).toBe(USER_ID);
		expect(body.badges.map((badge) => badge.id)).toEqual(["active_developer", "nitro_gold"]);
		expect(body.badges[1]!.observed).toBe(true);
		expect(body.count).toBe(2);
		expect(body.nitro.confirmedByDiscord).toBe(false);
	});

	it("answers emoji text and a batch of ids", async () => {
		const text = await apiFor().request(`/api/badges/${USER_ID}?format=text`);
		expect(await text.text()).toContain("badge_activedev");

		const batch = await apiFor().request("/api/badges/batch", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ userIds: [USER_ID, USER_ID] }),
		});
		expect(batch.status).toBe(200);
		const body = (await batch.json()) as { count: number; results: { profile: { animatedAvatar: boolean } }[] };
		expect(body.count).toBe(1);
		expect(body.results[0]!.profile.animatedAvatar).toBe(true);
	});

	it("refuses an id that is not a Discord snowflake", async () => {
		const response = await apiFor().request("/api/badges/alice");
		expect(response.status).toBe(400);
	});
});
