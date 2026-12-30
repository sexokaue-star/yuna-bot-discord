import {
	type ActionRowBuilder,
	ButtonStyle,
	type EmbedBuilder,
	type MessageActionRowComponentBuilder,
} from "discord.js";
import {
	ALL_CATEGORIES,
	type Category,
	categoryEmoji,
	categoryLabel,
	HIDDEN_CATEGORIES,
	isCategory,
} from "@config/categories";
import { commandEmoji, KV_EMOJIS } from "@config/emojis";
import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { customId } from "@core/button";
import { type TestifyClient } from "@core/client";
import { type Command, stringKey, subcommandsOf } from "@core/command";
import { descriptionLocalizationsFor, nameLocalizationsFor } from "@core/commandLocales";
import { dashboardUrl } from "@lib/bot/dashboard.util";
import { partnerButton, partnerLink, partnerNote, projectLinkButtons } from "@lib/bot/projectLinks.util";
import { button, option, row, select } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	containerPayload,
	divider,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { formatDuration, inlineCode, truncate } from "@lib/format/format.util";
import { HELP_HOME } from "@lib/info/info.constants";

type Surface = "slash" | "prefix";

type Row = ActionRowBuilder<MessageActionRowComponentBuilder>;

const HELP_PAGE_SIZE = 6;

export function isListed(command: Command): boolean {
	return command.panelOnly !== true && !HIDDEN_CATEGORIES.includes(command.category);
}

function visibleCommands(client: TestifyClient): Command[] {
	return [...client.commands.values()].filter(isListed);
}

function commandsInCategory(client: TestifyClient, category: Category): Command[] {
	return visibleCommands(client)
		.filter((command) => command.category === category)
		.sort((a, b) => a.name.localeCompare(b.name));
}

function populatedCategories(client: TestifyClient): Category[] {
	const used = new Set(visibleCommands(client).map((command) => command.category));
	return ALL_CATEGORIES.filter((category) => used.has(category));
}

export function pagesOf(client: TestifyClient, category: Category): Command[][] {
	const commands = commandsInCategory(client, category);
	const pages: Command[][] = [];

	for (let start = 0; start < commands.length; start += HELP_PAGE_SIZE) {
		pages.push(commands.slice(start, start + HELP_PAGE_SIZE));
	}

	return pages.length > 0 ? pages : [[]];
}

function ptName(name: string): string {
	return nameLocalizationsFor(name)?.pt ?? name;
}

function ptDescription(key: string, fallback: string): string {
	return descriptionLocalizationsFor(key)?.pt ?? fallback;
}

function usage(command: Command, surface: Surface, prefix: string): string {
	return surface === "slash" ? `/${ptName(command.name)}` : `${prefix}${ptName(command.name)}`;
}

/** The front page: what the bot is, how many commands, and where to get help. */
export function helpHome(client: TestifyClient, surface: Surface, prefix: string): EmbedBuilder {
	const categories = populatedCategories(client);
	const visible = visibleCommands(client);
	const subcommands = visible.reduce(
		(count, command) => count + subcommandsOf(command).filter((sub) => sub.panelOnly !== true).length,
		0,
	);

	return embed({
		category: "info",
		title: `Central de ajuda da ${botName()}`,
		description: [
			`Tudo aqui funciona como comando slash **e** com o prefixo ${inlineCode(prefix)}.`,
			"",
			"Escolha uma categoria no menu abaixo para navegar.",
			...partnerLines(client),
		].join("\n"),
		thumbnail: client.user?.displayAvatarURL(),
		fields: [
			{
				name: `${KV_EMOJIS.grafico} Comandos`,
				value: `> **${visible.length}** comandos e **${subcommands}** subcomandos em **${categories.length}** categorias.`,
			},
			{
				name: `${KV_EMOJIS.canal} Prefixo aqui`,
				value: `> ${inlineCode(prefix)} — mude no painel com \`/painel\`. Mencionar a Kurova também funciona.`,
			},
			{
				name: `${KV_EMOJIS.ajuda} Categorias`,
				value: `> ${categories.map((category) => `${categoryEmoji(category)} **${categoryLabel(category)}**`).join(" • ")}`,
			},
			...dashboardField(client),
			{
				name: `${KV_EMOJIS.sugestao} Feedback`,
				value: "> Use `/feedback sugerir` ou `/feedback relatar-erro` para dizer o que corrigir depois.",
			},
		],
		footer: `Mostrando comandos ${surface === "slash" ? "slash" : "com prefixo"}`,
	});
}

/** The note beside the link row's Run your own copy button, when this copy names a host. */
function partnerLines(client: TestifyClient): string[] {
	const partner = partnerLink(client.env, "help");
	return partner === null ? [] : ["", partnerNote(partner)];
}

