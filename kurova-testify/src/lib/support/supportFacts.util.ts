import { PermissionsBitField } from "discord.js";
import { AFK, DAY_MS, HOUR_MS, LEVELLING, MINUTE_MS, TICKET } from "@config/constants";
import { instanceConfig } from "@config/instance";
import { ANSWER_EVERY_MS } from "@lib/autoResponders/autoResponders.util";
import { formatDurationLong, formatNumber, permissionNames } from "@lib/format/format.util";
import { POLL_LIMITS } from "@lib/polls/polls.constants";
import { REMINDER_LIMITS } from "@lib/reminders/reminders.constants";
import { SCHEDULE_TIMING } from "@lib/scheduledMessages/scheduledMessages.constants";
import { MAKE_PAUSE_MS } from "@lib/tempVoice/tempVoice.constants";
import {
	AUTO_RESPONDER_LIMITS,
	BIRTHDAY_LIMITS,
	DIRECTORY_LIMITS,
	GIVEAWAY_LIMITS,
	HONEYPOT_LIMITS,
	INVITE_PERMISSIONS,
	LEVEL_LIMITS,
	RAID_LIMITS,
	ROLE_MENU_LIMITS,
	SCHEDULE_LIMITS,
	SETTINGS_LIMITS,
	STARBOARD_LIMITS,
	STICKY_LIMITS,
	TEMP_VOICE_LIMITS,
	TRANSCRIPT_LIMITS,
	WELCOME_LIMITS,
} from "@testify/shared";

/** Every number an article quotes, read from the code, so an article cannot state a limit the bot no longer has. */
const FACTS: Readonly<Record<string, string>> = {
	// Read when an article is filled, because the host's config is loaded after this module is.
	get "prefix.default"(): string {
		return instanceConfig().defaultPrefix;
	},
	"prefix.maxLength": formatNumber(SETTINGS_LIMITS.maxPrefix),
	"invite.permissions": permissionNames(new PermissionsBitField(BigInt(INVITE_PERMISSIONS)).toArray()).join(", "),

	"levelling.xpMin": formatNumber(LEVELLING.xpPerMessageMin),
	"levelling.xpMax": formatNumber(LEVELLING.xpPerMessageMax),
	"levelling.xpCooldown": formatDurationLong(LEVELLING.messageCooldownMs),
	"levelling.xpForLevel1": formatNumber(LEVELLING.xpForLevel(1)),
	"levelling.xpForLevel5": formatNumber(LEVELLING.xpForLevel(5)),
	"levelling.xpForLevel10": formatNumber(LEVELLING.xpForLevel(10)),
	"levelling.maxBoosts": formatNumber(LEVEL_LIMITS.maxBoosts),
	"levelling.maxMultiplier": formatNumber(LEVEL_LIMITS.maxMultiplier),
	"levelling.maxRewards": formatNumber(LEVEL_LIMITS.maxRewards),
	"levelling.maxRewardLevel": formatNumber(LEVEL_LIMITS.maxRewardLevel),
	"levelling.maxIgnoredChannels": formatNumber(LEVEL_LIMITS.maxIgnoredChannels),
	"levelling.maxIgnoredRoles": formatNumber(LEVEL_LIMITS.maxIgnoredRoles),

	"welcome.maxMessage": formatNumber(WELCOME_LIMITS.maxMessage),
	"welcome.maxBackgroundMb": `${String(WELCOME_LIMITS.maxBackgroundBytes / (1024 * 1024))} MB`,

	"sticky.minCap": formatNumber(STICKY_LIMITS.minCap),
	"sticky.maxCap": formatNumber(STICKY_LIMITS.maxCap),
	"sticky.maxPerServer": formatNumber(STICKY_LIMITS.maxPerGuild),

	"giveaway.maxWinners": formatNumber(GIVEAWAY_LIMITS.maxWinners),
	"giveaway.minDuration": formatDurationLong(GIVEAWAY_LIMITS.minDurationMs),
	"giveaway.maxDuration": formatDurationLong(GIVEAWAY_LIMITS.maxDurationMs),

	"reminder.min": formatDurationLong(REMINDER_LIMITS.minMs),
	"reminder.max": formatDurationLong(REMINDER_LIMITS.maxMs),
	"reminder.maxActive": formatNumber(REMINDER_LIMITS.maxActive),

	"roleMenu.maxPerServer": formatNumber(ROLE_MENU_LIMITS.maxPerGuild),
	"roleMenu.maxRoles": formatNumber(ROLE_MENU_LIMITS.maxRoles),

	"starboard.minStars": formatNumber(STARBOARD_LIMITS.minThreshold),
	"starboard.maxStars": formatNumber(STARBOARD_LIMITS.maxThreshold),
	"starboard.defaultStars": formatNumber(STARBOARD_LIMITS.defaultThreshold),

	"tempVoice.maxPeople": formatNumber(TEMP_VOICE_LIMITS.maxUserLimit),
	"tempVoice.makePause": formatDurationLong(MAKE_PAUSE_MS),

	"ticket.closeDelay": formatDurationLong(TICKET.closeDelayMs),
	"ticket.transcriptKeep": formatDurationLong(TRANSCRIPT_LIMITS.keepDays * DAY_MS),

	"poll.minAnswers": formatNumber(POLL_LIMITS.minAnswers),
	"poll.maxAnswers": formatNumber(POLL_LIMITS.maxAnswers),
	"poll.defaultDuration": formatDurationLong(POLL_LIMITS.defaultHours * HOUR_MS),
	"poll.maxDuration": formatDurationLong(POLL_LIMITS.maxHours * HOUR_MS),

	"afk.maxNote": formatNumber(AFK.maxNote),
	"afk.keep": formatDurationLong(AFK.keepDays * DAY_MS),
	"afk.noticeEvery": formatDurationLong(AFK.noticeEveryMs),

	"autoResponder.maxPerServer": formatNumber(AUTO_RESPONDER_LIMITS.maxPerGuild),
	"autoResponder.pause": formatDurationLong(ANSWER_EVERY_MS),

	"schedule.maxPerServer": formatNumber(SCHEDULE_LIMITS.maxPerGuild),
	"schedule.lateBy": formatDurationLong(SCHEDULE_TIMING.lateByMs),
	"schedule.maxAhead": formatDurationLong(SCHEDULE_LIMITS.maxAheadDays * DAY_MS),

	"birthday.maxMessage": formatNumber(BIRTHDAY_LIMITS.maxMessage),

	"raid.maxAccountAge": formatDurationLong(RAID_LIMITS.maxAccountAgeMinutes * MINUTE_MS),
	"raid.alertEvery": formatDurationLong(RAID_LIMITS.alertEveryMinutes * MINUTE_MS),

	"honeypot.inviteLasts": formatDurationLong(HONEYPOT_LIMITS.inviteDays * DAY_MS),

	"directory.maxBatch": formatNumber(DIRECTORY_LIMITS.maxBatch),
};

const FACT = /\{fact:([a-zA-Z0-9.]+)\}/g;

export function unknownFacts(text: string): string[] {
	return [...text.matchAll(FACT)].map((match) => match[1] ?? "").filter((key) => FACTS[key] === undefined);
}

export function fillFacts(text: string): string {
	return text.replace(FACT, (whole, key: string) => FACTS[key] ?? whole);
}
