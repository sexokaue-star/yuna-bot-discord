import {
	AuditLogEvent,
	ChannelType,
	type Guild,
	type GuildChannel,
	GuildDefaultMessageNotifications,
	type GuildEmoji,
	GuildExplicitContentFilter,
	GuildMFALevel,
	GuildVerificationLevel,
	type Invite,
	type NonThreadGuildBasedChannel,
	type PermissionOverwrites,
	PermissionFlagsBits,
	PermissionsBitField,
	type PermissionsString,
	type Role,
	type ThreadChannel,
} from "discord.js";
import { permissionName } from "@core/language";
import { SECOND_MS } from "@config/constants";
import { roleColour } from "@lib/discord/colours.util";
import { personById } from "@lib/discord/people.util";
import { channelUrl, discordMoment, formatDurationLong, formatNumber, oneLine } from "@lib/format/format.util";
import { changed, line, listed, madeAt, moved, named } from "@lib/moderation/auditParts.util";
import { type AuditEntry, type AuditLine } from "@lib/moderation/auditPost.util";

const CHANNEL_KINDS: Partial<Record<ChannelType, string>> = {
	[ChannelType.GuildText]: "Canal de texto",
	[ChannelType.GuildAnnouncement]: "Canal de anúncios",
	[ChannelType.GuildVoice]: "Canal de voz",
	[ChannelType.GuildStageVoice]: "Canal de palco",
	[ChannelType.GuildForum]: "Fórum",
	[ChannelType.GuildMedia]: "Canal de mídia",
	[ChannelType.GuildCategory]: "Categoria",
	[ChannelType.PublicThread]: "Tópico público",
	[ChannelType.PrivateThread]: "Tópico privado",
	[ChannelType.AnnouncementThread]: "Tópico de anúncio",
};

const TOPIC_LENGTH = 300;
const MOST_OVERWRITES = 8;
const MOST_PERMISSIONS = 10;

/** Discord's names for what each line reports, by which its audit entry for the change is found. */
const CHANNEL_KEYS = {
	Name: ["name"],
	Kind: ["type"],
	Topic: ["topic"],
	Category: ["parent_id"],
	"Modo lento": ["rate_limit_per_user"],
	"Restrito por idade": ["nsfw"],
	"Limite de membros": ["user_limit"],
	"Qualidade do som": ["bitrate"],
	Archived: ["archived"],
	Locked: ["locked"],
};

const ROLE_KEYS = {
	Name: ["name"],
	Colour: ["color", "colors"],
	"Mostrado separadamente": ["hoist"],
	"Qualquer um pode mencionar": ["mentionable"],
	Icon: ["icon_hash", "unicode_emoji"],
	"Agora pode": ["permissions"],
	"Não pode mais": ["permissions"],
};

const SERVER_KEYS = {
	Name: ["name"],
	Description: ["description"],
	"Nível de verificação": ["verification_level"],
	"Imagens verificadas quanto a": ["explicit_content_filter"],
	"Moderadores precisam de verificação em duas etapas": ["mfa_level"],
	"Notifica toda mensagem": ["default_message_notifications"],
	"Link de convite personalizado": ["vanity_url_code"],
	Owner: ["owner_id"],
	"Mensagens do sistema em": ["system_channel_id"],
	"Regras em": ["rules_channel_id"],
	"Canal de ausência": ["afk_channel_id"],
	Icon: ["icon_hash"],
	Banner: ["banner_hash"],
	"Fundo do convite": ["splash_hash"],
};

function changedKeys(lines: AuditLine[], keys: Record<string, string[]>, name: string): Record<string, unknown> {
	const named = lines.flatMap(({ label }) => keys[label] ?? []);
	return Object.fromEntries(named.map((key) => [key, key === "name" ? name : undefined]));
}

const kindOf = (channel: { type: ChannelType }): string => CHANNEL_KINDS[channel.type] ?? "Canal";

function topicOf(channel: object): string | null {
	return "topic" in channel && typeof channel.topic === "string" ? channel.topic : null;
}

