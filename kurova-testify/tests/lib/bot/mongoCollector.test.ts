import { ApplicationWebhookEventStatus, ApplicationWebhookEventType } from "discord.js";
import { type Env } from "@config/env";
import { type TestifyClient } from "@core/client";
import {
	COLLECTOR_PORT,
	collectorPort,
	discordPublicKey,
	ensureDiscordWebhookEvents,
	isCollectorKey,
	rawRetentionDays,
	startAdvice,
	startInBotCollector,
	WEBHOOK_EVENT_TYPES,
} from "@lib/bot/mongoCollector.util";
import { INVITE_PERMISSIONS } from "@testify/shared";

const URI = "mongodb+srv://bot:hunter2@cluster0.example.mongodb.net/testify";
const sent: { url: string; init: RequestInit | undefined }[] = [];
const send = jest.fn((input: string | URL | Request, init?: RequestInit) => {
	const url = input instanceof Request ? input.url : String(input);
	sent.push({ url, init });
	if (url.includes("/auth/link/")) {
		return Promise.resolve(
			new Response(null, { status: 302, headers: { "set-cookie": "shardlens_session=abc; Path=/; HttpOnly" } }),
		);
	}
	if (url.endsWith("/v1/settings") && (init?.method ?? "GET") === "GET") {
		return Promise.resolve(Response.json({ requiredPermissions: null }));
	}
	return Promise.resolve(Response.json({ ok: true }));
});
const collector = {
	appId: "123456789012345678",
	fetch: send,
	dashboardUrl: "http://localhost:8080" as string | undefined,
	signInLink: () => "http://localhost:8080/auth/link/once",
	readKey: `slk_read_${"r".repeat(43)}`,
	activityKey: `slk_activity_${"a".repeat(43)}`,
	close: jest.fn(() => Promise.resolve()),
};
let mockStart: (options: unknown) => Promise<typeof collector> = () => Promise.resolve(collector);
jest.mock("@shardlens/collector/mongodb", () => ({
	startMongoCollector: jest.fn((options: unknown) => mockStart(options)),
}));

const AUDIT_KEY = Buffer.alloc(32, 7).toString("base64");

function clientWith(settings: Partial<Env>): { client: TestifyClient; warned: unknown[][] } {
	const warned: unknown[][] = [];
	const env = { NODE_ENV: "test", DISCORD_CLIENT_ID: "123456789012345678", MONGODB_URI: URI, ...settings };
	const logger = { warn: jest.fn((...args: unknown[]) => warned.push(args)) };
	return { client: { env, logger } as unknown as TestifyClient, warned };
}

async function startedWith(settings: Partial<Env>): Promise<{ options: unknown; warned: unknown[][] }> {
	let options: unknown;
	mockStart = (given) => {
		options = given;
		return Promise.resolve(collector);
	};
	const { client, warned } = clientWith(settings);
	await startInBotCollector(client);
	return { options, warned };
}

afterEach(() => {
	mockStart = () => Promise.resolve(collector);
	collector.dashboardUrl = "http://localhost:8080";
	sent.length = 0;
	jest.restoreAllMocks();
});

