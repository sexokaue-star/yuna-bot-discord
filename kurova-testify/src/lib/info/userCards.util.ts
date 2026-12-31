import { type Collection, type EmbedBuilder, type GuildMember, type Role, type User } from "discord.js";
import {
	addMonths,
	badgeCatalogue,
	badgeEmojis,
	boostTier,
	BOOST_TIERS,
	declaredNitroBadge,
	nitroSigns,
	nitroTierBadge,
	NITRO_TIERS,
	type DiscordBadge,
} from "./badges.util";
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
	/** Member record carrying the boost, possibly from another server Kurova is in. */
	boostMember?: GuildMember | null;
	viewerId: string;
	viewerName: string;
	rows: ProfileHistoryRecord[];
	optedOut?: boolean;
}

const CATALOGUE = badgeCatalogue();
const NITRO_EMOJI = CATALOGUE.find((badge) => badge.id === "nitro")!.emoji;
const BOOSTER_EMOJI = CATALOGUE.find((badge) => badge.id === "server_booster")!.emoji;

function boostSince(ctx: UserInfoContext): Date | null {
	return ctx.boostMember?.premiumSince ?? ctx.member?.premiumSince ?? null;
}

function badges(ctx: UserInfoContext): string {
	return badgeEmojis({
		user: ctx.user,
		member: ctx.boostMember ?? ctx.member,
		nitroSeenAt: rowsOf(ctx, "nitroSeen").at(-1)?.at ?? null,
		nitroTierId: rowsOf(ctx, "nitroTier")[0]?.value ?? null,
	});
}

