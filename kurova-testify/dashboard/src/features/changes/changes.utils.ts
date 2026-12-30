import { type ChangeKind, type ChangeSource, type ChangeVerb, type ChangeWindow } from "@testify/shared";
import { type TFunction } from "i18next";
import { type BadgeTone } from "@/components/primitives";
import { type TranslationKey } from "@/i18n";

export const KIND_LABELS: Record<ChangeKind, TranslationKey> = {
	settings: "changes.kindSettings",
	server: "changes.kindServer",
	channel: "changes.kindChannel",
	role: "changes.kindRole",
	member: "changes.kindMember",
	invite: "changes.kindInvite",
	webhook: "changes.kindWebhook",
	emoji: "changes.kindEmoji",
	sticker: "changes.kindSticker",
	message: "changes.kindMessage",
	integration: "changes.kindIntegration",
	event: "changes.kindEvent",
	thread: "changes.kindThread",
	automod: "changes.kindAutomod",
	other: "changes.kindOther",
};

export const VERB_LABELS: Record<ChangeVerb, TranslationKey> = {
	created: "changes.verbCreated",
	updated: "changes.verbUpdated",
	deleted: "changes.verbDeleted",
	kicked: "changes.verbKicked",
	banned: "changes.verbBanned",
	unbanned: "changes.verbUnbanned",
	timedOut: "changes.verbTimedOut",
	rolesChanged: "changes.verbRolesChanged",
	moved: "changes.verbMoved",
	disconnected: "changes.verbDisconnected",
	pruned: "changes.verbPruned",
	pinned: "changes.verbPinned",
	unpinned: "changes.verbUnpinned",
	botAdded: "changes.verbBotAdded",
	other: "changes.verbOther",
};

export const SOURCE_LABELS: Record<ChangeSource, TranslationKey> = {
	all: "changes.sourceAll",
	dashboard: "changes.sourceDashboard",
	command: "changes.sourceCommand",
	discord: "changes.sourceDiscord",
};

export const WHERE_LABELS: Record<Exclude<ChangeSource, "all">, TranslationKey> = {
	dashboard: "changes.onDashboard",
	command: "changes.withCommand",
	discord: "changes.inDiscord",
};

export const WINDOW_LABELS: Record<ChangeWindow, TranslationKey> = {
	1: "changes.window1",
	3: "changes.window3",
	7: "changes.window7",
	14: "changes.window14",
};

export function verbTone(verb: ChangeVerb): BadgeTone {
	switch (verb) {
		case "deleted":
		case "kicked":
		case "banned":
		case "pruned":
			return "danger";
		case "timedOut":
		case "disconnected":
			return "warning";
		case "created":
		case "unbanned":
		case "botAdded":
			return "success";
		case "updated":
		case "rolesChanged":
		case "moved":
		case "pinned":
		case "unpinned":
		case "other":
			return "muted";
	}
}

/**
 * A bot-recorded summary is a sentence the server wrote in English (dashboard) or Portuguese (commands), so the
 * feed words the known ones again in the reader's language. Anything unrecognised is shown as recorded, rather
 * than guessed at: a name, prize or title inside a known pattern is kept exactly as it was.
 */