const restricted = (channel: object): boolean => "nsfw" in channel && channel.nsfw === true;

function numberOf(channel: object, key: "userLimit" | "bitrate" | "rateLimitPerUser"): number {
	return key in channel ? Number((channel as Record<typeof key, unknown>)[key] ?? 0) : 0;
}

/** Discord stores no limit as 0. */
function memberLimit(channel: object): number | null {
	const limit = numberOf(channel, "userLimit");
	return limit === 0 ? null : limit;
}

function slowMode(channel: object): string {
	const seconds = numberOf(channel, "rateLimitPerUser");
	return seconds === 0 ? "Desligado" : formatDurationLong(seconds * SECOND_MS);
}

function isPrivate(channel: GuildChannel | NonThreadGuildBasedChannel): boolean {
	return channel.permissionOverwrites.cache.get(channel.guild.id)?.deny.has(PermissionFlagsBits.ViewChannel) === true;
}

function channelLines(channel: GuildChannel | NonThreadGuildBasedChannel): AuditLine[] {
	const topic = topicOf(channel);
	return [
		...line("Tipo", kindOf(channel)),
		...line("Categoria", channel.parent === null ? null : named(channel.parent.name)),
		...line("Tópico", topic === null || topic === "" ? null : oneLine(topic, TOPIC_LENGTH)),
		...line("Privado", isPrivate(channel) ? "Sim" : null),
		...line("Restrito por idade", restricted(channel) ? "Sim" : null),
	];
}

export function channelCreated(channel: NonThreadGuildBasedChannel): AuditEntry {
	return {
		event: "channelCreate",
		emoji: "💬",
		title: channel.type === ChannelType.GuildCategory ? "Categoria criada" : "Canal criado",
		tone: "created",
		lines: [...line("Canal", `<#${channel.id}> (${named(channel.name)})`), ...channelLines(channel)],
		ids: { Channel: channel.id },
		...channelLinks(channel),
		source: { actions: [AuditLogEvent.ChannelCreate], targetId: channel.id },
	};
}

/** Discord has nothing to open for a category. */
function channelLinks(channel: NonThreadGuildBasedChannel): Pick<AuditEntry, "jump" | "screen"> {
	if (channel.type === ChannelType.GuildCategory) return {};
	return {
		jump: { label: "Ir para o canal", url: channelUrl(channel.guild.id, channel.id) },
		screen: `/channels/${channel.id}`,
	};
}

export function channelDeleted(channel: GuildChannel): AuditEntry {
	return {
		event: "channelDelete",
		emoji: "💬",
		title: channel.type === ChannelType.GuildCategory ? "Categoria apagada" : "Canal apagado",
		tone: "deleted",
		lines: [...line("Canal", named(channel.name)), ...channelLines(channel), ...line("Criado", madeAt(channel.id))],
		ids: { Channel: channel.id },
		screen: "/changes",
		source: { actions: [AuditLogEvent.ChannelDelete], targetId: channel.id },
	};
}

const OVERWRITES = [
	AuditLogEvent.ChannelOverwriteCreate,
	AuditLogEvent.ChannelOverwriteUpdate,
	AuditLogEvent.ChannelOverwriteDelete,
];

export function channelChange(
	before: NonThreadGuildBasedChannel,
	after: NonThreadGuildBasedChannel,
): AuditEntry | null {
	const kbps = (channel: object): string => `${String(numberOf(channel, "bitrate") / 1_000)} kbps`;
	const settings = changed({
		Name: [before.name, after.name],
		Kind: [kindOf(before), kindOf(after)],
		Topic: [topicOf(before), topicOf(after)],
		Category: [before.parent?.name, after.parent?.name],
		"Modo lento": [slowMode(before), slowMode(after)],
		"Restrito por idade": [restricted(before), restricted(after)],
		"Limite de membros": [memberLimit(before), memberLimit(after)],
		"Qualidade do som": [kbps(before), kbps(after)],
	});
	const permissions = permissionLines(before, after);
	if (settings.length + permissions.length === 0) return null;

	return {
		event: "channelUpdate",
		emoji: "💬",
		title: settings.length === 0 ? "Permissões do canal alteradas" : "Canal atualizado",
		tone: "updated",
		lines: [...line("Canal", `<#${after.id}> (${named(after.name)})`), ...settings, ...permissions],
		ids: { Channel: after.id },
		...channelLinks(after),
		source: {
			actions: [
				...(settings.length === 0 ? [] : [AuditLogEvent.ChannelUpdate]),
				...(permissions.length === 0 ? [] : OVERWRITES),
			],
			targetId: after.id,
			changed: { ...changedKeys(settings, CHANNEL_KEYS, after.name), overwrite: overwritten(before, after) },
		},
	};
}