/** Only when the dashboard is actually running: a link to nothing is worse than no link. */
function dashboardField(client: TestifyClient): { name: string; value: string }[] {
	const url = dashboardUrl(client.env);
	if (url === null) return [];

	return [
		{
			name: `${KV_EMOJIS.servidor} Configure no navegador`,
			value: `> Tudo abaixo pode ser configurado em ${url} — entre com o Discord e escolha seu servidor.`,
		},
	];
}

export function categoryPage(
	client: TestifyClient,
	category: Category,
	page: number,
	surface: Surface,
	prefix: string,
): EmbedBuilder {
	const pages = pagesOf(client, category);
	const current = Math.min(Math.max(0, page), pages.length - 1);

	return embed({
		category,
		title: `${categoryEmoji(category)} ${categoryLabel(category)}`,
		description: `Aqui está tudo em ${categoryLabel(category).toLowerCase()}.`,
		fields: (pages[current] ?? []).map((command) => {
			const subs = subcommandsOf(command).filter((sub) => sub.panelOnly !== true);
			const aliases = [...(command.aliases ?? []), ...subs.flatMap((sub) => sub.aliases ?? [])];

			const lines = [`> ${ptDescription(command.name, command.description)}`];

			if (subs.length > 0) {
				lines.push("", "**Subcomandos**");
				for (const sub of subs.slice(0, 10)) {
					lines.push(
						`> ${inlineCode(`${usage(command, surface, prefix)} ${ptName(sub.name)}`)} — ${ptDescription(stringKey(command.name, sub.name), sub.description)}`,
					);
				}
				if (subs.length > 10) lines.push(`> …e mais ${subs.length - 10}.`);
			}

			if (surface === "prefix" && aliases.length > 0) {
				lines.push("", `**Também** ${aliases.map((alias) => inlineCode(`${prefix}${alias}`)).join(", ")}`);
			}

			return {
				name: `${commandEmoji(command.name) ?? categoryEmoji(category)} ${usage(command, surface, prefix)}`,
				value: truncate(lines.join("\n"), 1_000),
				inline: false,
			};
		}),
		footer: `${categoryLabel(category)} • Página ${current + 1} de ${pages.length}`,
	});
}

export function commandPage(command: Command, surface: Surface, prefix: string): EmbedBuilder {
	const subs = subcommandsOf(command).filter((sub) => sub.panelOnly !== true);

	return embed({
		category: command.category,
		title: `${commandEmoji(command.name) ?? categoryEmoji(command.category)} ${usage(command, surface, prefix)}`,
		description: ptDescription(command.name, command.description),
		fields: [
			{ name: "Categoria", value: categoryLabel(command.category), inline: true },
			{
				name: "Uso",
				value: `\`/${ptName(command.name)}\` ou ${inlineCode(`${prefix}${ptName(command.name)}`)}`,
				inline: true,
			},
			...(command.cooldown !== undefined
				? [{ name: "Tempo de espera", value: formatDuration(command.cooldown), inline: true }]
				: []),
			...(command.aliases?.length
				? [{ name: "Apelidos", value: command.aliases.map((alias) => inlineCode(`${prefix}${alias}`)).join(", ") }]
				: []),
			...(command.options?.length
				? [
						{
							name: "Opções",
							value: command.options
								.map(
									(o) =>
										`\`${ptName(o.name)}\`${o.required === true ? " (obrigatória)" : ""} — ${ptDescription(stringKey(command.name, undefined, o.name), o.description)}`,
								)
								.join("\n"),
						},
					]
				: []),
			...(subs.length > 0
				? [
						{
							name: "Subcomandos",
							value: truncate(
								subs
									.map(
										(sub) =>
											`\`${ptName(sub.name)}\` — ${ptDescription(stringKey(command.name, sub.name), sub.description)}`,
									)
									.join("\n"),
								1_000,
							),
						},
					]
				: []),
		],
	});
}

/** The commands people reach for first, as buttons on the front page; `bans` is where `/banir` lives. */
const MOST_USED: { name: string; label: string }[] = [
	{ name: "userinfo", label: "/userinfo" },
	{ name: "serverinfo", label: "/serverinfo" },
	{ name: "bans", label: "/banir" },
	{ name: "panel", label: "/painel" },
	{ name: "rank", label: "/rank" },
];

/**
 * The front page, search first: what are you looking for, the most used commands as buttons,
 * the first categories in a grid, and every category in the menu below.
 */
