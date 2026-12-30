import { AuditLogEvent, type Guild } from "discord.js";
import { DAY_MS, MINUTE_MS } from "@config/constants";
import { type DashboardAudit } from "@database/models/dashboardAudit.schema";
import { type AuditAudience, auditsSince } from "@database/repositories/dashboardAuditRepository";
import { TimedCache } from "@lib/infra/timedCache.util";
import { canReadAuditLog } from "@lib/moderation/auditActs.util";
import {
	CHANGE_LIMITS,
	type ChangeKind,
	changeMatches,
	type ChangesQuery,
	type ChangeVerb,
	type ServerChange,
	type ServerChangesPage,
	restoreOf,
} from "@testify/shared";

/** One list of a server's changes, from the dashboard's own records and from Discord's audit log. */

/** Reading fourteen days of a busy audit log is five requests, so one read serves every search for a minute. */
const DISCORD_CACHE_MS = MINUTE_MS;
const PAGE_SIZE = 100;

/** The parts of a discord.js audit entry this module reads, so a test needs no Discord objects to build one. */
export interface AuditEntryLike {
	id: string;
	action: AuditLogEvent;
	actionType: string;
	targetType: string;
	target: unknown;
	executorId: string | null;
	executor: { username?: string | null } | null;
	reason: string | null;
	createdTimestamp: number;
	changes: readonly { key: string; old?: unknown; new?: unknown }[];
}

const KINDS: Record<string, ChangeKind> = {
	Guild: "server",
	Channel: "channel",
	StageInstance: "channel",
	Role: "role",
	User: "member",
	Invite: "invite",
	Webhook: "webhook",
	Emoji: "emoji",
	Sticker: "sticker",
	Message: "message",
	Integration: "integration",
	GuildScheduledEvent: "event",
	Thread: "thread",
	AutoModeration: "automod",
};

const SPECIFIC: Partial<Record<AuditLogEvent, ChangeVerb>> = {
	[AuditLogEvent.MemberKick]: "kicked",
	[AuditLogEvent.MemberBanAdd]: "banned",
	[AuditLogEvent.MemberBanRemove]: "unbanned",
	[AuditLogEvent.MemberRoleUpdate]: "rolesChanged",
	[AuditLogEvent.MemberMove]: "moved",
	[AuditLogEvent.MemberDisconnect]: "disconnected",
	[AuditLogEvent.MemberPrune]: "pruned",
	[AuditLogEvent.MessagePin]: "pinned",
	[AuditLogEvent.MessageUnpin]: "unpinned",
	[AuditLogEvent.BotAdd]: "botAdded",
};

const GENERIC: Record<string, ChangeVerb> = { Create: "created", Update: "updated", Delete: "deleted" };

function verbOf(entry: AuditEntryLike): ChangeVerb {
	const specific = SPECIFIC[entry.action];
	if (specific !== undefined) return specific;

	// A timeout arrives as an ordinary member update whose change sets the end of the timeout.
	const timeout = entry.changes.find((change) => change.key === "communication_disabled_until");
	if (entry.action === AuditLogEvent.MemberUpdate && timeout?.new !== undefined) {
		return "timedOut";
	}

	return GENERIC[entry.actionType] ?? "other";
}

/** The name the thing had, read from the live object first and from the change record once it is deleted. */
function targetName(entry: AuditEntryLike): string | null {
	const target = entry.target;
	if (typeof target === "object" && target !== null) {
		for (const field of ["name", "username", "code"] as const) {
			const value = (target as Record<string, unknown>)[field];
			if (typeof value === "string" && value !== "") return value;
		}
	}

	const renamed = entry.changes.find((change) => change.key === "name");
	const name = renamed?.new ?? renamed?.old;
	return typeof name === "string" && name !== "" ? name : null;
}

export function discordChange(entry: AuditEntryLike): ServerChange {
	return {
		id: entry.id,
		source: "discord",
		at: new Date(entry.createdTimestamp).toISOString(),
		actorId: entry.executorId,
		actorTag: entry.executor?.username ?? entry.executorId ?? "Discord",
		kind: KINDS[entry.targetType] ?? "other",
		verb: verbOf(entry),
		summary: null,
		target: targetName(entry),
		reason: entry.reason,
		restore: null,
	};
}

interface RecordedAction {
	kind: ChangeKind;
	verb: ChangeVerb;
	target: string | null;
}