describe("startInBotCollector", () => {
	/** The SDK sends through the collector in this process, and the owner console reads it on this machine alone. */
	it("points the bot at the collector it started on the bot's own MongoDB", async () => {
		const { client } = clientWith({});

		expect(await startInBotCollector(client)).toEqual({
			url: "http://127.0.0.1:8080",
			ingestKey: undefined,
			readKey: collector.readKey,
			activityKey: collector.activityKey,
			inBot: { send, close: expect.any(Function) as unknown },
		});
	});

	/** Who ran what needs the audit key, which the collector never keeps in the database it decrypts. */
	it("starts on MONGODB_URI, answers on loopback only, and asks for audit mode only with a usable key", async () => {
		const base = {
			uri: URI,
			appId: "123456789012345678",
			dashboard: { port: COLLECTOR_PORT, host: "127.0.0.1" },
		};

		const plain = await startedWith({});
		expect(plain.options).toEqual(base);

		const audited = await startedWith({ SHARDLENS_AUDIT_KEY: AUDIT_KEY, SHARDLENS_PORT: "9090" });
		expect(audited.options).toEqual({
			...base,
			dashboard: { port: 9090, host: "127.0.0.1" },
			mode: "audit",
			auditKey: AUDIT_KEY,
		});

		const wrong = await startedWith({ SHARDLENS_AUDIT_KEY: "short", SHARDLENS_PORT: "80800" });
		expect(wrong.options).toEqual(base);
		expect(wrong.warned.map(([message]) => message)).toEqual([
			"[SHARDLENS] SHARDLENS_PORT não é uma porta de 1024 a 65535, então o coletor usa 8080.",
			"[SHARDLENS] SHARDLENS_AUDIT_KEY não são 32 bytes aleatórios em base64 (openssl rand -base64 32), então quem executou o quê continua desligado.",
		]);
		expect(JSON.stringify(wrong.warned)).not.toContain("short");
	});

	/**
	 * Unset, the collector read this from the environment behind env.ts's back, and refused to start on one it could
	 * not use.
	 */
	it("hands the collector a usable settings key, and keeps the stored one rather than stop on a wrong one", async () => {
		const given = await startedWith({ SHARDLENS_SETTINGS_KEY: AUDIT_KEY });
		expect(given.options).toMatchObject({ settingsKey: AUDIT_KEY });
		expect(given.warned).toEqual([]);

		const wrong = await startedWith({ SHARDLENS_SETTINGS_KEY: "not-a-key" });
		expect(wrong.options).toMatchObject({ uri: URI });
		expect(wrong.options).not.toHaveProperty("settingsKey");
		expect(wrong.warned.map(([message]) => message)).toEqual([
			"[SHARDLENS] SHARDLENS_SETTINGS_KEY não são 32 bytes aleatórios em base64 (openssl rand -base64 32), então o coletor mantém a chave guardada no banco.",
		]);
		expect(JSON.stringify(wrong.warned)).not.toContain("not-a-key");
	});

	/** Shardlens refuses to start on a number of days outside 7 to 90, which would have cost every figure for the run. */
	it("keeps single events for the days asked, and leaves a wrong number to Shardlens's own Settings", async () => {
		const asked = await startedWith({ SHARDLENS_RAW_RETENTION_DAYS: "14" });
		expect(asked.options).toMatchObject({ rawRetentionDays: 14 });
		expect(asked.warned).toEqual([]);

		expect((await startedWith({})).options).not.toHaveProperty("rawRetentionDays");

		const wrong = await startedWith({ SHARDLENS_RAW_RETENTION_DAYS: "120" });
		expect(wrong.options).toMatchObject({ uri: URI });
		expect(wrong.options).not.toHaveProperty("rawRetentionDays");
		expect(wrong.warned.map(([message]) => message)).toEqual([
			"[SHARDLENS] SHARDLENS_RAW_RETENTION_DAYS não é um número inteiro de 7 a 90, então as configurações das análises decidem por quanto tempo os eventos individuais ficam guardados.",
		]);
	});

	/** The collector listens before the website, so on the website's port it would leave the website none. */
	it("keeps off the website's port, and only while the website listens", async () => {
		const shared = await startedWith({ SITE_ENABLED: true, DASHBOARD_PORT: COLLECTOR_PORT });
		expect(shared.options).toMatchObject({ dashboard: { port: COLLECTOR_PORT + 1 } });
		expect(shared.warned.map(([message]) => message)).toEqual([
			"[SHARDLENS] A porta 8080 é a do site, então o coletor usa 8081. Defina SHARDLENS_PORT para escolher outra.",
		]);

		const quiet = await startedWith({ SITE_ENABLED: false, DASHBOARD_ENABLED: false, DASHBOARD_PORT: COLLECTOR_PORT });
		expect(quiet.options).toMatchObject({ dashboard: { port: COLLECTOR_PORT } });
		expect(quiet.warned).toEqual([]);
	});

	/** Another process on the port leaves the collector storing events and the console with nothing to read. */
	it("keeps sending, reads nothing and says how to fix it when the port is taken", async () => {
		collector.dashboardUrl = undefined;
		const { client, warned } = clientWith({ SHARDLENS_PORT: "9090" });

		const target = await startInBotCollector(client);
		expect(target).toMatchObject({ url: undefined, inBot: { send } });
		expect(warned.map(([message]) => message)).toEqual([
			"[SHARDLENS] A porta 9090 está em uso, então as análises são guardadas, mas o console do dono não consegue lê-las até a próxima inicialização. Defina SHARDLENS_PORT com uma porta livre.",
		]);
	});

	/** A collector that cannot start is a warning, never the connection string, and the bot carries on without it. */
	it("answers null and says what to change when the collector cannot start", async () => {
		mockStart = () => Promise.reject(Object.assign(new Error("not authorized on testify"), { code: 13 }));
		const { client, warned } = clientWith({});

		expect(await startInBotCollector(client)).toBeNull();
		expect(warned[0]?.[1]).toBe(
			"[SHARDLENS] O coletor dentro da Kurova não conseguiu iniciar, então as análises ficam desligadas até a próxima inicialização. O usuário do banco em MONGODB_URI talvez não possa criar coleções: dê readWrite a ele no banco da Kurova.",
		);
		expect(JSON.stringify(warned)).not.toContain("hunter2");
	});
});

