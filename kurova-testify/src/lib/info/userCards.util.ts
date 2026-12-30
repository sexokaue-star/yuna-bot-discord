import { type Collection, type EmbedBuilder, type GuildMember, type Role, type User } from "discord.js";
import { KV_EMOJIS, kvEmojiText } from "@config/emojis";
import { customId } from "@core/button";
import { type ProfileHistoryRecord } from "@database/models/profileHistory.schema";
import { option, row, select, userSelect } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import { type RenderedScreen } from "@lib/discord/discord.types";
import { embed } from "@lib/discord/embeds.util";
import { discordMoment, discordTime, escapeMarkdown, inlineCode } from "@lib/format/format.util";
import { timedOutUntil } from "@lib/moderation/moderationActions.util";

/** Discord caps a field at 1,024 characters, which twenty role mentions stay well inside. */
const ROLES_SHOWN = 20;

/** Every role but @everyone, which shares the server's id: the highest first, and how many did not fit. */
export function listRoles(held: Collection<string, Role>, guildId: string): { count: number; text: string } {
	const roles = [...held.filter((role) => role.id !== guildId).values()].sort((a, b) => b.position - a.position);
	const shown = roles.slice(0, ROLES_SHOWN).join(" ");
	const left = roles.length - ROLES_SHOWN;

	return {
		count: roles.length,
		text: roles.length === 0 ? "Nenhum" : left > 0 ? `${shown} e mais ${String(left)}` : shown,
	};
}

const SCREENS = {
	info: { label: "Informações", description: "Perfil, datas e cargos", emoji: KV_EMOJIS.perfil },
	avatar: { label: "Avatar", description: "Foto de perfil em tamanho grande", emoji: KV_EMOJIS.camera },
	banner: { label: "Banner", description: "Banner do perfil", emoji: KV_EMOJIS.camera },
	history: { label: "Histórico", description: "Nomes, fotos, boost e visualizações", emoji: KV_EMOJIS.log },
} as const;

export type UserScreen = keyof typeof SCREENS;

/** Zany-style navigation: one select menu under the card instead of a row of buttons. */
export function userScreensRow(
	userId: string,
	current: UserScreen,
	viewerId: string,
): RenderedScreen["components"][number] {
	return row(
		select({
			id: customId("userinfo", "pick", userId, viewerId),
			placeholder: "Escolha o que quer ver",
			options: Object.entries(SCREENS).map(([screen, meta]) =>
				option({
					label: meta.label,
					value: screen,
					description: meta.description,
					emoji: meta.emoji,
					selected: screen === current,
				}),
			),
		}),
	);
}