const THINGS: Record<string, TranslationKey> = {
	levelling: "changes.thing.levelling",
	níveis: "changes.thing.levelling",
	welcomes: "changes.thing.welcomes",
	"welcome messages": "changes.thing.welcomes",
	"mensagens de boas-vindas": "changes.thing.welcomes",
	goodbyes: "changes.thing.goodbyes",
	"mensagens de despedida": "changes.thing.goodbyes",
	"birthday posts": "changes.thing.birthdayPosts",
	"postagens de aniversário": "changes.thing.birthdayPosts",
	"the starboard": "changes.thing.starboard",
	starboard: "changes.thing.starboard",
	"quadro de estrelas": "changes.thing.starboard",
	"the idea board": "changes.thing.ideaBoard",
	"mural de ideias": "changes.thing.ideaBoard",
	"join to create": "changes.thing.joinToCreate",
	"entrar para criar": "changes.thing.joinToCreate",
	"raid protection": "changes.thing.raidProtection",
	"proteção contra raid": "changes.thing.raidProtection",
	"the honeypot": "changes.thing.honeypot",
	honeypot: "changes.thing.honeypot",
	"the music system": "changes.thing.musicSystem",
	"sistema de música": "changes.thing.musicSystem",
	"treasure drops": "changes.thing.treasureDrops",
	"drops de tesouro": "changes.thing.treasureDrops",
	"the treasure": "changes.thing.treasure",
	treasure: "changes.thing.treasure",
	tesouro: "changes.thing.treasure",
	"the lottery": "changes.thing.lottery",
	lottery: "changes.thing.lottery",
	loteria: "changes.thing.lottery",
	"prefix commands": "changes.thing.prefixCommands",
	"comandos de prefixo": "changes.thing.prefixCommands",
	"link filtering": "changes.thing.linkFiltering",
	"filtro de links": "changes.thing.linkFiltering",
	counting: "changes.thing.counting",
	contagem: "changes.thing.counting",
	"audit logging": "changes.thing.auditLogging",
	"the ticket system": "changes.thing.ticketSystem",
	"mod mail": "changes.thing.modMail",
	"invite tracking": "changes.thing.inviteTracking",
	"ban appeals": "changes.thing.banAppeals",
	verification: "changes.thing.verification",
	verificação: "changes.thing.verification",
	"the casino": "changes.thing.casino",
	casino: "changes.thing.casino",
	cassino: "changes.thing.casino",
	"moderation cases": "changes.thing.moderationCases",
	"casos de moderação": "changes.thing.moderationCases",
	"cargos ao entrar": "changes.thing.autoRoles",
	"canais de contagem de membros": "changes.thing.voiceStatChannels",
	"the greeting": "changes.thing.greeting",
	"the goodbye": "changes.thing.goodbye",
	"the birthday message": "changes.thing.birthdayMessage",
	"the welcome channel": "changes.thing.welcomeChannel",
	"the announcement channel": "changes.thing.announcementChannel",
	"the verification channel": "changes.thing.verificationChannel",
	"the verified role": "changes.thing.verifiedRole",
	"the join-to-create lobby": "changes.thing.lobby",
	"the voice channel limit": "changes.thing.voiceChannelLimit",
	"the log channel": "changes.thing.logChannel",
	"the trap channel": "changes.thing.trapChannel",
	"raid alerts": "changes.thing.raidAlerts",
	"the spike alert": "changes.thing.spikeAlert",
	"the minimum account age": "changes.thing.minimumAccountAge",
	"the counting channel": "changes.thing.countingChannel",
	wallet: "changes.thing.wallet",
	bank: "changes.thing.bank",
	embed: "changes.thing.embed",
	container: "changes.thing.container",
	text: "changes.thing.plainMessage",
	"mensagem simples": "changes.thing.plainMessage",
	card: "changes.thing.card",
	Roleta: "changes.thing.roulette",
	Blackjack: "changes.thing.blackjack",
	"Caça-níqueis": "changes.thing.slots",
	"Hi-Lo": "changes.thing.hilo",
	"Cara ou coroa": "changes.thing.coinflip",
	Dados: "changes.thing.dice",
	"a mensagem de boas-vindas": "changes.thing.testGreeting",
	"a mensagem de despedida": "changes.thing.testGoodbye",
	"a mensagem de aniversário": "changes.thing.testBirthday",
	"um anúncio": "changes.thing.testAnnouncement",
	"uma mensagem": "changes.thing.testPlain",
	accepted: "changes.thing.statusAccepted",
	declined: "changes.thing.statusDeclined",
	open: "changes.thing.statusOpen",
	"the levelling settings": "changes.thing.levellingSettings",
	"the casino settings": "changes.thing.casinoSettings",
	"the counting settings": "changes.thing.countingSettings",
};

