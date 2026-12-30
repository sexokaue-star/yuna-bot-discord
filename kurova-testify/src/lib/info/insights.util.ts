import { ChannelType, type Guild, type GuildMember, GuildVerificationLevel } from "discord.js";
import { DAY_MS } from "@config/constants";
import { toError } from "@core/errors";
import { type Logger } from "@core/logger";
import { reportStorageFull } from "@core/storageFull";
import { type ServerDay } from "@database/models/insights.schema";
import {
	dayKey,
	readInsightRows,
	recentMoves,
	recordMove,
	saveActivity,
	UnsavedActivity,
	windowStartDay,
} from "@database/repositories/insightsRepository";
import { readerSees } from "@lib/discord/channels.util";
import { activity } from "@lib/info/activity.util";
import { readMemberCounts } from "@lib/info/memberCount.util";
import {
	type InsightDay,
	type InsightsReport,
	type InsightWindow,
	type MemberMove,
	type ServerFacts,
	type VerificationLevel,
} from "@testify/shared";

/** A server's insights: what Discord says about it, and what the bot has counted there. */

/** Writes what has been counted since the last flush; a failed write is kept for the next one. */
export async function flushActivity(logger: Pick<Logger, "debug" | "warn">): Promise<void> {
	const batch = activity.drain();
	if (batch.servers.length === 0) return;

	try {
		await saveActivity(batch);
	} catch (error) {
		activity.restore(error instanceof UnsavedActivity ? error.unsaved : batch);
		if (reportStorageFull(logger, "INSIGHTS", error)) return;
		logger.warn(
			{ err: toError(error) },
			"[INSIGHTS] Não deu para salvar as contagens de atividade. Nova tentativa depois.",
		);
	}
}

/** Records a join or a leave without holding up the welcome or the audit log if the database is slow. */
export function countMove(
	client: { logger: Pick<Logger, "debug"> },
	member: { guild: { id: string }; id: string; user: { username: string } },
	kind: "join" | "leave",
): void {
	recordMove({ guildId: member.guild.id, userId: member.id, username: member.user.username, kind }).catch(
		(error: unknown) => {
			client.logger.debug({ err: toError(error) }, "[INSIGHTS] Não deu para registrar a entrada ou saída de um membro");
		},
	);
}

const VERIFICATION: Record<GuildVerificationLevel, VerificationLevel> = {
	[GuildVerificationLevel.None]: "none",
	[GuildVerificationLevel.Low]: "low",
	[GuildVerificationLevel.Medium]: "medium",
	[GuildVerificationLevel.High]: "high",
	[GuildVerificationLevel.VeryHigh]: "highest",
};

async function serverFacts(guild: Guild): Promise<ServerFacts> {
	const counts = await readMemberCounts(guild);
	const owner =
		guild.members.cache.get(guild.ownerId)?.user ?? (await guild.client.users.fetch(guild.ownerId).catch(() => null));
	const channels = [...guild.channels.cache.values()];
	const count = (...types: ChannelType[]) => channels.filter((channel) => types.includes(channel.type)).length;

	return {
		createdAt: guild.createdAt.toISOString(),
		ownerId: guild.ownerId,
		ownerName: owner?.username ?? null,
		members: counts.total,
		people: counts.people,
		bots: counts.bots,
		textChannels: count(ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum),
		voiceChannels: count(ChannelType.GuildVoice, ChannelType.GuildStageVoice),
		categories: count(ChannelType.GuildCategory),
		// Less the @everyone role, which every server has and nobody counts as one of theirs.
		roles: Math.max(0, guild.roles.cache.size - 1),
		emojis: guild.emojis.cache.size,
		stickers: guild.stickers.cache.size,
		boostTier: guild.premiumTier,
		boosts: guild.premiumSubscriptionCount ?? 0,
		verification: VERIFICATION[guild.verificationLevel],
	};
}

/** Every day of the window, oldest first, so a quiet day shows as zero rather than as a gap. */
export function fillDays(rows: readonly ServerDay[], days: number, now: Date): InsightDay[] {
	const byDay = new Map(rows.map((row) => [row.day, row]));

	return Array.from({ length: days }, (_, index) => {
		const day = dayKey(new Date(now.getTime() - (days - 1 - index) * DAY_MS));
		const row = byDay.get(day);
		return { day, messages: row?.messages ?? 0, joins: row?.joins ?? 0, leaves: row?.leaves ?? 0 };
	});
}