export function helpHomeMessage(client: TestifyClient, surface: Surface, prefix: string, ownerId: string) {
	const categories = populatedCategories(client);
	const visible = visibleCommands(client);
	const search = surface === "slash" ? "`/ajuda busca:` palavra" : `${inlineCode(`${prefix}ajuda`)} palavra`;
	const head = [
		`-# ${botName()}  •  busca de comandos`,
		"## O que você procura?",
		`\`banir, ticket, nível, cargo…\` — busque com ${search}`,
	].join("\n");
	const avatar = client.user?.displayAvatarURL();

	const mostUsed = MOST_USED.filter((entry) => {
		const command = client.commands.get(entry.name);
		return command !== undefined && isListed(command);
	}).map((entry) => {
		const emoji = commandEmoji(entry.name);
		return button({
			id: customId("help", "cmd", surface, entry.name, ownerId),
			label: entry.label,
			...(emoji === undefined ? {} : { emoji }),
		});
	});

	const grid: Row[] = [];
	const shown = categories.slice(0, 6);
	for (let start = 0; start < shown.length; start += 2) {
		grid.push(
			row(
				...shown.slice(start, start + 2).map((category) =>
					button({
						id: customId("help", "cat", surface, category, ownerId),
						label: categoryLabel(category),
						emoji: categoryEmoji(category),
					}),
				),
			),
		);
	}

	return containerMessage(
		container({
			parts: [
				avatar === undefined ? text(head) : sectionWithThumbnail(head, avatar, botName()),
				...(mostUsed.length > 0 ? [text("**Mais usados**"), row(...mostUsed)] : []),
				divider(),
				text("**Ou navegue por categoria**"),
				...grid,
				categoryMenu(client, surface, null, ownerId, "Todas as categorias"),
				...helpLinks(client),
				text(`-# ${String(visible.length)} comandos  •  prefixo ${inlineCode(prefix)}  •  só você controla este menu`),
			],
		}),
	);
}

export function categoryMenu(
	client: TestifyClient,
	surface: Surface,
	chosen: Category | null,
	ownerId: string,
	placeholder = "Escolha uma categoria",
): Row {
	const options = [
		option({
			label: "Central de ajuda",
			description: "Voltar para a página inicial.",
			value: HELP_HOME,
			emoji: KV_EMOJIS.ajuda,
			selected: chosen === null,
		}),
		...populatedCategories(client).map((category) =>
			option({
				label: categoryLabel(category),
				description: `${String(commandsInCategory(client, category).length)} comandos`,
				value: category,
				emoji: categoryEmoji(category),
				selected: category === chosen,
			}),
		),
	];

	return row(select({ id: customId("help", "pick", surface, ownerId), placeholder, options }));
}

export function categoryControls(
	category: Category,
	page: number,
	totalPages: number,
	surface: Surface,
	ownerId: string,
): Row {
	const other: Surface = surface === "slash" ? "prefix" : "slash";

	return row(
		button({
			// The slot keeps Previous and Next apart when both clamp to the same page, as on a one-page category.
			id: customId("help", "page", surface, category, Math.max(0, page - 1), "prev", ownerId),
			emoji: theme.emoji.previous,
			disabled: page <= 0,
		}),
		button({
			id: customId("help", "noop", surface, category, page, ownerId),
			label: `${page + 1} / ${totalPages}`,
			disabled: true,
		}),
		button({
			id: customId("help", "page", surface, category, Math.min(totalPages - 1, page + 1), "next", ownerId),
			emoji: theme.emoji.next,
			disabled: page >= totalPages - 1,
		}),
		button({
			id: customId("help", "swap", other, category, page, ownerId),
			label: other === "slash" ? "Mostrar slash" : "Mostrar prefixo",
			style: ButtonStyle.Primary,
		}),
	);
}

/** A help page as it goes out: a Components V2 container with no coloured stripe down its side. */
export function helpMessage(page: EmbedBuilder, rows: Row[] = []) {
	return containerPayload({ embeds: [page], components: rows }, { accent: null });
}

/** No links configured means no row at all: Discord refuses an empty one. */
export function helpLinks(client: TestifyClient): Row[] {
	const partner = partnerLink(client.env, "help");
	const buttons = [...projectLinkButtons(), ...(partner === null ? [] : [partnerButton(partner)])];
	return buttons.length === 0 ? [] : [row(...buttons)];
}

export function resolveCategory(value: string): Category | null {
	if (isCategory(value)) return value;
	const folded = value
		.normalize("NFD")
		.replace(/\p{Diacritic}/gu, "")
		.toLowerCase();
	return (
		ALL_CATEGORIES.find(
			(category) =>
				categoryLabel(category)
					.normalize("NFD")
					.replace(/\p{Diacritic}/gu, "")
					.toLowerCase() === folded,
		) ?? null
	);
}

export function resolveSurface(value: string | undefined): Surface {
	return value === "prefix" ? "prefix" : "slash";
}
