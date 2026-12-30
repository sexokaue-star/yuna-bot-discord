import {
	AuditLogEvent,
	type GuildBan,
	type GuildMember,
	type PartialGuildMember,
	type Role,
	type VoiceState,
	SnowflakeUtil,
} from "discord.js";
import { DAY_MS, MINUTE_MS } from "@config/constants";
import { personById, personText } from "@lib/discord/people.util";
import { channelUrl, discordMoment, discordTime, formatNumber } from "@lib/format/format.util";
import { type InviteUsed } from "@lib/invites/inviteTracker.util";
import { type AuditAct, type AuditSource } from "@lib/moderation/auditActs.util";
import { aboutPerson, changed, line, listed, madeAt, moved, roughly } from "@lib/moderation/auditParts.util";
import { type AuditEntry, type AuditLine } from "@lib/moderation/auditPost.util";
import { timedOutUntil } from "@lib/moderation/moderationActions.util";

/** Younger than this when joining is what a raid or somebody dodging a ban looks like. */
const NEW_ACCOUNT_MS = 7 * DAY_MS;

export function memberJoined(member: GuildMember, count: number, using: InviteUsed | null, now: number): AuditEntry {
	const { user } = member;
	const made = SnowflakeUtil.timestampFrom(member.id);
	const invite =
		using === null
			? null
			: using.vanity
				? `O link do próprio servidor, \`${using.code}\``
				: `\`${using.code}\`${using.inviterId === null ? "" : `, criado por ${personById(member.client, using.inviterId)}`}`;

	return {
		event: "memberJoin",
		emoji: "📥",
		title: user.bot ? "Bot adicionado" : "Membro entrou",
		tone: "created",
		lines: [
			...line(user.bot ? "Bot" : "Membro", personText(user)),
			...line("Conta criada", `${discordMoment(made)}${now - made < NEW_ACCOUNT_MS ? " · ⚠️ uma conta nova" : ""}`),
			...line("Número do membro", formatNumber(count)),
			...line("Convite", invite),
		],
		...aboutPerson(user, "here"),
		ids: { User: member.id },
		...(user.bot ? { source: { actions: [AuditLogEvent.BotAdd], targetId: member.id } } : {}),
	};
}

export function memberLeft(member: GuildMember | PartialGuildMember, now: number): AuditEntry {
	const { guild, user } = member;
	const joined = member.joinedTimestamp;
	const roles = rolesOf(member);

	return {
		event: "memberLeave",
		emoji: "📤",
		title: "Membro saiu",
		tone: "left",
		lines: [
			...line(user.bot ? "Bot" : "Membro", personText(user)),
			...(joined === null
				? line("Conta criada", madeAt(member.id))
				: line("Entrou", `${discordMoment(joined)}, ou seja, ficou aqui por ${roughly(now - joined)}`)),
			...listed("Cargos que tinha", roles),
			...line("Membros agora", formatNumber(guild.memberCount)),
		],
		...aboutPerson(user, "gone"),
		ids: { User: member.id },
		source: { actions: [AuditLogEvent.MemberKick, AuditLogEvent.MemberBanAdd], targetId: member.id },
		knowing: (act) =>
			act.action === AuditLogEvent.MemberKick
				? { emoji: "👢", title: "Membro expulso", tone: "moderated", reason: null }
				: {
						emoji: "🔨",
						title: "Membro removido por banimento",
						tone: "moderated",
						reason: null,
						person: { id: member.id, bot: user.bot === true, is: "banned" },
					},
	};
}

function rolesOf(member: GuildMember | PartialGuildMember): string[] {
	return [...member.roles.cache.values()]
		.filter((role) => role.id !== member.guild.id)
		.sort((a, b) => b.position - a.position)
		.map(mentionRole);
}

const mentionRole = (role: Pick<Role, "id">): string => `<@&${role.id}>`;