function permissionLines(before: NonThreadGuildBasedChannel, after: NonThreadGuildBasedChannel): AuditLine[] {
	const old = before.permissionOverwrites.cache;
	const now = after.permissionOverwrites.cache;
	const lines = overwritten(before, after).flatMap((id) => {
		const states = [
			{ label: "✅", names: gained(old.get(id), now.get(id), "allow") },
			{ label: "❌", names: gained(old.get(id), now.get(id), "deny") },
			{ label: "↩️", names: reset(old.get(id), now.get(id)) },
		].filter(({ names }) => names.length > 0);
		if (states.length === 0) return [];

		const who =
			id === after.guild.id
				? "@everyone"
				: after.guild.roles.cache.has(id)
					? `<@&${id}>`
					: personById(after.client, id);
		return line("Permissões", `${who} ${states.map(({ label, names }) => `${label} ${inWords(names)}`).join(" ")}`);
	});

	const more = lines.length - MOST_OVERWRITES;
	return more > 0 ? [...lines.slice(0, MOST_OVERWRITES), ...line("Permissões", `e para mais ${String(more)}`)] : lines;
}

type Overwrite = PermissionOverwrites | undefined;

function overwritten(before: NonThreadGuildBasedChannel, after: NonThreadGuildBasedChannel): string[] {
	const [old, now] = [before.permissionOverwrites.cache, after.permissionOverwrites.cache];
	const same = (id: string): boolean =>
		old.get(id)?.allow.bitfield === now.get(id)?.allow.bitfield &&
		old.get(id)?.deny.bitfield === now.get(id)?.deny.bitfield;
	return [...new Set([...old.keys(), ...now.keys()])].filter((id) => !same(id));
}

function gained(before: Overwrite, after: Overwrite, side: "allow" | "deny"): PermissionsString[] {
	return (after?.[side].toArray() ?? []).filter((name) => before?.[side].has(name, false) !== true);
}

/** Back to whatever the role or the category says. */
function reset(before: Overwrite, after: Overwrite): PermissionsString[] {
	const set = (overwrite: Overwrite): bigint => (overwrite?.allow.bitfield ?? 0n) | (overwrite?.deny.bitfield ?? 0n);
	return new PermissionsBitField(set(before) & ~set(after)).toArray();
}

function inWords(names: PermissionsString[]): string {
	const more = names.length - MOST_PERMISSIONS;
	return `${names
		.slice(0, MOST_PERMISSIONS)
		.map((flag) => permissionName("pt", flag))
		.join(", ")}${more > 0 ? ` e mais ${String(more)}` : ""}`;
}

export function threadEntry(thread: ThreadChannel, happened: "created" | "deleted"): AuditEntry {
	const made = happened === "created";
	// Typed as always there, and null for a thread the bot has only been told part of.
	const starter = thread.ownerId as string | null;
	return {
		event: "threadUpdate",
		emoji: "🧵",
		title: `Tópico ${made ? "criado" : "apagado"}`,
		tone: happened,
		lines: [
			...line("Tópico", made ? `<#${thread.id}> (${named(thread.name)})` : named(thread.name)),
			...line("Em", thread.parentId === null ? null : `<#${thread.parentId}>`),
			...line("Tipo", kindOf(thread)),
			...line("Iniciado por", starter === null ? null : personById(thread.client, starter)),
			...(made ? [] : line("Criado", madeAt(thread.id))),
			...(made || thread.totalMessageSent === null
				? []
				: line("Mensagens enviadas nele", formatNumber(thread.totalMessageSent))),
		],
		ids: { Thread: thread.id, ...(starter === null ? {} : { User: starter }) },
		...(made ? { jump: { label: "Ir para o tópico", url: channelUrl(thread.guild.id, thread.id) } } : {}),
		...(made ? {} : { source: { actions: [AuditLogEvent.ThreadDelete], targetId: thread.id } }),
	};
}