/** The Nitro badge as the profile carries it: declared tier first, then observed tenure, else generic. */
function nitroBadge(ctx: UserInfoContext): DiscordBadge | null {
	const declared = declaredNitroBadge(rowsOf(ctx, "nitroTier")[0]?.value);
	if (declared !== null) return declared;
	const seen = rowsOf(ctx, "nitroSeen").at(-1)?.at ?? null;
	if (seen === null && nitroSigns(ctx.user).length === 0) return null;
	return nitroTierBadge(seen);
}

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
function rowsOf(ctx: UserInfoContext, ...kinds: ProfileHistoryRecord["kind"][]): ProfileHistoryRecord[] {
	return ctx.rows.filter((row) => kinds.includes(row.kind));
}
function menus(ctx: UserInfoContext, current: UserInfoScreen) {
	const name = escapeMarkdown(ctx.user.username);
	const options: [UserInfoScreen, string, string, string][] = [
		["avatar", "Avatar", `Visualize o avatar de ${name}.`, KV_EMOJIS.camera],
		["boost", "Evolução do Impulso", `Visualize o progresso do impulso de ${name}.`, KV_EMOJIS.diamante],
		["nitro", "Evolução do Nitro", `Visualize o progresso do nitro de ${name}.`, nitroBadge(ctx)?.emoji ?? NITRO_EMOJI],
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
	extraRows: RenderedScreen["components"] = [],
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
			...extraRows,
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
		content: "",
		embeds: [main, ...extra],
		components: [...menus(ctx, screen), ...extraRows],
		allowedMentions: { parse: [] as never[] },
	};
}
export function userInfoLoading(legacy = false) {
	const lines = `-# ${KV_EMOJIS.ajuda} **Buscando informações.** Por favor, aguarde um momento.\n-# ${KV_EMOJIS.info} Se isto estiver demorando demais, entre em contato com a nossa equipe no servidor de suporte listado na bio da Kurova.`;
	if (legacy) {
		return containerMessage(container({ parts: [text(lines)] }));
	}
	return {
		content: lines,
		embeds: [],
		components: [],
		allowedMentions: { parse: [] as never[] },
	};
}
export function userInfoZanyCard(ctx: UserInfoContext, legacy = false) {
	const nitro = rowsOf(ctx, "nitroSeen").at(-1);
	const since = boostSince(ctx);
	const tier = boostTier(since);
	const fields: ShellField[] = [
		{ name: `${KV_EMOJIS.cargo} Tag`, value: `\`${escapeMarkdown(ctx.user.username)}\``, inline: true },
		{ name: `${KV_EMOJIS.info} ID`, value: `\`${ctx.user.id}\``, inline: true },
		{ name: `${KV_EMOJIS.estrela} Insígnias`, value: badges(ctx), inline: true },
		{ name: `${KV_EMOJIS.calendario} Conta criada em`, value: dateLine(ctx.user.createdAt) },
	];
	if (ctx.member?.joinedAt)
		fields.push({ name: `${KV_EMOJIS.boasvindas} Entrou no servidor em`, value: dateLine(ctx.member.joinedAt) });
	const nitroNow = nitroBadge(ctx);
	const nitroEmoji = nitroNow?.emoji ?? NITRO_EMOJI;
	fields.push({
		name: `${nitroEmoji} Assinante Nitro desde`,
		value:
			nitro === undefined
				? nitroNow?.source === "declared"
					? `Tier ${nitroNow.name.replace("Nitro ", "")} declarado pela própria pessoa. A data real não é informada pelo Discord para bots.`
					: `Não informado pelo Discord para bots${nitroSigns(ctx.user).length > 0 ? " (há sinais de Nitro no perfil)" : ""}.`
				: `${dateLine(nitro.at)}\n-# Data observada pela Kurova, não o início real.`,
	});
	if (since !== null) {
		fields.push({ name: `${KV_EMOJIS.diamante} Impulsionando desde`, value: dateLine(since) });
		fields.push(
			{
				name: `${KV_EMOJIS.diamante} Insígnia de impulso atual`,
				value: `${tier.current?.emoji ?? BOOSTER_EMOJI} | ${duration(since)}`,
				inline: true,
			},
			{
				name: `${KV_EMOJIS.estrela} Próxima insígnia de impulso`,
				value:
					tier.next === null
						? "Nível máximo"
						: `${tier.next.emoji} | em ${duration(new Date(), addMonths(since, tier.next.months ?? 0))}`,
				inline: true,
			},
		);
	}
	const nextNitro =
		nitroNow?.months === undefined
			? undefined
			: [...NITRO_TIERS].reverse().find((tier) => (tier.months ?? 0) > (nitroNow.months ?? 0));
	fields.push(
		{
			name: `${nitroEmoji} Insígnia de nitro atual`,
			value:
				nitroNow === null
					? "Sem sinais de Nitro no perfil."
					: nitroNow.source === "declared"
						? `${nitroNow.emoji} ${nitroNow.name} | declarado pela própria pessoa`
						: nitro === undefined
							? `${nitroNow.emoji} ${nitroNow.name} | tier não informado pelo Discord`
							: `${nitroNow.emoji} ${nitroNow.name} | observado há ${duration(nitro.at)}`,
			inline: true,
		},
		{
			name: `${KV_EMOJIS.estrela} Próxima insígnia de nitro`,
			value:
				nextNitro === undefined
					? nitroNow?.months === undefined
						? "Não informada pelo Discord para bots."
						: "Nível máximo"
					: `<:${nextNitro.emojiName}:${nextNitro.emojiId}> ${nextNitro.name} | ${String(nextNitro.months)} meses, sem data informada`,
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
	let extra: RenderedScreen["components"] = [];
	if (screen === "avatar") {
		title = "Avatar";
		media = [ctx.user.displayAvatarURL({ size: 1024 })];
		if (ctx.user.bannerURL({ size: 1024 })) media.push(ctx.user.bannerURL({ size: 1024 })!);
		body = media.length > 1 ? "Avatar e banner em tamanho grande." : "Avatar em tamanho grande.";
	} else if (screen === "boost") {
		title = "Evolução do Impulso";
		const since = boostSince(ctx);
		const tier = boostTier(since);
		body =
			since === null
				? "Sem impulso em nenhum servidor que a Kurova vê agora."
				: `**Impulsionando desde**\n${dateLine(since)}\n\n**Atual:** ${tier.current?.emoji ?? BOOSTER_EMOJI} ${duration(since)}\n**Próxima:** ${tier.next === null ? "nível máximo" : `${tier.next.emoji} em ${duration(new Date(), addMonths(since, tier.next.months ?? 0))} (${discordTime(addMonths(since, tier.next.months ?? 0), "D")})`}\n\n${BOOST_TIERS.map((item) => `<:${item.emojiName}:${item.emojiId}> ${String(item.months)} ${item.months === 1 ? "mês" : "meses"}`).join("  •  ")}`;
	} else if (screen === "nitro") {
		title = "Evolução do Nitro";
		const nitro = rowsOf(ctx, "nitroSeen").at(-1);
		const current = nitroBadge(ctx);
		const tiers = [...NITRO_TIERS]
			.reverse()
			.map(
				(tier) =>
					`<:${tier.emojiName}:${tier.emojiId}> ${tier.name} (${String(tier.months)} ${tier.months === 1 ? "mês" : "meses"})`,
			)
			.join("\n");
		body = [
			current === null
				? "Sem sinais de Nitro no perfil."
				: `**Insígnia atual:** ${current.emoji} ${current.name}${current.source === "declared" ? " (declarado pela própria pessoa)" : ""}`,
			nitro === undefined
				? "O Discord não informa para bots quando o Nitro começou nem o tier do perfil, então a data real não é inventada."
				: `**Observado pela Kurova desde**\n${dateLine(nitro.at)}\n-# Primeira observação com sinais de Nitro, não o início real.`,
			tiers,
			own
				? ctx.optedOut === true
					? "O registro do seu perfil está desligado, então não dá para guardar o tier declarado. Ligue de novo em Histórico de visualizações."
					: "Seu perfil mostra o tier (bronze, prata, ouro...). Escolha o seu abaixo e a Kurova passa a usar esse emoji no seu `/userinfo` e na API."
				: "-# Só a própria pessoa pode declarar o tier dela.",
		].join("\n\n");
		if (own && ctx.optedOut !== true) {
			extra = [
				row(
					select({
						id: customId("userinfo", "nitro-tier", ctx.user.id, ctx.viewerId),
						placeholder: "Qual é o tier do seu Nitro?",
						options: [
							...[...NITRO_TIERS].reverse().map((tier) =>
								option({
									label: tier.name,
									value: tier.id,
									description: `${String(tier.months)} ${tier.months === 1 ? "mês" : "meses"} de Nitro`,
									emoji: `<:${tier.emojiName}:${tier.emojiId}>`,
									selected: current?.id === tier.id,
								}),
							),
							option({ label: "Limpar declaração", value: "none", description: "Voltar ao emoji observado/genérico" }),
						],
					}),
				),
			];
		}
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
	return shell(ctx, screen, `-# ${KV_EMOJIS.perfil} ${name}\n## ${title}\n\n${body}`, media, legacy, [], extra);
}