/** The actions Discord also writes to its own audit log, worded as the bot records them in English or Portuguese. */
const RECORDED: readonly (readonly [RegExp, ChangeKind, ChangeVerb])[] = [
	[/^(?:Kicked|Expulsou) (.+)$/, "member", "kicked"],
	[/^(?:Banned|Baniu) (.+)$/, "member", "banned"],
	[/^(?:Unbanned|Desbaniu) (.+)$/, "member", "unbanned"],
	[/^(?:Timed out|Silenciou) (.+)$/, "member", "timedOut"],
	[/^Changed (.+)[’']s roles$/, "member", "rolesChanged"],
	[/^Lifted (.+)[’']s timeout$/, "member", "updated"],
	[/^Cleared (.+)[’']s nickname$/, "member", "updated"],
	[/^Renamed (?!the bot to )(.+)$/, "member", "updated"],
	[/^Added the AutoMod rule (.+)$/, "automod", "created"],
	[/^(?:Enabled|Disabled) the AutoMod rule (.+)$/, "automod", "updated"],
	[/^Removed the AutoMod rule (.+)$/, "automod", "deleted"],
	[/^(?:Locked|Unlocked) #(.+)$/, "channel", "updated"],
	[/^Set slowmode in #(.+)$/, "channel", "updated"],
];

function recordedOf(summary: string | null): RecordedAction | null {
	if (summary === null) return null;
	// Channel tools record a lock and a slowmode as one line of parts; either part names the channel.
	for (const part of [summary, ...summary.split(", ")]) {
		for (const [pattern, kind, verb] of RECORDED) {
			const target = pattern.exec(part)?.[1]?.trim();
			// A bulk action names how many, not who, so it cannot be matched to one Discord entry.
			if (target !== undefined && target !== "" && !/^\d+ members?$/.test(target)) return { kind, verb, target };
		}
	}
	return null;
}

const ACTION_KINDS: Record<string, Pick<RecordedAction, "kind" | "verb">> = {
	"member.kick": { kind: "member", verb: "kicked" },
	"member.ban": { kind: "member", verb: "banned" },
	"member.unban": { kind: "member", verb: "unbanned" },
	"member.timeout": { kind: "member", verb: "timedOut" },
	"member.timeout.lift": { kind: "member", verb: "updated" },
	"member.nickname": { kind: "member", verb: "updated" },
	"member.roles": { kind: "member", verb: "rolesChanged" },
	"automod.create": { kind: "automod", verb: "created" },
	"automod.update": { kind: "automod", verb: "updated" },
	"automod.delete": { kind: "automod", verb: "deleted" },
	"channel.tools": { kind: "channel", verb: "updated" },
};

export function dashboardChange(record: DashboardAudit & { _id?: { toString(): string } }): ServerChange {
	const recorded = recordedOf(record.summary);
	const action = ACTION_KINDS[record.action];
	return {
		id: record._id?.toString() ?? `${record.at.toISOString()}-${record.action}`,
		source: record.source === "command" ? "command" : "dashboard",
		at: record.at.toISOString(),
		actorId: record.actorId,
		actorTag: record.actorTag,
		kind: action?.kind ?? recorded?.kind ?? "settings",
		verb: action?.verb ?? recorded?.verb ?? "updated",
		summary: record.summary,
		target: recorded?.target ?? null,
		reason: null,
		restore: restoreOf(record.action, record.before, record.after),
	};
}

/** How far apart the bot's record and Discord's entry for one action can land and still be that one action. */
const DUPLICATE_WINDOW_MS = 2 * MINUTE_MS;

/**
 * One action the bot took for somebody is written twice: by the bot, naming the person who asked, and by Discord,
 * naming the bot as executor. The bot's record is the one kept, with Discord's reason when it has one.
 */
export function dedupeChanges(all: ServerChange[], botId: string | null = null): ServerChange[] {
	const discord = all.filter((change) => change.source === "discord");
	if (discord.length === 0) return all;
	const used = new Set<string>();
	const enriched = new Map<ServerChange, ServerChange>();

	for (const change of all) {
		if (change.source === "discord" || change.actorId === null) continue;
		const recorded =
			change.target !== null && change.target !== ""
				? { kind: change.kind, verb: change.verb, target: change.target }
				: recordedOf(change.summary);
		const recordedTarget = recorded?.target;
		if (recorded === null || recordedTarget === null || recordedTarget === undefined) continue;
		const target = recordedTarget.replace(/^#/, "").toLowerCase();
		const at = Date.parse(change.at);
		let nearest: ServerChange | null = null;
		let nearestGap = Number.POSITIVE_INFINITY;
		for (const entry of discord) {
			if (used.has(entry.id) || entry.target === null || entry.target === "") continue;
			if (entry.kind !== recorded.kind || entry.verb !== recorded.verb) continue;
			if (entry.target.replace(/^#/, "").toLowerCase() !== target) continue;
			// The same person acting in Discord, or the bot acting for the person the bot's record names.
			if (entry.actorId !== change.actorId && (botId === null || entry.actorId !== botId)) continue;
			const gap = Math.abs(Date.parse(entry.at) - at);
			if (gap <= DUPLICATE_WINDOW_MS && gap < nearestGap) {
				nearest = entry;
				nearestGap = gap;
			}
		}
		if (nearest !== null) {
			used.add(nearest.id);
			if (change.reason === null && nearest.reason !== null) {
				enriched.set(change, { ...change, reason: nearest.reason });
			}
		}
	}

	if (used.size === 0) return all;
	return all
		.filter((change) => change.source !== "discord" || !used.has(change.id))
		.map((change) => enriched.get(change) ?? change);
}

interface DiscordRead {
	changes: ServerChange[];
	readable: boolean;
	truncated: boolean;
}

type AuditReader = (before: string | undefined) => Promise<AuditEntryLike[]>;

/** Pages back through the audit log until it passes the window or reaches the cap. */
export async function readAuditWindow(read: AuditReader, since: number): Promise<Omit<DiscordRead, "readable">> {
	const changes: ServerChange[] = [];
	let before: string | undefined;

	while (changes.length < CHANGE_LIMITS.maxDiscordEntries) {
		const entries = await read(before);
		for (const entry of entries) {
			if (entry.createdTimestamp < since) return { changes, truncated: false };
			changes.push(discordChange(entry));
		}
		if (entries.length < PAGE_SIZE) return { changes, truncated: false };
		before = entries.at(-1)?.id;
	}

	return { changes, truncated: true };
}

/** Few, because one server's month can be hundreds of entries. */
const discordCache = new TimedCache<DiscordRead>(DISCORD_CACHE_MS, 20);

async function discordChanges(guild: Guild, now: number): Promise<DiscordRead> {
	if (!canReadAuditLog(guild)) return { changes: [], readable: false, truncated: false };

	const read = async (before: string | undefined): Promise<AuditEntryLike[]> => {
		const logs = await guild.fetchAuditLogs({ limit: PAGE_SIZE, ...(before === undefined ? {} : { before }) });
		return [...logs.entries.values()];
	};
	return discordCache.get(guild.id, async () => ({
		...(await readAuditWindow(read, now - CHANGE_LIMITS.maxDays * DAY_MS)),
		readable: true,
	}));
}

/** Newest first, filtered to the window, source and search, and paged. */
export function pageChanges(
	all: ServerChange[],
	query: ChangesQuery,
	now: number,
	botId: string | null = null,
): Pick<ServerChangesPage, "items" | "total" | "page" | "perPage"> {
	const since = now - query.days * DAY_MS;
	const inWindow = all.filter((change) => Date.parse(change.at) >= since);
	// Only a list holding both records can hold the same action twice; a Discord-only list keeps Discord's entry.
	const matching = (query.source === "all" ? dedupeChanges(inWindow, botId) : inWindow)
		.filter((change) => query.source === "all" || change.source === query.source)
		.filter((change) => query.q === undefined || changeMatches(change, query.q))
		.sort((a, b) => b.at.localeCompare(a.at));

	const perPage = CHANGE_LIMITS.perPage;
	const pages = Math.max(1, Math.ceil(matching.length / perPage));
	const page = Math.min(query.page, pages);

	return { items: matching.slice((page - 1) * perPage, page * perPage), total: matching.length, page, perPage };
}

/** What the person reading may see, as Discord would decide it for them. */
interface ChangesReader extends AuditAudience {
	/** Discord shows its audit log only to View Audit Log. */
	auditLog: boolean;
}

const UNREAD: DiscordRead = { changes: [], readable: true, truncated: false };

export async function readServerChanges(
	guild: Guild,
	query: ChangesQuery,
	reader: ChangesReader,
	now = Date.now(),
): Promise<ServerChangesPage> {
	const since = new Date(now - CHANGE_LIMITS.maxDays * DAY_MS);
	const botOnly = query.source === "dashboard" || query.source === "command";
	const askDiscord = !botOnly && reader.auditLog;
	const [records, discord] = await Promise.all([
		query.source === "discord" ? Promise.resolve([]) : auditsSince(guild.id, since, undefined, reader),
		askDiscord ? discordChanges(guild, now) : Promise.resolve(UNREAD),
	]);

	return {
		...pageChanges([...records.map(dashboardChange), ...discord.changes], query, now, guild.client.user.id),
		discordReadable: discord.readable,
		discordWithheld: !botOnly && !reader.auditLog,
		moderationWithheld: query.source !== "discord" && !reader.moderation,
		truncated: discord.truncated,
	};
}