export function threadChange(before: ThreadChannel, after: ThreadChannel): AuditEntry | null {
	const changes = changed({
		Name: [before.name, after.name],
		Archived: [before.archived === true, after.archived === true],
		Locked: [before.locked === true, after.locked === true],
		"Modo lento": [slowMode(before), slowMode(after)],
	});
	const [only, another] = changes;
	if (only === undefined) return null;
	const title =
		another === undefined && only.label === "Arquivado"
			? after.archived === true
				? "Tópico arquivado"
				: "Tópico reaberto"
			: "Tópico atualizado";

	return {
		event: "threadUpdate",
		emoji: "🧵",
		title,
		tone: "updated",
		lines: [
			...line("Tópico", `<#${after.id}> (${named(after.name)})`),
			...line("Em", after.parentId === null ? null : `<#${after.parentId}>`),
			...changes,
		],
		ids: { Thread: after.id },
		jump: { label: "Ir para o tópico", url: channelUrl(after.guild.id, after.id) },
		source: {
			actions: [AuditLogEvent.ThreadUpdate],
			targetId: after.id,
			changed: changedKeys(changes, CHANNEL_KEYS, after.name),
		},
	};
}

function permissionNames(role: Role): string[] {
	return role.permissions.has(PermissionFlagsBits.Administrator)
		? ["Tudo, como administrador"]
		: role.permissions.toArray().map((flag) => permissionName("pt", flag));
}

function roleLines(role: Role): AuditLine[] {
	const names = permissionNames(role);
	return [
		...line("Cor", roleColour(role)),
		...line("Mostrado separadamente", role.hoist ? "Sim" : null),
		...line("Qualquer um pode mencionar", role.mentionable ? "Sim" : null),
		...line("Pertence a", role.tags?.botId === undefined ? null : personById(role.client, role.tags.botId)),
		...listed("Permissões", names.length === 0 ? ["Nenhuma própria"] : names),
	];
}

const roleLook = (role: Role): Pick<AuditEntry, "thumbnail"> => {
	const url = role.iconURL();
	return url === null ? {} : { thumbnail: { url, alt: `O ícone do cargo ${role.name}` } };
};

export function roleCreated(role: Role): AuditEntry {
	return {
		event: "roleCreate",
		emoji: "🏷️",
		title: "Cargo criado",
		tone: "created",
		lines: [...line("Cargo", `<@&${role.id}> (${named(role.name)})`), ...roleLines(role)],
		...roleLook(role),
		ids: { Role: role.id },
		screen: `/roles/${role.id}`,
		source: { actions: [AuditLogEvent.RoleCreate], targetId: role.id },
	};
}

export function roleDeleted(role: Role): AuditEntry {
	const holders = role.members.size;
	return {
		event: "roleDelete",
		emoji: "🏷️",
		title: "Cargo apagado",
		tone: "deleted",
		lines: [
			...line("Cargo", named(role.name)),
			// Only the members the bot has seen are counted, so it is a floor rather than a total.
			...line("Quem tem", holders === 0 ? null : `Pelo menos ${formatNumber(holders)}`),
			...roleLines(role),
			...line("Criado", madeAt(role.id)),
		],
		ids: { Role: role.id },
		screen: "/changes",
		source: { actions: [AuditLogEvent.RoleDelete], targetId: role.id },
	};
}