const FIELDS: Record<string, TranslationKey> = {
	canal: "changes.field.channel",
	channelId: "changes.field.channel",
	mensagem: "changes.field.message",
	message: "changes.field.message",
	estilo: "changes.field.style",
	style: "changes.field.style",
	anúncios: "changes.field.announcements",
	announce: "changes.field.announcements",
	"acúmulo de recompensas": "changes.field.rewardStacking",
	stackRewards: "changes.field.rewardStacking",
	"canal de subida de nível": "changes.field.levelUpChannel",
	levelUpChannelId: "changes.field.levelUpChannel",
	"estrelas necessárias": "changes.field.threshold",
	threshold: "changes.field.threshold",
	"estrela própria": "changes.field.ownStar",
	selfStar: "changes.field.ownStar",
	"sala de espera": "changes.field.lobby",
	lobbyChannelId: "changes.field.lobby",
	categoria: "changes.field.category",
	categoryId: "changes.field.category",
	"nome do canal": "changes.field.channelName",
	nameTemplate: "changes.field.channelName",
	"pessoas por canal": "changes.field.peoplePerChannel",
	userLimit: "changes.field.peoplePerChannel",
	"canal de alerta": "changes.field.alertChannel",
	alertChannelId: "changes.field.alertChannel",
	"cargo mencionado": "changes.field.pingRole",
	pingRoleId: "changes.field.pingRole",
	"idade mínima da conta": "changes.field.minAccountAge",
	minAccountAgeMinutes: "changes.field.minAccountAge",
	"entradas para um pico": "changes.field.spikeJoins",
	spikeJoins: "changes.field.spikeJoins",
	"minutos para um pico": "changes.field.spikeMinutes",
	spikeMinutes: "changes.field.spikeMinutes",
	"permissão que deixa postar lá": "changes.field.exemptPermission",
	exemptPermission: "changes.field.exemptPermission",
	"mensagens apagadas": "changes.field.cleanup",
	cleanupHours: "changes.field.cleanup",
	aviso: "changes.field.warning",
	"canal de registro": "changes.field.logChannel",
	logChannelId: "changes.field.logChannel",
	cargo: "changes.field.role",
	roleId: "changes.field.role",
	cargos: "changes.field.roles",
	roleIds: "changes.field.roles",
	"cargos de DJ": "changes.field.djRoles",
	djRoleIds: "changes.field.djRoles",
	"mínimo de mensagens": "changes.field.minMessages",
	minMessages: "changes.field.minMessages",
	"máximo de mensagens": "changes.field.maxMessages",
	maxMessages: "changes.field.maxMessages",
	"menor drop": "changes.field.minAmount",
	minAmount: "changes.field.minAmount",
	"maior drop": "changes.field.maxAmount",
	maxAmount: "changes.field.maxAmount",
	"tempo de espera": "changes.field.cooldown",
	cooldownMs: "changes.field.cooldown",
	"preço do bilhete": "changes.field.entryFee",
	entryFee: "changes.field.entryFee",
	"bolo inicial": "changes.field.basePrizePool",
	basePrizePool: "changes.field.basePrizePool",
	ganhadores: "changes.field.maxWinners",
	maxWinners: "changes.field.maxWinners",
	"agenda do sorteio": "changes.field.frequency",
	frequency: "changes.field.frequency",
	"canal de anúncio": "changes.field.announcementChannel",
	announcementChannelId: "changes.field.announcementChannel",
	prefixo: "changes.field.prefix",
	prefix: "changes.field.prefix",
	"permissão de exceção": "changes.field.bypassPermission",
	bypassPermission: "changes.field.bypassPermission",
	meta: "changes.field.maxCount",
	maxCount: "changes.field.maxCount",
	"canal de membros": "changes.field.memberChannel",
	memberChannelId: "changes.field.memberChannel",
	"canal de bots": "changes.field.botChannel",
	botChannelId: "changes.field.botChannel",
};

