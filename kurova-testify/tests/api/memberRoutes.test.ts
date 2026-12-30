import { Collection } from "discord.js";
import { Hono } from "hono";
import { type ApiBindings } from "@api/context";
import { members } from "@api/routes/members";
import { type TestifyClient } from "@core/client";
import { countRanked, getLevelLeaderboard } from "@database/repositories/levelRepository";
import { type BoardPage } from "@testify/shared";
import { answerLikeTheApp, withSession } from "@tests/helpers/apiHarness";

jest.mock("@database/repositories/levelRepository", () => ({
	getLevelLeaderboard: jest.fn(() => Promise.resolve([])),
	countRanked: jest.fn(() => Promise.resolve(0)),
	getRank: jest.fn(() => Promise.resolve(null)),
}));

const GUILD = "900000000000000001";
const OWNER = "100000000000000001";

const levelRows = jest.mocked(getLevelLeaderboard);
const levelTotal = jest.mocked(countRanked);

function app(): Hono<ApiBindings> {
	const guild = {
		id: GUILD,
		name: "Test Server",
		members: { cache: new Collection<string, unknown>(), fetch: jest.fn(() => Promise.resolve(new Collection())) },
		client: { users: { fetch: jest.fn(() => Promise.reject(new Error("Unknown User"))) } },
	};
	const client = {
		guilds: { cache: new Collection<string, unknown>([[GUILD, guild]]) },
		isOwner: (id: string) => id === OWNER,
		logger: { error: jest.fn() },
	} as unknown as TestifyClient;

	const instance = new Hono<ApiBindings>();
	withSession(instance, client, { userId: OWNER, username: "someone" });
	instance.route("/guilds/:guildId/members", members);
	answerLikeTheApp(instance);

	return instance;
}

async function board(query = ""): Promise<Response> {
	return app().request(`/guilds/${GUILD}/members/leaderboard${query}`);
}

beforeEach(() => {
	// `clearAllMocks` forgets the calls but keeps the implementations, so each default is restated here.
	jest.clearAllMocks();
	levelRows.mockResolvedValue([]);
	levelTotal.mockResolvedValue(0);
});

describe("GET /members/leaderboard", () => {
	/** An unvalidated page reaching the query would become a negative skip. */
	it("refuses a page below one", async () => {
		expect((await board("?page=0")).status).toBe(400);
	});

	it("refuses a board it does not have", async () => {
		expect((await board("?board=warnings")).status).toBe(400);
	});

	it("reads the levels board for this server", async () => {
		levelRows.mockResolvedValue([{ userId: "1", level: 7, xp: 990 }] as never);
		levelTotal.mockResolvedValue(1);

		const body = (await (await board()).json()) as BoardPage;

		expect(body).toMatchObject({ board: "levels", total: 1 });
		expect(body.rows[0]).toMatchObject({ primary: 7, secondary: 990 });
		expect(levelRows).toHaveBeenCalledWith(GUILD, 25, 0);
		// Somebody Discord no longer knows is still ranked, just not named.
		expect(body.rows[0]).toMatchObject({ displayName: "Saiu do servidor", inGuild: false });
	});

	it("refuses a page that is not a number", async () => {
		expect((await board("?page=abc")).status).toBe(400);
	});
});