function hoursOf(rows: readonly ServerDay[]): number[] {
	const hours = Array.from({ length: 24 }, () => 0);
	for (const row of rows) {
		for (const [hour, count] of Object.entries(row.hours ?? {})) {
			const index = Number(hour);
			if (Number.isInteger(index) && index >= 0 && index < 24) hours[index] = (hours[index] ?? 0) + count;
		}
	}

	return hours;
}

const SNOWFLAKE = /^\d{17,20}$/;

/** A stored name that is really an ID, or nothing, is no name at all. */
function keptName(username: string, userId: string): string | null {
	return username === "" || username === userId || SNOWFLAKE.test(username) ? null : username;
}

/** One row per person, their most recent move; somebody who rejoins three times is still one recent join. */
export function dedupeMoves<T extends { userId: string; at: Date }>(moves: readonly T[]): T[] {
	const seen = new Set<string>();
	return [...moves]
		.sort((a, b) => b.at.getTime() - a.at.getTime())
		.filter((move) => {
			if (seen.has(move.userId)) return false;
			seen.add(move.userId);
			return true;
		});
}

/** Names for people the cache has lost, asked of Discord once each; null where Discord no longer knows them. */
async function fetchedNames(
	guild: Guild,
	userIds: readonly string[],
): Promise<Map<string, { name: string; avatarUrl: string }>> {
	const missing = [...new Set(userIds)].filter((userId) => !guild.members.cache.has(userId));
	if (missing.length === 0) return new Map();
	// A member the cache merely has not loaded yet comes back with their display name and avatar.
	await guild.members.fetch({ user: missing }).catch(() => null);
	const stillMissing = missing.filter((userId) => !guild.members.cache.has(userId));
	const users = await Promise.all(
		stillMissing.map(async (userId) => [userId, await guild.client.users.fetch(userId).catch(() => null)] as const),
	);
	return new Map(
		users.flatMap(([userId, user]) =>
			user === null ? [] : [[userId, { name: user.username, avatarUrl: user.displayAvatarURL({ size: 64 }) }]],
		),
	);
}

/** A channel the reader cannot see is left off the top channels, as Discord leaves it off their channel list. */
export async function readInsights(
	guild: Guild,
	days: InsightWindow,
	reader: GuildMember | undefined,
	now: Date = new Date(),
): Promise<InsightsReport> {
	const [server, rows, joins, leaves] = await Promise.all([
		serverFacts(guild),
		readInsightRows(guild.id, windowStartDay(days, now)),
		recentMoves(guild.id, "join"),
		recentMoves(guild.id, "leave"),
	]);

	const daily = fillDays(rows.days, days, now);
	const sum = (pick: (day: InsightDay) => number) => daily.reduce((total, day) => total + pick(day), 0);
	const recentJoins = dedupeMoves(joins);
	const recentLeaves = dedupeMoves(leaves);
	const fetched = await fetchedNames(guild, [
		...rows.members.map((row) => row.userId),
		...[...recentJoins, ...recentLeaves]
			.filter((record) => keptName(record.username, record.userId) === null)
			.map((record) => record.userId),
	]);
	const move = (record: { userId: string; username: string; at: Date }): MemberMove => ({
		userId: record.userId,
		name:
			guild.members.cache.get(record.userId)?.displayName ??
			keptName(record.username, record.userId) ??
			fetched.get(record.userId)?.name ??
			null,
		at: record.at.toISOString(),
	});

	return {
		days,
		server,
		countingSince: rows.firstDay,
		totals: {
			messages: sum((day) => day.messages),
			activeMembers: rows.activeMembers,
			joins: sum((day) => day.joins),
			leaves: sum((day) => day.leaves),
		},
		daily,
		hours: hoursOf(rows.days),
		topChannels: rows.channels.flatMap((row) => {
			const channel = guild.channels.cache.get(row.channelId);
			if (channel !== undefined && !readerSees(channel, reader)) return [];
			return [{ channelId: row.channelId, name: channel?.name ?? null, messages: row.messages }];
		}),
		topMembers: rows.members.map((row) => {
			const member = guild.members.cache.get(row.userId);
			const fetchedUser = fetched.get(row.userId);
			return {
				userId: row.userId,
				name: member?.displayName ?? fetchedUser?.name ?? null,
				avatarUrl: member?.displayAvatarURL({ size: 64 }) ?? fetchedUser?.avatarUrl ?? null,
				messages: row.messages,
			};
		}),
		recentJoins: recentJoins.map(move),
		recentLeaves: recentLeaves.map(move),
	};
}