const EXACT: Record<string, TranslationKey> = {
	"Announcing level-ups": "changes.summary.announcingLevelUps",
	"Silenced level-ups": "changes.summary.silencedLevelUps",
	"Rewards stack": "changes.summary.rewardsStack",
	"Only the highest reward is kept": "changes.summary.highestRewardOnly",
	"Announcing where they were talking": "changes.summary.announcingWhereTalking",
	"Own stars count": "changes.summary.ownStarsCount",
	"Own stars do not count": "changes.summary.ownStarsDontCount",
	"Reset the count": "changes.summary.resetCount",
	"Changed the economy and XP rates": "changes.summary.economyRatesChanged",
	"Paused the bot": "changes.summary.botPaused",
	"Resumed the bot": "changes.summary.botResumed",
	"Shut the bot down from the dashboard": "changes.summary.botShutDown",
	"Cleared the bot's nickname": "changes.summary.botNicknameCleared",
	"Deleted an auto-responder": "changes.summary.autoResponderDeleted",
	"Deleted a scheduled message": "changes.summary.scheduledDeleted",
	"Removed the bot statistics message": "changes.summary.botStatsRemoved",
	"Posted the ticket panel": "changes.summary.ticketPanelPosted",
	"Changed the ticket settings": "changes.summary.ticketSettingsChanged",
	"Closed a ticket": "changes.summary.ticketClosed",
	"Deleted a ticket transcript": "changes.summary.transcriptDeleted",
	"Ended the lottery and cleared the pot": "changes.summary.lotteryEnded",
	"Reset the treasure settings to their defaults": "changes.summary.treasureReset",
	"Cleared the levelling configuration": "changes.summary.levellingCleared",
	"Changed the voice stat channels": "changes.summary.voiceStatsChanged",
	"Stopped posting moderation cases": "changes.summary.casesStopped",
	"Turned every command back on": "changes.summary.commandsBackOn",
	"Turned every command back on everywhere": "changes.summary.commandsBackOnEverywhere",
	"Lifted a softban early": "changes.summary.softbanLifted",
	"Edited a warning's reason": "changes.summary.warningReasonEdited",
	"Removed a warning": "changes.summary.warningRemoved",
	"Cleared the warning punishments": "changes.summary.warningPunishmentsCleared",
	"Changed the warning punishments": "changes.summary.warningPunishmentsChanged",
	"Made a join-to-create lobby": "changes.summary.lobbyMade",
	"Posted the honeypot's warning again": "changes.summary.honeypotWarningPosted",
	"Sent the queued analytics to Shardlens": "changes.summary.analyticsSent",
	"Cleared the logs of the run going now": "changes.summary.logsClearedCurrent",
	"Deleted the logs of a past run": "changes.summary.logsDeletedPast",
	"Changed which roles may use the music system": "changes.summary.musicRolesChanged",
	"Changed who may post in the trap": "changes.summary.trapPostersChanged",
	"Changed how much a catch deletes": "changes.summary.trapCleanupChanged",
	"Reworded the honeypot's warning": "changes.summary.honeypotWarningReworded",
	"Took the trap channel away": "changes.summary.trapChannelRemoved",
	"Changed who a raid alert pings": "changes.summary.raidPingChanged",
	"Changed which channel each log goes to": "changes.summary.logChannelsChanged",
	"Edited what the panel says": "changes.summary.panelTextEdited",
	"Posted the verification panel": "changes.summary.verificationPanelPosted",
	"Renamed new voice channels": "changes.summary.newVoiceRenamed",
	"Moved where new voice channels go": "changes.summary.newVoiceMoved",
	"Changed the casino's bet limits": "changes.summary.casinoBetLimitsChanged",
};

function thing(name: string, t: TFunction): string | null {
	const key = THINGS[name.trim()] ?? THINGS[name.trim().toLowerCase()];
	return key === undefined ? null : t(key);
}

function fields(list: string, t: TFunction): string | null {
	const names = list
		.replace(/ e /g, ", ")
		.split(", ")
		.map((name) => name.trim());
	const worded = names.map((name) => {
		const key = FIELDS[name];
		return key === undefined ? null : t(key);
	});
	return worded.some((word) => word === null) ? null : worded.join(t("common.listSeparator"));
}

type Rule = readonly [RegExp, (match: RegExpMatchArray, t: TFunction, also: boolean) => string | null];

const withThing =
	(key: TranslationKey) =>
	(match: RegExpMatchArray, t: TFunction): string | null => {
		const named = thing(match[1] ?? "", t);
		return named === null ? null : t(key, { thing: named });
	};

const withName =
	(key: TranslationKey) =>
	(match: RegExpMatchArray, t: TFunction): string =>
		t(key, { name: match[1] ?? "" });

const withCount =
	(key: TranslationKey) =>
	(match: RegExpMatchArray, t: TFunction): string =>
		t(key, { count: Number(match[1]) });

const SWITCH: Record<string, TranslationKey> = {
	Ativou: "changes.summary.turnedOn",
	Desativou: "changes.summary.turnedOff",
	Congelou: "changes.summary.froze",
	Descongelou: "changes.summary.unfroze",
};

