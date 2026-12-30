import { ApplicationWebhookEventStatus, ApplicationWebhookEventType } from "discord.js";
import { LIMITS } from "@config/constants";
import { type LensTarget, type TestifyClient } from "@core/client";
import { toError } from "@core/errors";
import { INVITE_PERMISSIONS } from "@testify/shared";

/** The Shardlens collector run inside the bot, on the bot's own MongoDB, answering the owner console on this machine. */

export const COLLECTOR_PORT = 8_080;

/** Only this machine, so the owner console reads it and nobody else reaches its pages. */
const LOOPBACK = "127.0.0.1";

const COLLECTOR_KEY_BYTES = 32;

/** Below this a port needs privileges the bot's own user lacks in the image, and the collector would not start at all. */
const MIN_PORT = 1_024;
const MAX_PORT = 65_535;

/** MongoDB's code for a database user refused what it asked. */
const UNAUTHORIZED = 13;

/** Shardlens's own bounds on how long single events are kept; the collector refuses to start outside them. */
const MIN_RAW_DAYS = 7;
const MAX_RAW_DAYS = 90;

/** The port asked for, or null for one the collector cannot listen on, which then falls back to the default. */
export function collectorPort(value: string | undefined): number | null {
	if (value === undefined) return COLLECTOR_PORT;
	const port = /^\d{1,5}$/.test(value) ? Number(value) : 0;
	return port >= MIN_PORT && port <= MAX_PORT ? port : null;
}

/** The days asked for, undefined to leave it to Shardlens's Settings, or null for a number Shardlens would refuse. */
export function rawRetentionDays(value: string | undefined): number | undefined | null {
	if (value === undefined) return undefined;
	const days = /^\d{1,2}$/.test(value) ? Number(value) : 0;
	return days >= MIN_RAW_DAYS && days <= MAX_RAW_DAYS ? days : null;
}

/** The collector's own rule for its audit and settings keys: 32 bytes once read as base64. */
export function isCollectorKey(value: string): boolean {
	return Buffer.from(value, "base64").length === COLLECTOR_KEY_BYTES;
}

/** What to change, for the failures somebody running the bot can fix; null for anything else. */
export function startAdvice(error: unknown): string | null {
	const code = (error as { code?: unknown } | null)?.code;
	if (code === UNAUTHORIZED) {
		return "O usuário do banco em MONGODB_URI talvez não possa criar coleções: dê readWrite a ele no banco da Kurova.";
	}
	if (code === "EACCES") return "This machine would not let it listen on its port: set SHARDLENS_PORT to another one.";
	return null;
}

/** Discord's public key for this application, which the collector checks webhook-event signatures with. */
export async function discordPublicKey(token: string | undefined): Promise<string | undefined> {
	if (token === undefined || token === "") return undefined;
	try {
		const response = await fetch("https://discord.com/api/v10/applications/@me", {
			headers: { authorization: `Bot ${token}` },
			signal: AbortSignal.timeout(LIMITS.externalApiTimeoutMs),
		});
		if (!response.ok) return undefined;
		const body = (await response.json()) as { verify_key?: unknown };
		return typeof body.verify_key === "string" && /^[0-9a-f]{64}$/i.test(body.verify_key) ? body.verify_key : undefined;
	} catch {
		return undefined;
	}
}

interface CollectorHandle {
	fetch: typeof fetch;
	signInLink(): string | undefined;
}

/**
 * Lists the invite permissions in the collector's settings, so it can name the ones a server is missing.
 * The one-time sign-in link this process issued is redeemed in process and never leaves it.
 */