/** The checklist's permissions step: the invite bitfield is listed in the collector's own settings. */
it("lists the invite permissions in the collector settings through its one-time sign-in link", async () => {
	const { client, warned } = clientWith({});
	await startInBotCollector(client);

	const write = sent.find(({ url, init }) => url.endsWith("/v1/settings") && init?.method === "PUT");
	expect(write).toBeDefined();
	expect(JSON.parse(write?.init?.body as string)).toEqual({ requiredPermissions: INVITE_PERMISSIONS });
	expect(write?.init?.headers).toMatchObject({ cookie: "shardlens_session=abc", "x-shardlens-csrf": "1" });
	expect(warned).toEqual([]);
});

/** Webhook signatures are checked with the application's public key, read with the bot's own token. */
it("hands the collector Discord's public key for webhook events", async () => {
	const verifyKey = "a".repeat(64);
	const fetchMock = jest.fn(() => Promise.resolve(Response.json({ verify_key: verifyKey })));
	jest.spyOn(globalThis, "fetch").mockImplementation(fetchMock as typeof fetch);

	const { options, warned } = await startedWith({ DISCORD_TOKEN: "bot-token" });
	expect(options).toMatchObject({ discordPublicKey: verifyKey });
	expect(fetchMock).toHaveBeenCalledWith(
		"https://discord.com/api/v10/applications/@me",
		expect.objectContaining({ headers: { authorization: "Bot bot-token" } }),
	);
	expect(warned).toEqual([]);
	expect(await discordPublicKey(undefined)).toBeUndefined();
});

/** Discord pings the address while it is saved; once it matches, nothing is edited again. */
it("switches Discord webhook events on once, and leaves a settled application alone", async () => {
	const url = "https://example.com/api/discord/events";
	const logger = { info: jest.fn(), warn: jest.fn() } as unknown as TestifyClient["logger"];
	const edit = jest.fn(() => Promise.resolve({}));
	const off = {
		fetch: () => Promise.resolve({ eventWebhooksURL: null, eventWebhooksStatus: null, eventWebhooksTypes: null }),
		edit,
	};
	expect(await ensureDiscordWebhookEvents(off, url, logger)).toBe(true);
	expect(edit).toHaveBeenCalledWith({
		eventWebhooksURL: url,
		eventWebhooksStatus: ApplicationWebhookEventStatus.Enabled,
		eventWebhooksTypes: WEBHOOK_EVENT_TYPES,
	});
	expect(WEBHOOK_EVENT_TYPES).toContain(ApplicationWebhookEventType.ApplicationAuthorized);

	edit.mockClear();
	const on = {
		fetch: () =>
			Promise.resolve({
				eventWebhooksURL: url,
				eventWebhooksStatus: ApplicationWebhookEventStatus.Enabled,
				eventWebhooksTypes: [...WEBHOOK_EVENT_TYPES].reverse(),
			}),
		edit,
	};
	expect(await ensureDiscordWebhookEvents(on, url, logger)).toBe(true);
	expect(edit).not.toHaveBeenCalled();
});

describe("the collector's settings", () => {
	it("reads a port, the days to keep, an audit key and the failures with a fix", () => {
		const wrong = [
			[collectorPort(undefined), COLLECTOR_PORT],
			[collectorPort("9090"), 9090],
			[collectorPort("0"), null],
			[collectorPort("65536"), null],
			[collectorPort("80 80"), null],
			// The image runs as a user that may not listen below 1024, which stopped the whole collector.
			[collectorPort("80"), null],
			[collectorPort("1023"), null],
			[collectorPort("1024"), 1024],
			[rawRetentionDays(undefined), undefined],
			[rawRetentionDays("7"), 7],
			[rawRetentionDays("90"), 90],
			[rawRetentionDays("6"), null],
			[rawRetentionDays("91"), null],
			[rawRetentionDays("14.5"), null],
			[rawRetentionDays("two weeks"), null],
			[isCollectorKey(AUDIT_KEY), true],
			[isCollectorKey(Buffer.alloc(31).toString("base64")), false],
			[startAdvice(Object.assign(new Error(), { code: 13 }))?.includes("readWrite"), true],
			[startAdvice(Object.assign(new Error("listen EACCES"), { code: "EACCES" }))?.includes("SHARDLENS_PORT"), true],
			[startAdvice(new Error("anything else")), null],
		].filter(([got, want]) => got !== want);

		expect(wrong).toEqual([]);
	});
});