export function roleChange(before: Role, after: Role): AuditEntry | null {
	const names = (role: Role, without: Role): string[] =>
		role.permissions
			.toArray()
			.filter((permission) => !without.permissions.has(permission, false))
			.map((flag) => permissionName("pt", flag));
	const changes = [
		...changed({
			Name: [before.name, after.name],
			Colour: [roleColour(before), roleColour(after)],
			"Mostrado separadamente": [before.hoist, after.hoist],
			"Qualquer um pode mencionar": [before.mentionable, after.mentionable],
		}),
		...(before.icon === after.icon ? [] : line("Ícone", after.icon === null ? "Retirado" : "Alterado")),
		...listed("Agora pode", names(after, before)),
		...listed("Não pode mais", names(before, after)),
	];
	if (changes.length === 0) return null;

	return {
		event: "roleUpdate",
		emoji: "🏷️",
		title: "Cargo atualizado",
		tone: "updated",
		lines: [
			...line("Cargo", after.id === after.guild.id ? "@everyone" : `<@&${after.id}> (${named(after.name)})`),
			...changes,
		],
		...roleLook(after),
		ids: { Role: after.id },
		screen: after.id === after.guild.id ? "/changes" : `/roles/${after.id}`,
		source: {
			actions: [AuditLogEvent.RoleUpdate],
			targetId: after.id,
			changed: changedKeys(changes, ROLE_KEYS, after.name),
		},
	};
}

const VERIFICATION: Record<GuildVerificationLevel, string> = {
	[GuildVerificationLevel.None]: "Nenhum",
	[GuildVerificationLevel.Low]: "Baixo, e-mail verificado",
	[GuildVerificationLevel.Medium]: "Médio, conta com mais de 5 minutos",
	[GuildVerificationLevel.High]: "Alto, membro há mais de 10 minutos",
	[GuildVerificationLevel.VeryHigh]: "Mais alto, telefone verificado",
};

const MEDIA_FILTER: Record<GuildExplicitContentFilter, string> = {
	[GuildExplicitContentFilter.Disabled]: "Desligado",
	[GuildExplicitContentFilter.MembersWithoutRoles]: "Membros sem cargos",
	[GuildExplicitContentFilter.AllMembers]: "Todo mundo",
};

export function guildChange(before: Guild, after: Guild): AuditEntry | null {
	const channel = (id: string | null): string | null => (id === null ? null : `<#${id}>`);
	const picture = (label: string, was: string | null, is: string | null): AuditLine[] =>
		was === is ? [] : line(label, is === null ? "Retirado" : "Alterado");
	const everyMessage = (guild: Guild): boolean =>
		guild.defaultMessageNotifications === GuildDefaultMessageNotifications.AllMessages;

	const changes = [
		...changed({
			Name: [before.name, after.name],
			Description: [before.description, after.description],
			"Nível de verificação": [VERIFICATION[before.verificationLevel], VERIFICATION[after.verificationLevel]],
			"Imagens verificadas quanto a": [
				MEDIA_FILTER[before.explicitContentFilter],
				MEDIA_FILTER[after.explicitContentFilter],
			],
			"Moderadores precisam de verificação em duas etapas": [
				before.mfaLevel === GuildMFALevel.Elevated,
				after.mfaLevel === GuildMFALevel.Elevated,
			],
			"Notifica toda mensagem": [everyMessage(before), everyMessage(after)],
			"Link de convite personalizado": [before.vanityURLCode, after.vanityURLCode],
			"Nível de boost": [before.premiumTier, after.premiumTier],
		}),
		...moved("Dono", personById(after.client, before.ownerId), personById(after.client, after.ownerId)),
		...moved("Mensagens do sistema em", channel(before.systemChannelId), channel(after.systemChannelId)),
		...moved("Regras em", channel(before.rulesChannelId), channel(after.rulesChannelId)),
		...moved("Canal de ausência", channel(before.afkChannelId), channel(after.afkChannelId)),
		...picture("Ícone", before.icon, after.icon),
		...picture("Banner", before.banner, after.banner),
		...picture("Fundo do convite", before.splash, after.splash),
	];
	if (changes.length === 0) return null;

	const icon = after.iconURL();
	return {
		event: "guildUpdate",
		emoji: "⚙️",
		title: "Servidor atualizado",
		tone: "updated",
		lines: [...line("Servidor", oneLine(after.name, 100)), ...changes],
		...(icon === null ? {} : { thumbnail: { url: icon, alt: "O ícone do servidor" } }),
		screen: "/changes",
		source: {
			actions: [AuditLogEvent.GuildUpdate],
			targetId: after.id,
			changed: changedKeys(changes, SERVER_KEYS, after.name),
		},
	};
}