export async function listRequiredPermissions(
	collector: CollectorHandle,
	logger: TestifyClient["logger"],
): Promise<void> {
	try {
		const link = collector.signInLink();
		if (link === undefined) return;
		const signIn = await collector.fetch(link, { redirect: "manual" });
		const cookies = signIn.headers
			.getSetCookie()
			.map((cookie) => cookie.split(";")[0])
			.filter((cookie): cookie is string => cookie?.includes("=") === true);
		if (cookies.length === 0) throw new Error("the collector gave no session");
		const headers = { cookie: cookies.join("; ") };
		const current = await collector.fetch("http://localhost/v1/settings", { headers });
		if (!current.ok) throw new Error(`settings read answered ${String(current.status)}`);
		const settings = (await current.json()) as { requiredPermissions?: unknown };
		if (settings.requiredPermissions !== INVITE_PERMISSIONS) {
			const saved = await collector.fetch("http://localhost/v1/settings", {
				method: "PUT",
				headers: { ...headers, "content-type": "application/json", "x-shardlens-csrf": "1" },
				body: JSON.stringify({ requiredPermissions: INVITE_PERMISSIONS }),
			});
			if (!saved.ok) throw new Error(`settings write answered ${String(saved.status)}`);
		}
		await collector
			.fetch("http://localhost/auth/logout", {
				method: "POST",
				headers: { ...headers, "x-shardlens-csrf": "1" },
			})
			.catch(() => undefined);
	} catch (error) {
		logger.warn(
			{ err: toError(error) },
			"[SHARDLENS] Não deu para listar nas configurações do coletor as permissões de que a Kurova precisa, então os servidores sem alguma delas não são nomeados.",
		);
	}
}

/** The webhook events the collector counts: installs, removals and entitlements. */
export const WEBHOOK_EVENT_TYPES = [
	ApplicationWebhookEventType.ApplicationAuthorized,
	ApplicationWebhookEventType.ApplicationDeauthorized,
	ApplicationWebhookEventType.EntitlementCreate,
	ApplicationWebhookEventType.EntitlementDelete,
	ApplicationWebhookEventType.EntitlementUpdate,
] as const;

interface WebhookApplication {
	fetch(): Promise<{
		eventWebhooksURL: string | null;
		eventWebhooksStatus: ApplicationWebhookEventStatus | null;
		eventWebhooksTypes: readonly ApplicationWebhookEventType[] | null;
	}>;
	edit(options: {
		eventWebhooksURL: string;
		eventWebhooksStatus: ApplicationWebhookEventStatus.Enabled;
		eventWebhooksTypes: readonly ApplicationWebhookEventType[];
	}): Promise<unknown>;
}

/**
 * Points Discord's webhook events at this bot's own address, where the collector checks each signature.
 * Discord pings the address while it is saved, so this only answers true once that ping got through.
 */
export async function ensureDiscordWebhookEvents(
	application: WebhookApplication,
	url: string,
	logger: TestifyClient["logger"],
): Promise<boolean> {
	try {
		const app = await application.fetch();
		const types = new Set(app.eventWebhooksTypes ?? []);
		const settled =
			app.eventWebhooksURL === url &&
			app.eventWebhooksStatus === ApplicationWebhookEventStatus.Enabled &&
			types.size === WEBHOOK_EVENT_TYPES.length &&
			WEBHOOK_EVENT_TYPES.every((type) => types.has(type));
		if (!settled) {
			await application.edit({
				eventWebhooksURL: url,
				eventWebhooksStatus: ApplicationWebhookEventStatus.Enabled,
				eventWebhooksTypes: WEBHOOK_EVENT_TYPES,
			});
			logger.info("[SHARDLENS] Eventos de webhook do Discord ligados, contando instalações e remoções.");
		}
		return true;
	} catch (error) {
		logger.warn(
			{ err: toError(error) },
			"[SHARDLENS] Ainda não deu para ligar os eventos de webhook do Discord, então instalações e remoções são contadas só pelo gateway.",
		);
		return false;
	}
}

