import { type Guild, type GuildMember, type User } from "discord.js";
import { type Logger } from "@core/logger";
import { latestJoinOf } from "@database/repositories/inviteRepository";
import { addXp, getLevelSettings, getRank, getUserLevel, setLevel } from "@database/repositories/levelRepository";
import { getActiveSoftban, getWarnings } from "@database/repositories/moderationRepository";
import { roleColour } from "@lib/discord/colours.util";
import { toInviteJoin } from "@lib/invites/inviteActions.util";
import { type RewardOutcome } from "@lib/levelling/levelling.types";
import { normaliseSettings } from "@lib/levelling/levelling.util";
import { applyLevelRewards } from "@lib/levelling/levellingActions.util";
import { blockText, moderationProblem, timedOutUntil } from "@lib/moderation/moderationActions.util";
import { memberWarningOf, readWarnLadder } from "@lib/moderation/warnActions.util";
import { type MemberDetail } from "@testify/shared";

/** One member's page on the dashboard: everything it shows, and the level changes made from it. */

/** Everything one member's page shows, in one read; `member` is null once they leave, and every section survives it. */
export async function readMemberDetail(options: {
	guild: Guild;
	userId: string;
	member: GuildMember | null;
	user: User | null;
	moderator: GuildMember | null;
	botId: string | undefined;
}): Promise<MemberDetail> {
	const { guild, userId, member, user, moderator, botId } = options;

	const [level, levelRank, warnings, softban, ladder, joined] = await Promise.all([
		getUserLevel(guild.id, userId),
		getRank(guild.id, userId),
		getWarnings(guild.id, userId),
		getActiveSoftban(guild.id, userId),
		readWarnLadder(guild.id),
		latestJoinOf(guild.id, userId),
	]);

	return {
		userId,
		displayName: member?.displayName ?? user?.displayName ?? warnings?.userTag ?? "Saiu do servidor",
		username: user?.username ?? warnings?.userTag ?? userId,
		avatarUrl: (member ?? user)?.displayAvatarURL({ extension: "png", size: 128 }) ?? null,
		inGuild: member !== null,
		isBot: member?.user.bot ?? false,
		joinedAt: member?.joinedAt?.toISOString() ?? null,
		nickname: member?.nickname ?? null,
		timedOutUntil: timedOutUntil(member),
		roles:
			member === null
				? []
				: [...member.roles.cache.values()]
						.filter((role) => role.id !== guild.id)
						.sort((a, b) => b.position - a.position)
						.map((role) => ({
							id: role.id,
							name: role.name,
							colour: roleColour(role),
						})),
		levels: level === null ? null : { level: level.level, xp: level.xp, rank: levelRank },
		warnings: (warnings?.warnings ?? []).map((entry) => memberWarningOf(entry, ladder.expireAfterDays)).reverse(),
		softban:
			softban === null
				? null
				: {
						reason: softban.reason,
						moderatorId: softban.moderatorId,
						expiresAt: softban.expiresAt.toISOString(),
					},
		invite: joined === null ? null : toInviteJoin(joined),
		// A member who has left cannot be acted on through Discord, and neither can one the caller sits below.
		moderationProblem:
			member === null
				? "Essa pessoa não está mais neste servidor."
				: moderator === null
					? blockText("notMember")
					: moderationProblem(moderator, member, botId),
	};
}

interface LevelChange {
	level: number;
	xp: number;
	rewards: RewardOutcome;
}

/** Sets a level or moves XP, then hands out whatever role rewards the new level earns. */
export async function changeLevel(
	guild: Guild,
	member: GuildMember,
	change: { level?: number; xp?: number },
	logger?: Logger,
): Promise<LevelChange> {
	const record =
		change.level === undefined
			? await addXp(guild.id, member.id, change.xp ?? 0)
			: await setLevel(guild.id, member.id, change.level);

	const config = normaliseSettings(await getLevelSettings(guild.id));

	return { level: record.level, xp: record.xp, rewards: await applyLevelRewards(member, config, record.level, logger) };
}