export function memberChange(before: GuildMember | PartialGuildMember, after: GuildMember): AuditEntry | null {
	if (before.partial) return unseenMemberChange(after);

	const [was, is] = [timedOutUntil(before), timedOutUntil(after)];
	const given = [...after.roles.cache.values()].filter((role) => !before.roles.cache.has(role.id));
	const taken = [...before.roles.cache.values()].filter((role) => !after.roles.cache.has(role.id));
	const ids = (roles: Role[]): string[] => roles.map(({ id }) => id);
	const kinds: Kind[] = [
		{
			...NICKNAME,
			lines: changed({ Nickname: [before.nickname, after.nickname] }),
			changed: { nick: after.nickname },
		},
		{
			...timeoutKind(is),
			lines: timeoutLines(was, is),
			changed: { communication_disabled_until: undefined },
		},
		{
			...ROLES,
			lines: [...listed("Cargos dados", given.map(mentionRole)), ...listed("Cargos retirados", taken.map(mentionRole))],
			changed: { $add: ids(given), $remove: ids(taken) },
		},
		{
			...BOOST,
			lines: changed({ "Impulsionando o servidor": [before.premiumSince !== null, after.premiumSince !== null] }),
		},
	];
	return memberUpdated(
		after,
		kinds.filter(({ lines }) => lines.length > 0),
	);
}

interface Kind extends Pick<AuditEntry, "emoji" | "title" | "tone"> {
	lines: AuditLine[];
	actions: readonly AuditLogEvent[];
	changed?: AuditSource["changed"];
}

const NICKNAME = {
	emoji: "📝",
	title: "Apelido alterado",
	tone: "updated",
	actions: [AuditLogEvent.MemberUpdate],
} as const;

const ROLES = {
	emoji: "🎭",
	title: "Cargos alterados",
	tone: "updated",
	actions: [AuditLogEvent.MemberRoleUpdate],
} as const;

const BOOST = { emoji: "💎", title: "Boost alterado", tone: "updated", actions: [] } as const;

function timeoutKind(until: string | null): Omit<Kind, "lines" | "changed"> {
	return until === null
		? { emoji: "🔈", title: "Silenciamento removido", tone: "restored", actions: [AuditLogEvent.MemberUpdate] }
		: {
				emoji: "🔇",
				title: "Membro silenciado",
				tone: "moderated",
				actions: [AuditLogEvent.MemberUpdate, AuditLogEvent.AutoModerationUserCommunicationDisabled],
			};
}

function timeoutLines(was: string | null, is: string | null): AuditLine[] {
	if (was === is) return [];
	return is === null
		? moved("Silenciado até", was === null ? null : discordTime(new Date(was)), "Removido")
		: line("Silenciado até", discordMoment(new Date(is)));
}

function memberUpdated(member: GuildMember, kinds: Kind[]): AuditEntry | null {
	if (kinds.length === 0) return null;
	const actions = [...new Set(kinds.flatMap((kind) => kind.actions))];

	return {
		event: "memberUpdate",
		...told(member, kinds),
		...aboutPerson(member.user, "here"),
		ids: { User: member.id },
		...(actions.length === 0 ? {} : { source: { actions, targetId: member.id, changed: changedIn(kinds) } }),
	};
}

const changedIn = (kinds: Kind[]): Record<string, unknown> =>
	Object.assign({}, ...kinds.map((kind) => kind.changed)) as Record<string, unknown>;

function told(member: GuildMember, kinds: Kind[]): Pick<AuditEntry, "emoji" | "title" | "tone" | "lines"> {
	const [first] = kinds;
	const { emoji, title, tone } =
		first !== undefined && kinds.length === 1
			? first
			: { emoji: "👤", title: "Membro atualizado", tone: first?.tone ?? "updated" };

	return {
		emoji,
		title,
		tone,
		lines: [...line("Membro", personText(member.user)), ...kinds.flatMap(({ lines }) => lines)],
	};
}

/**
 * The bot had not seen them before, so only Discord's own entry can say what changed. Without one it was nothing this
 * log is about, such as a new avatar, except a boost, which Discord writes no entry for.
 */