export function emojiEntry(emoji: GuildEmoji, happened: "created" | "deleted"): AuditEntry {
	const made = happened === "created";
	return {
		event: "emojiUpdate",
		emoji: "😀",
		title: made ? "Emoji adicionado" : "Emoji removido",
		tone: happened,
		lines: [
			...line("Emoji", named(`:${emoji.name}:`)),
			...line("Animado", emoji.animated ? "Sim" : null),
			...(made ? [] : line("Adicionado", madeAt(emoji.id))),
		],
		...emojiLook(emoji),
		source: {
			actions: [made ? AuditLogEvent.EmojiCreate : AuditLogEvent.EmojiDelete],
			targetId: emoji.id,
		},
	};
}

const emojiLook = (emoji: GuildEmoji): Pick<AuditEntry, "thumbnail" | "ids"> => ({
	thumbnail: { url: emoji.imageURL(), alt: `O emoji ${emoji.name}` },
	ids: { Emoji: emoji.id },
});

export function emojiChange(before: GuildEmoji, after: GuildEmoji): AuditEntry | null {
	const changes = changed({ Name: [before.name, after.name] });
	if (changes.length === 0) return null;

	return {
		event: "emojiUpdate",
		emoji: "😀",
		title: "Emoji renomeado",
		tone: "updated",
		lines: [...line("Emoji", named(`:${after.name}:`)), ...changes],
		...emojiLook(after),
		source: { actions: [AuditLogEvent.EmojiUpdate], targetId: after.id, changed: { name: after.name } },
	};
}

export function inviteEntry(invite: Invite, happened: "created" | "deleted"): AuditEntry {
	const made = happened === "created";
	const about = [
		...line("Convite", named(invite.code)),
		...line("Para", invite.channelId === null ? null : `<#${invite.channelId}>`),
	];
	return {
		event: "inviteUpdate",
		emoji: "🔗",
		title: `Convite ${made ? "criado" : "apagado"}`,
		tone: happened,
		lines: [
			...about,
			...line("Criado por", invite.inviterId === null ? null : personById(invite.client, invite.inviterId)),
			...(made
				? [
						...line("Termina", invite.expiresAt === null ? "Nunca" : discordMoment(invite.expiresAt)),
						...line("Vale para", people(invite.maxUses ?? 0)),
						...line("Membros que traz", invite.temporary === true ? "Sair de novo, a menos que receba um cargo" : null),
					]
				: []),
		],
		...(invite.inviterId === null ? {} : { ids: { User: invite.inviterId } }),
		inviteCode: invite.code,
		screen: "/invites",
		...(made
			? {}
			: {
					source: { actions: [AuditLogEvent.InviteDelete], inviteCode: invite.code },
					// A deleted invite arrives as its code alone; what it was is only in the audit entry.
					knowing: ({ changes }) => {
						const [maker, uses] = [changes.inviter_id?.old, changes.uses?.old];
						return {
							lines: [
								...about,
								...line("Criado por", typeof maker === "string" ? personById(invite.client, maker) : null),
								...line(
									"Usado",
									typeof uses === "number" ? `${formatNumber(uses)} ${uses === 1 ? "vez" : "vezes"}` : null,
								),
							],
						};
					},
				}),
	};
}

const people = (most: number): string =>
	most === 0 ? "Qualquer pessoa" : `${formatNumber(most)} ${most === 1 ? "pessoa" : "pessoas"}`;