export function avatarEmbed(user: User): EmbedBuilder {
	const url = user.displayAvatarURL({ size: 1024 });
	return embed({
		colour: "#000000",
		author: { name: `Avatar de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		url,
		image: url,
	});
}

export async function bannerEmbed(user: User): Promise<EmbedBuilder> {
	const fetched = await user.fetch(true);
	const url = fetched.bannerURL({ size: 1024 });

	if (url === null || url === undefined) {
		return embed({
			colour: "#000000",
			author: { name: `Banner de @${user.username}` },
			title: escapeMarkdown(user.displayName),
			description: "Esse usuário não tem banner.",
		});
	}

	return embed({
		colour: "#000000",
		author: { name: `Banner de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		url,
		image: url,
	});
}

const when = (at: Date): string => `${discordTime(at, "D")} (${discordTime(at, "R")})`;

/** Lines rather than fields, which a phone stacks one under another. */
export function userInfoEmbed(user: User, member: GuildMember | null): EmbedBuilder {
	const facts: [label: string, value: string | null][] = [
		["Conta criada em", when(user.createdAt)],
		...(member === null ? [] : memberFacts(member)),
	];
	const roles = member === null ? null : listRoles(member.roles.cache, member.guild.id);

	return embed({
		colour: "#000000",
		author: { name: `Perfil de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		description: [
			`**Tag**\n\`@${user.username}\``,
			`**ID**\n\`${user.id}\`${user.bot ? " · Bot" : ""}`,
			...facts.flatMap(([label, value]) => (value === null ? [] : [`**${label}**\n${value}`])),
		].join("\n\n"),
		...(roles === null
			? {}
			: { fields: [{ name: `${KV_EMOJIS.cargo} Cargos (${String(roles.count)})`, value: roles.text }] }),
		thumbnail: user.displayAvatarURL({ size: 512 }),
		footer: "Use o menu abaixo para ver avatar, banner e histórico",
	});
}

function memberFacts(member: GuildMember): [label: string, value: string | null][] {
	const until = timedOutUntil(member);
	return [
		["Entrou no servidor em", member.joinedAt === null ? "Desconhecido" : when(member.joinedAt)],
		["Apelido", member.nickname === null ? null : inlineCode(member.nickname)],
		["Impulsionando desde", member.premiumSince === null ? null : when(member.premiumSince)],
		["Silenciado até", until === null ? null : discordMoment(new Date(until))],
	];
}

export function userInfoCard(user: User, member: GuildMember | null, viewerId: string): RenderedScreen {
	return {
		embeds: [userInfoEmbed(user, member)],
		components: [userScreensRow(user.id, "info", viewerId)],
	};
}

export type UserInfoScreen =
	| "info"
	| "avatar"
	| "boost"
	| "nitro"
	| "servertag"
	| "colors"
	| "names"
	| "icons"
	| "banners"
	| "messages"
	| "call"
	| "servers"
	| "views"
	| "history";

export interface UserInfoContext {
	user: User;
	member: GuildMember | null;
	viewerId: string;
	viewerName: string;
	rows: ProfileHistoryRecord[];
	optedOut?: boolean;
}

const BADGES = {
	nitro: "<:badge_nitro:1587321078902947870>",
	booster: "<:badge_booster:1587321089032454165>",
} as const;
const BOOST_TIERS = [
	{ months: 1, emoji: "<:badge_booster_1mes:1587320915492999298>" },
	{ months: 2, emoji: "<:badge_booster_2meses:1587320926574477362>" },
	{ months: 3, emoji: "<:badge_booster_3meses:1587320932350034052>" },
	{ months: 6, emoji: "<:badge_booster_6meses:1587320937651376138>" },
	{ months: 9, emoji: "<:badge_booster_9meses:1587320942944583741>" },
	{ months: 12, emoji: "<:badge_booster_12meses:1587320897155629096>" },
	{ months: 15, emoji: "<:badge_booster_15meses:1587320904525021214>" },
	{ months: 18, emoji: "<:badge_booster_18meses:1587320910141194270>" },
	{ months: 24, emoji: "<:badge_booster_24meses:1587320920941531198>" },
] as const;

function duration(from: Date, to = new Date()): string {
	if (to <= from) return "menos de 1 minuto";
	let years = to.getFullYear() - from.getFullYear();
	let months = to.getMonth() - from.getMonth();
	let days = to.getDate() - from.getDate();
	let hours = to.getHours() - from.getHours();
	let minutes = to.getMinutes() - from.getMinutes();
	if (minutes < 0) {
		minutes += 60;
		hours -= 1;
	}
	if (hours < 0) {
		hours += 24;
		days -= 1;
	}
	if (days < 0) {
		days += new Date(to.getFullYear(), to.getMonth(), 0).getDate();
		months -= 1;
	}
	if (months < 0) {
		months += 12;
		years -= 1;
	}
	const units: [number, string, string][] = [
		[years, "ano", "anos"],
		[months, "mês", "meses"],
		[days, "dia", "dias"],
		[hours, "hora", "horas"],
		[minutes, "minuto", "minutos"],
	];
	const parts = units
		.filter(([n]) => n > 0)
		.slice(0, 3)
		.map(([n, one, many]) => `${String(n)} ${n === 1 ? one : many}`);
	return parts.length === 0 ? "menos de 1 minuto" : parts.join(" ");
}
const PT_DATE = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit",
	month: "long",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	hour12: false,
	timeZone: "America/Recife",
});
export function dateLine(at: Date): string {
	const parts = Object.fromEntries(PT_DATE.formatToParts(at).map((part) => [part.type, part.value]));
	return `${parts.day} de ${parts.month} de ${parts.year}, às ${parts.hour}:${parts.minute} (${duration(at)})`;
}
function addMonths(at: Date, months: number): Date {
	const next = new Date(at);
	next.setMonth(next.getMonth() + months);
	return next;
}
function boostTier(since: Date | null) {
	if (since === null) return { current: null, next: BOOST_TIERS[0] };
	const now = new Date();
	const current = [...BOOST_TIERS].reverse().find((tier) => addMonths(since, tier.months) <= now) ?? null;
	const next = BOOST_TIERS.find((tier) => addMonths(since, tier.months) > now) ?? null;
	return { current, next };
}
function rowsOf(ctx: UserInfoContext, ...kinds: ProfileHistoryRecord["kind"][]): ProfileHistoryRecord[] {
	return ctx.rows.filter((row) => kinds.includes(row.kind));
}
const FLAG_BADGES: Record<string, string> = {
	Staff: "<:badge_staff:1587318630738034918>",
	Partner: "<:badge_partner:1587318626912968734>",
	Hypesquad: "<:badge_hypesquad:1587318597875793950>",
	HypeSquadOnlineHouse1: "<:badge_bravery:1587318593572573376>",
	HypeSquadOnlineHouse2: "<:badge_brilliance:1587318597875793950>",
	HypeSquadOnlineHouse3: "<:badge_balance:1587318585049612489>",
	BugHunterLevel1: "<:badge_bughunter:1587318608235724922>",
	BugHunterLevel2: "<:badge_bughunter:1587318608235724922>",
	PremiumEarlySupporter: "<:badge_earlysupporter:1587318617320718346>",
	VerifiedBot: "<:badge_verifiedbot:1587318633607077919>",
	VerifiedDeveloper: "<:badge_verifieddev:1587318633607077919>",
	CertifiedModerator: "<:badge_certifiedmod:1587318613818220584>",
	ActiveDeveloper: "<:badge_activedev:1587318580658049166>",
};
const NITRO_TIERS = [
	{ months: 72, emoji: "<:badge_nitro_opala:1587320981897216063>" },
	{ months: 60, emoji: "<:badge_nitro_rubi:1587321004344999977>" },
	{ months: 36, emoji: "<:badge_nitro_esmeralda:1587320971767840908>" },
	{ months: 24, emoji: "<:badge_nitro_diamante:1587320965858070559>" },
	{ months: 12, emoji: "<:badge_nitro_platina:1587320993666568385>" },
	{ months: 6, emoji: "<:badge_nitro_ouro:1587320988528418876>" },
	{ months: 3, emoji: "<:badge_nitro_prata:1587320998699466752>" },
	{ months: 1, emoji: "<:badge_nitro_bronze:1587320959998754878>" },
] as const;
function badges(ctx: UserInfoContext): string {
	const found: string[] = [];
	const flags = ctx.user.flags?.toArray() ?? [];
	for (const flag of flags) if (FLAG_BADGES[flag]) found.push(FLAG_BADGES[flag]);
	const nitro = rowsOf(ctx, "nitroSeen").at(-1);
	if (ctx.user.avatar?.startsWith("a_") === true || ctx.user.banner !== null || nitro !== undefined) {
		const tier =
			nitro === undefined ? undefined : NITRO_TIERS.find((item) => addMonths(nitro.at, item.months) <= new Date());
		found.push(tier?.emoji ?? BADGES.nitro);
	}
	if (ctx.member?.premiumSince != null) {
		found.push(boostTier(ctx.member.premiumSince).current?.emoji ?? BADGES.booster);
	}
	return found.length === 0 ? "Nenhuma" : [...new Set(found)].join(" ");
}
function menus(ctx: UserInfoContext, current: UserInfoScreen) {
	const name = escapeMarkdown(ctx.user.username);
	const options: [UserInfoScreen, string, string, string][] = [
		["avatar", "Avatar", `Visualize o avatar de ${name}.`, KV_EMOJIS.camera],
		["boost", "Evolução do Impulso", `Visualize o progresso do impulso de ${name}.`, KV_EMOJIS.diamante],
		["nitro", "Evolução do Nitro", `Visualize o progresso do nitro de ${name}.`, BADGES.nitro],
		["servertag", "Tag de servidor", `Visualize a tag de servidor de ${name}.`, KV_EMOJIS.cargo],
		["colors", "Cores do perfil", `Visualize os códigos HEX das cores do perfil de ${name}.`, KV_EMOJIS.lapis],
		["names", "Nomes anteriores", `Visualize os nomes anteriores de ${name}.`, KV_EMOJIS.log],
		["icons", "Ícones antigos", `Visualize os ícones antigos de ${name}.`, KV_EMOJIS.camera],
		["banners", "Banners antigos", `Visualize os banners antigos de ${name}.`, KV_EMOJIS.camera],
		["messages", "Últimas mensagens", `Visualize as últimas mensagens detectadas de ${name}.`, KV_EMOJIS.canal],
		["call", "Última call", `Visualize a última call detectada de ${name}.`, KV_EMOJIS.fone],
		["servers", "Servidores", `Visualize os servidores que ${name} já foi visto.`, KV_EMOJIS.servidor],
		["views", "Histórico de visualizações", "Veja quem visualizou seu perfil. (Boosters & VIPs)", KV_EMOJIS.olho],
	];
	return [
		row(
			select({
				id: customId("userinfo", "pick", ctx.user.id, ctx.viewerId),
				placeholder: "Mais informações.",
				options: options.map(([value, label, description, emoji]) =>
					option({ label, value, description, emoji, selected: value === current }),
				),
			}),
		),
		row(
			userSelect({
				id: customId("userinfo", "member", ctx.user.id, ctx.viewerId),
				placeholder: "Ver informações de outros membros no servidor.",
			}),
		),
	];
}
/** Zany-style black embed; the menus stay as action rows under it, outside the embed. */
interface ShellField {
	name: string;
	value: string;
	inline?: boolean;
}
function shell(
	ctx: UserInfoContext,
	screen: UserInfoScreen,
	body: string,
	media: string[] = [],
	legacy = false,
	fields: ShellField[] = [],
) {
	const views = rowsOf(ctx, "view").length;
	if (legacy) {
		// A message already sent as Components V2 cannot be edited back into an embed.
		const parts = [
			sectionWithThumbnail(
				[body, ...fields.map((f) => `**${f.name}**\n${f.value}`)].join("\n\n"),
				ctx.user.displayAvatarURL({ size: 512 }),
				ctx.user.displayName,
			),
			...media.slice(0, 4).map((url) => gallery(url)),
			divider(),
			text(
				`-# Comando executado por: ${escapeMarkdown(ctx.viewerName)} | Visualizações: ${String(views)} • ${discordTime(new Date(), "t")}`,
			),
			...menus(ctx, screen),
		];
		return { ...containerMessage(container({ parts })), allowedMentions: { parse: [] as never[] } };
	}
	const [image, ...rest] = media.slice(0, 4);
	const main = embed({
		colour: "#000000",
		author: { name: ctx.user.displayName, iconURL: ctx.user.displayAvatarURL({ size: 128 }) },
		description: kvEmojiText(body),
		fields: fields.map((field) => ({ ...field, name: kvEmojiText(field.name), value: kvEmojiText(field.value) })),
		thumbnail: ctx.user.displayAvatarURL({ size: 512 }),
		...(image === undefined ? {} : { image }),
		footer: `Comando executado por: ${ctx.viewerName} | Visualizações: ${String(views)}`,
	});
	const extra = rest.map((url) => {
		const picture = embed({ colour: "#000000", image: url, timestamp: false });
		picture.setFooter(null);
		return picture;
	});
	return {
		embeds: [main, ...extra],
		components: menus(ctx, screen),
		allowedMentions: { parse: [] as never[] },
	};
}
export function userInfoLoading(legacy = false) {
	if (legacy) {
		return containerMessage(
			container({
				parts: [
					text(
						`${KV_EMOJIS.ajuda} **Buscando informações.** Por favor, aguarde um momento.\n${KV_EMOJIS.info} Se isto estiver demorando demais, entre em contato com a nossa equipe no servidor de suporte listado na bio da Kurova.`,
					),
				],
			}),
		);
	}
	return {
		embeds: [
			embed({
				colour: "#000000",
				description: `${KV_EMOJIS.ajuda} **Buscando informações.** Por favor, aguarde um momento.\n${KV_EMOJIS.info} Se isto estiver demorando demais, entre em contato com a nossa equipe no servidor de suporte listado na bio da Kurova.`,
				footer: "Kurova",
			}),
		],
		components: [],
		allowedMentions: { parse: [] as never[] },
	};
}
export function userInfoZanyCard(ctx: UserInfoContext, legacy = false) {
	const nitro = rowsOf(ctx, "nitroSeen").at(-1);
	const since = ctx.member?.premiumSince ?? null;
	const tier = boostTier(since);
	const fields: ShellField[] = [
		{ name: `${KV_EMOJIS.cargo} Tag`, value: `\`${escapeMarkdown(ctx.user.username)}\``, inline: true },
		{ name: `${KV_EMOJIS.info} ID`, value: `\`${ctx.user.id}\``, inline: true },
		{ name: `${KV_EMOJIS.estrela} Insígnias`, value: badges(ctx), inline: true },
		{ name: `${KV_EMOJIS.calendario} Conta criada em`, value: dateLine(ctx.user.createdAt) },
	];
	if (ctx.member?.joinedAt)
		fields.push({ name: `${KV_EMOJIS.boasvindas} Entrou no servidor em`, value: dateLine(ctx.member.joinedAt) });
	fields.push({
		name: `${BADGES.nitro} Assinante Nitro desde`,
		value:
			nitro === undefined
				? `Não informado pelo Discord para bots${ctx.user.avatar?.startsWith("a_") === true || ctx.user.banner !== null ? " (há sinais de Nitro no perfil)" : ""}.`
				: `${dateLine(nitro.at)}\n-# Data observada pela Kurova, não o início real.`,
	});
	if (since !== null) {
		fields.push({ name: `${KV_EMOJIS.diamante} Impulsionando desde`, value: dateLine(since) });
		fields.push(
			{
				name: `${KV_EMOJIS.diamante} Insígnia de impulso atual`,
				value: `${tier.current?.emoji ?? BADGES.booster} | ${duration(since)}`,
				inline: true,
			},
			{
				name: `${KV_EMOJIS.estrela} Próxima insígnia de impulso`,
				value:
					tier.next === null
						? "Nível máximo"
						: `${tier.next.emoji} | em ${duration(new Date(), addMonths(since, tier.next.months))}`,
				inline: true,
			},
		);
	}
	fields.push(
		{
			name: `${BADGES.nitro} Insígnia de nitro atual`,
			value:
				nitro === undefined
					? "Não dá para calcular sem a data real do Nitro."
					: `${BADGES.nitro} | ${duration(nitro.at)}`,
			inline: true,
		},
		{
			name: `${KV_EMOJIS.estrela} Próxima insígnia de nitro`,
			value: "Não informada pelo Discord para bots.",
			inline: true,
		},
	);
	const body = `-# ${escapeMarkdown(ctx.user.displayName)}\n${KV_EMOJIS.perfil} **Menção:** <@${ctx.user.id}>`;
	return shell(ctx, "info", body, [], legacy, fields);
}
function listText(rows: ProfileHistoryRecord[], format: (row: ProfileHistoryRecord) => string): string {
	return rows.length === 0
		? "Nada registrado ainda. O registro começa quando a Kurova observa."
		: rows.slice(0, 12).map(format).join("\n");
}
export function userInfoScreenCard(ctx: UserInfoContext, screen: UserInfoScreen, legacy = false) {
	if (screen === "info") return userInfoZanyCard(ctx, legacy);
	const own = ctx.viewerId === ctx.user.id;
	const name = escapeMarkdown(ctx.user.displayName);
	let title: string;
	let body: string;
	let media: string[] = [];
	if (screen === "avatar") {
		title = "Avatar";
		media = [ctx.user.displayAvatarURL({ size: 1024 })];
		if (ctx.user.bannerURL({ size: 1024 })) media.push(ctx.user.bannerURL({ size: 1024 })!);
		body = media.length > 1 ? "Avatar e banner em tamanho grande." : "Avatar em tamanho grande.";
	} else if (screen === "boost") {
		title = "Evolução do Impulso";
		const since = ctx.member?.premiumSince ?? null;
		const tier = boostTier(since);
		body =
			since === null
				? "Sem impulso neste servidor agora."
				: `**Impulsionando desde**\n${dateLine(since)}\n\n**Atual:** ${tier.current?.emoji ?? BADGES.booster} ${duration(since)}\n**Próxima:** ${tier.next === null ? "nível máximo" : `${tier.next.emoji} em ${duration(new Date(), addMonths(since, tier.next.months))} (${discordTime(addMonths(since, tier.next.months), "D")})`}\n\n${BOOST_TIERS.map((item) => `${item.emoji} ${String(item.months)} ${item.months === 1 ? "mês" : "meses"}`).join("  •  ")}`;
	} else if (screen === "nitro") {
		title = "Evolução do Nitro";
		const nitro = rowsOf(ctx, "nitroSeen").at(-1);
		body =
			nitro === undefined
				? "O Discord não informa para bots quando o Nitro começou, então não vou inventar uma data nem uma evolução."
				: `**Observado pela Kurova desde**\n${dateLine(nitro.at)}\n\n-# Isto é só a primeira observação com avatar animado ou banner. A data real e a próxima insígnia não são informadas pelo Discord para bots.`;
	} else if (screen === "servertag") {
		title = "Tag de servidor";
		const tag = ctx.user.primaryGuild?.tag;
		body = tag
			? `**Tag:** \`${escapeMarkdown(tag)}\`\n**Servidor da tag:** \`${ctx.user.primaryGuild?.identityGuildId ?? "não informado"}\``
			: "Nenhuma tag de servidor visível.";
	} else if (screen === "colors") {
		title = "Cores do perfil";
		body = [
			`**Cor de destaque:** \`${ctx.user.hexAccentColor ?? "não informada"}\``,
			`**Cor no servidor:** \`${ctx.member?.displayHexColor ?? "não informada"}\``,
			`**Cargo mais alto:** ${ctx.member?.roles.highest.name === "@everyone" ? "nenhum" : escapeMarkdown(ctx.member?.roles.highest.name ?? "não informado")}`,
		].join("\n");
	} else if (screen === "names") {
		title = "Nomes anteriores";
		body = listText(
			rowsOf(ctx, "username", "displayName", "nickname"),
			(row) => `\`${escapeMarkdown(row.value)}\` · ${discordTime(row.at, "R")}`,
		);
	} else if (screen === "icons" || screen === "banners") {
		title = screen === "icons" ? "Ícones antigos" : "Banners antigos";
		const rows = rowsOf(ctx, screen === "icons" ? "avatar" : "banner").filter((row) => !row.value.startsWith("sem-"));
		media = rows
			.slice(0, 4)
			.map(
				(row) =>
					`https://cdn.discordapp.com/${screen === "icons" ? "avatars" : "banners"}/${ctx.user.id}/${row.value}.${row.value.startsWith("a_") ? "gif" : "png"}?size=512`,
			);
		body = listText(rows, (row) => `\`${escapeMarkdown(row.value.slice(0, 24))}\` · ${discordTime(row.at, "R")}`);
	} else if (screen === "messages" || screen === "call") {
		title = screen === "messages" ? "Últimas mensagens" : "Última call";
		body = own
			? listText(
					rowsOf(ctx, screen === "messages" ? "lastMessage" : "lastVoice"),
					(row) =>
						`<#${row.value}> · ${discordTime(row.at, "R")}${screen === "messages" ? " (conteúdo nunca é guardado)" : ""}`,
				)
			: "Só a própria pessoa pode ver isto.";
	} else if (screen === "servers") {
		title = "Servidores";
		body = listText(rowsOf(ctx, "serverSeen"), (row) => `${escapeMarkdown(row.value)} · ${discordTime(row.at, "R")}`);
	} else if (screen === "views") {
		title = "Histórico de visualizações";
		const views = rowsOf(ctx, "view");
		body = own
			? listText(views, (row) => `<@${row.viewerId ?? row.value}> · ${discordTime(row.at, "R")}`)
			: `${String(views.length)} visualizações. Quem viu só aparece para a própria pessoa.`;
	} else {
		title = "Histórico";
		body = "Use os menus abaixo para nomes, ícones, banners, servidores e visualizações.";
	}
	return shell(ctx, screen, `-# ${KV_EMOJIS.perfil} ${name}\n## ${title}\n\n${body}`, media, legacy);
}