function unseenMemberChange(after: GuildMember): AuditEntry {
	const boosted = (after.premiumSinceTimestamp ?? 0) > Date.now() - MINUTE_MS;
	const boost: Kind[] = boosted ? [{ ...BOOST, lines: changed({ "Impulsionando o servidor": [false, true] }) }] : [];
	return {
		event: "memberUpdate",
		...told(after, boost),
		...(boosted ? {} : { needsAct: true }),
		...aboutPerson(after.user, "here"),
		ids: { User: after.id },
		source: {
			actions: [AuditLogEvent.MemberUpdate, AuditLogEvent.MemberRoleUpdate],
			targetId: after.id,
			// Only an entry that leaves them as they are now, or another change made a moment later would be told twice.
			changed: {
				nick: after.nickname,
				communication_disabled_until: undefined,
				$add: [...after.roles.cache.keys()],
				$remove: [...after.guild.roles.cache.keys()].filter((id) => !after.roles.cache.has(id)),
			},
		},
		knowing: (act) => told(after, [...kindsIn(act), ...boost]),
	};
}

function kindsIn({ changes }: AuditAct): Kind[] {
	const roles = (key: string): string[] => {
		const value = changes[key]?.new;
		return Array.isArray(value) ? (value as Pick<Role, "id">[]).map(mentionRole) : [];
	};
	const { nick, communication_disabled_until: timeout } = changes;
	const typed = (value: unknown): string | null => (typeof value === "string" ? value : null);
	const [was, is] = [typed(timeout?.old), typed(timeout?.new)];

	const kinds: Kind[] = [
		{ ...NICKNAME, lines: nick === undefined ? [] : changed({ Nickname: [typed(nick.old), typed(nick.new)] }) },
		{ ...timeoutKind(is), lines: timeoutLines(was, is) },
		{ ...ROLES, lines: [...listed("Cargos dados", roles("$add")), ...listed("Cargos retirados", roles("$remove"))] },
	];
	return kinds.filter(({ lines }) => lines.length > 0);
}

export function memberBanned({ user, reason }: GuildBan): AuditEntry {
	return {
		event: "banAdd",
		emoji: "🔨",
		title: "Membro banido",
		tone: "moderated",
		lines: [...line("Membro", personText(user)), ...line("Conta criada", madeAt(user.id))],
		...(reason === undefined ? {} : { reason }),
		...aboutPerson(user, "banned"),
		screen: "/bans",
		ids: { User: user.id },
		source: { actions: [AuditLogEvent.MemberBanAdd], targetId: user.id },
		knowing: () => ({ reason: null }),
	};
}

export function memberUnbanned({ user }: GuildBan): AuditEntry {
	return {
		event: "banRemove",
		emoji: "🕊️",
		title: "Membro desbanido",
		tone: "restored",
		lines: [...line("Membro", personText(user)), ...line("Conta criada", madeAt(user.id))],
		...aboutPerson(user, "gone"),
		screen: "/bans",
		ids: { User: user.id },
		source: { actions: [AuditLogEvent.MemberBanRemove], targetId: user.id },
	};
}

const JOINED_VOICE = { emoji: "🔊", title: "Entrou na voz", tone: "created" } as const;
const LEFT_VOICE = { emoji: "🔈", title: "Saiu da voz", tone: "left" } as const;
const MOVED_VOICE = { emoji: "🔀", title: "Mudou de canal de voz", tone: "updated" } as const;

export function voiceChange(before: VoiceState, after: VoiceState): AuditEntry | null {
	const user = after.member?.user ?? before.member?.user;
	if (before.channelId === after.channelId || user?.bot === true) return null;
	const [from, to] = [before.channelId, after.channelId];
	const mention = (channelId: string): string => `<#${channelId}>`;
	const company = (after.channel ?? before.channel)?.members.filter(({ id }) => id !== after.id).size ?? 0;
	const seen = from === null ? to : (to ?? from);

	return {
		event: "voiceUpdate",
		...(from === null ? JOINED_VOICE : to === null ? LEFT_VOICE : MOVED_VOICE),
		lines: [
			...line("Membro", user === undefined ? personById(after.client, after.id) : personText(user)),
			...(from === null || to === null
				? line("Canal", seen === null ? null : mention(seen))
				: moved("Canal", mention(from), mention(to))),
			...line("Outros nele agora", formatNumber(company)),
		],
		...(user === undefined ? {} : aboutPerson(user, "here")),
		ids: { User: after.id },
		...(seen === null ? {} : { jump: { label: "Ir para o canal", url: channelUrl(after.guild.id, seen) } }),
	};
}