/** Starts the collector and points the bot at it; null, with a warning, when it cannot start, and the bot carries on. */
export async function startInBotCollector(client: TestifyClient): Promise<LensTarget | null> {
	const { env, logger } = client;

	let port = collectorPort(env.SHARDLENS_PORT);
	if (port === null) {
		logger.warn(
			`[SHARDLENS] SHARDLENS_PORT não é uma porta de ${String(MIN_PORT)} a ${String(MAX_PORT)}, então o coletor usa ${String(COLLECTOR_PORT)}.`,
		);
		port = COLLECTOR_PORT;
	}
	// The collector listens before the website does, so sharing its port would cost the website rather than analytics.
	if ((env.DASHBOARD_ENABLED || env.SITE_ENABLED) && port === env.DASHBOARD_PORT) {
		const moved = port === MAX_PORT ? port - 1 : port + 1;
		logger.warn(
			`[SHARDLENS] A porta ${String(port)} é a do site, então o coletor usa ${String(moved)}. Defina SHARDLENS_PORT para escolher outra.`,
		);
		port = moved;
	}

	let auditKey = env.SHARDLENS_AUDIT_KEY;
	if (auditKey !== undefined && !isCollectorKey(auditKey)) {
		logger.warn(
			"[SHARDLENS] SHARDLENS_AUDIT_KEY não são 32 bytes aleatórios em base64 (openssl rand -base64 32), então quem executou o quê continua desligado.",
		);
		auditKey = undefined;
	}

	let settingsKey = env.SHARDLENS_SETTINGS_KEY;
	if (settingsKey !== undefined && !isCollectorKey(settingsKey)) {
		logger.warn(
			"[SHARDLENS] SHARDLENS_SETTINGS_KEY não são 32 bytes aleatórios em base64 (openssl rand -base64 32), então o coletor mantém a chave guardada no banco.",
		);
		settingsKey = undefined;
	}

	let rawDays = rawRetentionDays(env.SHARDLENS_RAW_RETENTION_DAYS);
	if (rawDays === null) {
		logger.warn(
			`[SHARDLENS] SHARDLENS_RAW_RETENTION_DAYS não é um número inteiro de ${String(MIN_RAW_DAYS)} a ${String(MAX_RAW_DAYS)}, então as configurações das análises decidem por quanto tempo os eventos individuais ficam guardados.`,
		);
		rawDays = undefined;
	}

	const publicKey = await discordPublicKey(env.DISCORD_TOKEN);
	if (publicKey === undefined && env.DISCORD_TOKEN) {
		logger.warn(
			"[SHARDLENS] Não deu para ler a chave pública do Discord deste aplicativo, então os eventos de webhook ficam desligados até a próxima inicialização.",
		);
	}

	try {
		// Loaded only when asked for, so its web server stays out of every other install's memory.
		const { startMongoCollector } = await import("@shardlens/collector/mongodb");
		const collector = await startMongoCollector({
			uri: env.MONGODB_URI,
			appId: env.DISCORD_CLIENT_ID,
			dashboard: { port, host: LOOPBACK },
			...(publicKey === undefined ? {} : { discordPublicKey: publicKey }),
			...(auditKey === undefined ? {} : { mode: "audit" as const, auditKey }),
			...(settingsKey === undefined ? {} : { settingsKey }),
			...(rawDays === undefined ? {} : { rawRetentionDays: rawDays }),
		});

		await listRequiredPermissions(collector, logger);

		// A port another process holds leaves the collector storing events but answering no reads.
		const listening = collector.dashboardUrl !== undefined;
		if (!listening) {
			logger.warn(
				`[SHARDLENS] A porta ${String(port)} está em uso, então as análises são guardadas, mas o console do dono não consegue lê-las até a próxima inicialização. Defina SHARDLENS_PORT com uma porta livre.`,
			);
		}

		return {
			url: listening ? `http://${LOOPBACK}:${String(port)}` : undefined,
			ingestKey: undefined,
			readKey: collector.readKey,
			activityKey: collector.activityKey,
			inBot: { send: collector.fetch, close: () => collector.close() },
		};
	} catch (error) {
		const advice = startAdvice(error);
		logger.warn(
			{ err: toError(error) },
			`[SHARDLENS] O coletor dentro da Kurova não conseguiu iniciar, então as análises ficam desligadas até a próxima inicialização.${advice === null ? "" : ` ${advice}`}`,
		);
		return null;
	}
}
