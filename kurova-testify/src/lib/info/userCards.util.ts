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
	let seconds = Math.max(0, Math.floor((to.getTime() - from.getTime()) / 1000));
	const units: [number, string, string][] = [
		[365 * 86400, "ano", "anos"],
		[30 * 86400, "mês", "meses"],
		[86400, "dia", "dias"],
		[3600, "hora", "horas"],
		[60, "minuto", "minutos"],
	];
	const parts: string[] = [];
	for (const [size, one, many] of units) {
		const amount = Math.floor(seconds / size);
		if (amount > 0) {
			parts.push(`${String(amount)} ${amount === 1 ? one : many}`);
			seconds -= amount * size;
		}
		if (parts.length === 3) break;
	}
	return parts.length === 0 ? "menos de 1 minuto" : parts.join(" ");
}
function dateLine(at: Date): string {
	return `${discordTime(at, "D")}, às ${discordTime(at, "t")} (${duration(at)})`;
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
function badges(ctx: UserInfoContext): string {
	const found: string[] = [];
	if (ctx.user.avatar?.startsWith("a_") === true || ctx.user.banner !== null) found.push(BADGES.nitro);
	const tier = boostTier(ctx.member?.premiumSince ?? null).current;
	if (ctx.member?.premiumSince !== null) found.push(tier?.emoji ?? BADGES.booster);
	if (ctx.user.primaryGuild?.tag) found.push(KV_EMOJIS.cargo);
	const flags = ctx.user.flags?.toArray() ?? [];
	if (flags.includes("VerifiedBot")) found.push(KV_EMOJIS.sucesso);
	if (flags.includes("BugHunterLevel1") || flags.includes("BugHunterLevel2")) found.push(KV_EMOJIS.denuncia);
	if (flags.includes("PremiumEarlySupporter")) found.push(KV_EMOJIS.estrela);
	if (flags.includes("ActiveDeveloper")) found.push(KV_EMOJIS.ia);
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
function shell(ctx: UserInfoContext, screen: UserInfoScreen, body: string, media: string[] = [], legacy = false) {
	const views = rowsOf(ctx, "view").length;
	if (legacy) {
		// A message already sent as Components V2 cannot be edited back into an embed.
		const parts = [
			sectionWithThumbnail(body, ctx.user.displayAvatarURL({ size: 512 }), ctx.user.displayName),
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
		description: kvEmojiText(body),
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
	const lines = [
		`-# ${KV_EMOJIS.perfil} ${escapeMarkdown(ctx.user.displayName)}`,
		`## ${escapeMarkdown(ctx.user.displayName)}`,
		`${KV_EMOJIS.perfil} **Menção:** <@${ctx.user.id}>`,
		`${KV_EMOJIS.cargo} **Tag**  •  ${KV_EMOJIS.info} **ID**  •  ${KV_EMOJIS.estrela} **Insígnias**\n\`${escapeMarkdown(ctx.user.username)}\`  \`${ctx.user.id}\`  ${badges(ctx)}`,
		`${KV_EMOJIS.calendario} **Conta criada em**\n${dateLine(ctx.user.createdAt)}`,
	];
	if (ctx.member?.joinedAt)
		lines.push(`${KV_EMOJIS.boasvindas} **Entrou no servidor em**\n${dateLine(ctx.member.joinedAt)}`);
	lines.push(
		nitro === undefined
			? `${BADGES.nitro} **Assinante Nitro desde**\nNão informado pelo Discord para bots${ctx.user.avatar?.startsWith("a_") === true || ctx.user.banner !== null ? " (há sinais de Nitro no perfil)" : ""}.`
			: `${BADGES.nitro} **Nitro observado pela Kurova desde**\n${dateLine(nitro.at)}\n-# Data observada, não o início real: o Discord não informa o início do Nitro para bots.`,
	);
	if (since !== null) {
		lines.push(`${KV_EMOJIS.diamante} **Impulsionando desde**\n${dateLine(since)}`);
		lines.push(
			`${KV_EMOJIS.diamante} **Insígnia de impulso atual**  •  ${KV_EMOJIS.estrela} **Próxima insígnia de impulso**\n${tier.current?.emoji ?? BADGES.booster} ${duration(since)}  •  ${tier.next === null ? "Nível máximo" : `${tier.next.emoji} em ${duration(new Date(), addMonths(since, tier.next.months))}`}`,
		);
	}
	lines.push(
		nitro === undefined
			? `${BADGES.nitro} **Insígnia de nitro atual**  •  ${KV_EMOJIS.estrela} **Próxima insígnia de nitro**\nNão dá para calcular sem a data real do Nitro.`
			: `${BADGES.nitro} **Tempo de Nitro observado**\n${duration(nitro.at)}\n-# Evolução real indisponível sem a data oficial.`,
	);
	return shell(ctx, "info", lines.join("\n\n"), [], legacy);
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