const RULES: Rule[] = [
	[
		/^(Ativou|Desativou|Congelou|Descongelou) (.+), alterou (.+) \((.+)\)$/,
		(match, t) => {
			const first = thing(match[2] ?? "", t);
			const named = fields(match[3] ?? "", t);
			const of = thing(match[4] ?? "", t);
			const key = SWITCH[match[1] ?? ""];
			if (first === null || named === null || of === null || key === undefined) return null;
			return `${t(key, { thing: first })}, ${t("changes.summary.alsoChangedFields", { fields: named, thing: of })}`;
		},
	],
	[
		/^([Aa])lterou (.+) \((.+)\)$/,
		(match, t, also) => {
			const named = fields(match[2] ?? "", t);
			const of = thing(match[3] ?? "", t);
			if (named === null || of === null) return null;
			const key = also || match[1] === "a" ? "changes.summary.alsoChangedFields" : "changes.summary.changedFields";
			return t(key, { fields: named, thing: of });
		},
	],
	[
		/^Changed the (lottery|treasure) (.+)$/,
		(match, t, also) => {
			const named = fields(match[2] ?? "", t);
			const of = thing(match[1] ?? "", t);
			if (named === null || of === null) return null;
			const key = also ? "changes.summary.alsoChangedFields" : "changes.summary.changedFields";
			return t(key, { fields: named, thing: of });
		},
	],
	[
		/^Turned (.+) (on|off) from the setup checklist$/,
		(match, t) => {
			const named = thing(match[1] ?? "", t);
			return named === null || match[2] !== "on" ? null : t("changes.summary.turnedOnSetup", { thing: named });
		},
	],
	[
		/^Turned (.+) (on|off)$/,
		(match, t) => {
			const named = thing(match[1] ?? "", t);
			if (named === null) return null;
			return t(match[2] === "on" ? "changes.summary.turnedOn" : "changes.summary.turnedOff", { thing: named });
		},
	],
	[
		/^(Ativou|Desativou|Congelou|Descongelou) (.+)$/,
		(match, t) => {
			const named = thing(match[2] ?? "", t);
			const key = SWITCH[match[1] ?? ""];
			return named === null || key === undefined ? null : t(key, { thing: named });
		},
	],
	[/^(?:Froze|Congelou) (.+)$/, withThing("changes.summary.froze")],
	[/^(?:Unfroze|Descongelou) (.+)$/, withThing("changes.summary.unfroze")],
	[
		/^Gave (.+) access to (\d+) screens?$/,
		(m, t) => t("changes.summary.accessGiven", { name: m[1], count: Number(m[2]) }),
	],
	[
		/^Changed (.+)[’']s access to (\d+) screens?$/,
		(m, t) => t("changes.summary.accessChanged", { name: m[1], count: Number(m[2]) }),
	],
	[/^Took away (.+)[’']s access$/, withName("changes.summary.accessRemoved")],
	[/^Blacklisted (.+)$/, withName("changes.summary.blacklistedName")],
	[/^Removed (.+) from the blacklist$/, withName("changes.summary.blacklistRemovedName")],
	[/^Added the AutoMod rule (.+)$/, withName("changes.summary.automodAdded")],
	[/^Enabled the AutoMod rule (.+)$/, withName("changes.summary.automodEnabled")],
	[/^Disabled the AutoMod rule (.+)$/, withName("changes.summary.automodDisabled")],
	[/^Removed the AutoMod rule (.+)$/, withName("changes.summary.automodRemoved")],
	[/^Auto-responder for (.+)$/, withName("changes.summary.autoResponderFor")],
	[/^Edited the auto-responder for (.+)$/, withName("changes.summary.autoResponderEdited")],
	[/^Started a giveaway for (.+)$/, withName("changes.summary.giveawayStarted")],
	[/^Ended giveaway (.+)$/, withName("changes.summary.giveawayEnded")],
	[/^Rerolled giveaway (.+)$/, withName("changes.summary.giveawayRerolled")],
	[/^Deleted giveaway (.+)$/, withName("changes.summary.giveawayDeleted")],
	[/^Made the role menu (.+)$/, withName("changes.summary.roleMenuMade")],
	[/^Changed the role menu (.+)$/, withName("changes.summary.roleMenuChanged")],
	[/^Posted the role menu (.+)$/, withName("changes.summary.roleMenuPosted")],
	[/^Deleted the role menu (.+)$/, withName("changes.summary.roleMenuDeleted")],
	[/^Put (.+) on sale in the shop$/, withName("changes.summary.shopPut")],
	[/^Took (.+) off sale in the shop$/, withName("changes.summary.shopTook")],
	[/^Posted the notification "(.+)"$/, withName("changes.summary.notificationPosted")],
	[/^Changed the notification "(.+)"$/, withName("changes.summary.notificationChanged")],
	[/^Removed the notification "(.+)"$/, withName("changes.summary.notificationRemoved")],
	[/^Told everybody again about "(.+)"$/, withName("changes.summary.notificationAgain")],
	[
		/^Marked idea #(\d+) as (.+)$/,
		(match, t) => {
			const status = thing(match[2] ?? "", t);
			return status === null ? null : t("changes.summary.ideaMarked", { value: match[1], name: status });
		},
	],
	[/^Deleted idea #(\d+)$/, (m, t) => t("changes.summary.ideaDeleted", { value: m[1] })],
	[/^Ran \/(.+) from the dashboard$/, withName("changes.summary.ranCommand")],
	[/^Renamed the bot to (.+)$/, withName("changes.summary.botRenamed")],
	[/^Left (.+)$/, withName("changes.summary.leftServer")],
	[/^Set the music sources to (.+)$/, withName("changes.summary.musicSourcesSet")],
	[/^Replied as the bot to a direct message from (.+)$/, withName("changes.summary.dmReplied")],
	[/^Changed the prefix to (.+)$/, (m, t) => t("changes.summary.prefixChanged", { value: m[1] })],
	[
		/^Changed the prefix settings \(default is (.+)\)$/,
		(m, t) => t("changes.summary.prefixSettingsDefault", { value: m[1] }),
	],
	[/^Only (.+) may post links$/, withName("changes.summary.linksOnly")],
	[/^Counting up to (\d+)$/, (m, t) => t("changes.summary.countingUpTo", { value: m[1] })],
	[/^Starboard needs (\d+) stars?$/, withCount("changes.summary.starboardNeeds")],
	[/^Now giving (\d+) roles? on join$/, withCount("changes.summary.rolesOnJoin")],
	[/^Set (\d+) boost roles?$/, withCount("changes.summary.boostRolesSet")],
	[/^Set (\d+) role rewards?$/, withCount("changes.summary.roleRewardsSet")],
	[
		/^Ignoring (\d+) channels? and (\d+) roles?$/,
		(m, t) => t("changes.summary.ignoringChannelsRoles", { count: Number(m[1]), other: Number(m[2]) }),
	],
	[/^Cleared (\d+) warnings?$/, withCount("changes.summary.warningsCleared")],
	[/^Switched off (\d+) commands? in this server$/, withCount("changes.summary.commandsOffHere")],
	[/^Switched off (\d+) commands? everywhere$/, withCount("changes.summary.commandsOffEverywhere")],
	[/^Now logging (\d+) events?$/, withCount("changes.summary.nowLogging")],
	[
		/^Sent an audit log test, which reached (\d+) of (\d+) channels$/,
		(m, t) => t("changes.summary.auditTestReached", { value: m[1], other: m[2] }),
	],
	[/^Gave (.+) (\S+) XP$/, (m, t) => t("changes.summary.xpGiven", { name: m[1], value: m[2] })],
	[/^Set (.+) to level (\d+)$/, (m, t) => t("changes.summary.levelSet", { name: m[1], value: m[2] })],
	[
		/^(Added|Took) (\S+) (?:to|from) (.+)[’']s (wallet|bank)$/,
		(match, t) => {
			const purse = thing(match[4] ?? "", t);
			if (purse === null) return null;
			const key = match[1] === "Added" ? "changes.summary.moneyAdded" : "changes.summary.moneyTook";
			return t(key, { value: match[2], name: match[3], thing: purse });
		},
	],
	[
		/^Gave (.+) to (\d+) members?$/,
		(m, t) => t("changes.summary.roleGivenMembers", { name: m[1], count: Number(m[2]) }),
	],
	[
		/^Took (.+) from (\d+) members?$/,
		(m, t) => t("changes.summary.roleTookMembers", { name: m[1], count: Number(m[2]) }),
	],
	[/^Timed out (\d+) members?$/, withCount("changes.summary.membersTimedOut")],
	[/^Kicked (\d+) members?$/, withCount("changes.summary.membersKicked")],
	[/^Banned (\d+) members?$/, withCount("changes.summary.membersBanned")],
	[/^Locked #(.+)$/, withName("changes.summary.channelLocked")],
	[/^Unlocked #(.+)$/, withName("changes.summary.channelUnlocked")],
	[/^Set slowmode in #(.+)$/, withName("changes.summary.slowmodeSet")],
	[/^Posted an announcement in #(.+)$/, withName("changes.summary.announcementPosted")],
	[
		/^Posted an announcement pinging @(\S+) in #(.+)$/,
		(m, t) => t("changes.summary.announcementPinging", { value: m[1], name: m[2] }),
	],
	[/^Posted the bot statistics message in (<#\d+>)$/, withName("changes.summary.botStatsPosted")],
	[/^Scheduled a message in (<#\d+>)$/, withName("changes.summary.scheduledCreated")],
	[/^Edited a scheduled message in (<#\d+>)$/, withName("changes.summary.scheduledEdited")],
	[/^(?:Sticky message|Mensagem fixa) in (<#\d+>)$/, withName("changes.summary.stickyPosted")],
	[/^Removed the sticky in (<#\d+>)$/, withName("changes.summary.stickyRemoved")],
	[/^Moderation cases posted in (<#\d+>)$/, withName("changes.summary.casesPosted")],
	[/^Greeting sent as an? (.+)$/, withThing("changes.summary.greetingStyle")],
	[/^Despedida enviada como (.+)$/, withThing("changes.summary.goodbyeStyle")],
	[/^Sent themselves a test of (.+)$/, withThing("changes.summary.testSent")],
	[/^Changed (.+)[’']s roles$/, withName("changes.summary.rolesChangedName")],
	[/^Lifted (.+)[’']s timeout$/, withName("changes.summary.timeoutLiftedName")],
	[/^Cleared (.+)[’']s nickname$/, withName("changes.summary.nicknameClearedName")],
	[/^Accepted (.+)[’']s ban appeal$/, withName("changes.summary.appealAcceptedName")],
	[/^Refused (.+)[’']s ban appeal$/, withName("changes.summary.appealRefusedName")],
	[/^Closed (.+)[’']s mod mail$/, withName("changes.summary.modMailClosedName")],
	[/^(?:Banned|Baniu) (.+)$/, withName("changes.summary.bannedName")],
	[/^(?:Kicked|Expulsou) (.+)$/, withName("changes.summary.kickedName")],
	[/^(?:Timed out|Silenciou) (.+)$/, withName("changes.summary.timedOutName")],
	[/^(?:Unbanned|Desbaniu) (.+)$/, withName("changes.summary.unbannedName")],
	[/^(?:Warned|Advertiu) (.+)$/, withName("changes.summary.warnedName")],
	[/^(?:Renamed|Renomeou) (.+)$/, withName("changes.summary.renamedName")],
	[/^(?:Changed|Alterou) (.+)$/, withThing("changes.summary.changedThing")],
	[/^(?:Edited|Editou) (.+)$/, withThing("changes.summary.editedThing")],
	[/^(?:Moved|Moveu) (.+)$/, withThing("changes.summary.movedThing")],
	[/^(?:Posted|Postou) (.+)$/, withThing("changes.summary.postedThing")],
	[/^(?:Deleted|Apagou) (.+)$/, withThing("changes.summary.deletedThing")],
	[/^(?:Removed|Removeu) (.+)$/, withThing("changes.summary.removedThing")],
	[/^(?:Cleared|Limpou) (.+)$/, withThing("changes.summary.clearedThing")],
	[/^(?:Closed|Fechou) (.+)$/, withThing("changes.summary.closedThing")],
	[/^(?:Opened|Abriu) (.+)$/, withThing("changes.summary.openedThing")],
];

function worded(summary: string, t: TFunction, also: boolean): string | null {
	const exact = EXACT[summary];
	if (exact !== undefined) return t(exact);
	for (const [pattern, rule] of RULES) {
		const match = pattern.exec(summary);
		if (match !== null) {
			const result = rule(match, t, also);
			if (result !== null) return result;
		}
	}
	return null;
}

/** The summary in the reader's language when it is one the bot is known to write; otherwise as recorded. */
export function localiseSummary(summary: string, t: TFunction): string {
	const whole = worded(summary, t, false);
	if (whole !== null) return whole;

	// Several settings saved together are recorded as one line of parts, each worded on its own.
	for (let at = summary.indexOf(", "); at !== -1; at = summary.indexOf(", ", at + 2)) {
		const left = worded(summary.slice(0, at), t, false);
		if (left === null) continue;
		const right = localiseSummary(summary.slice(at + 2), t);
		if (right !== summary.slice(at + 2)) return `${left}, ${right}`;
	}
	return summary;
}
