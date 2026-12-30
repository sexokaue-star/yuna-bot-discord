import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { type PermissionResolvable, PermissionsBitField, type PermissionsString } from "discord.js";
import { format, resolveConfig } from "prettier";
import { loadRegistry } from "./registry";
import { ALL_CATEGORIES, categoryEmoji, categoryLabel, HIDDEN_CATEGORIES } from "@config/categories";
import { type Command, type Subcommand, subcommandsOf } from "@core/command";
import { permissionName } from "@core/language";
import { readCommandNameTranslations, readCommandTranslations } from "@core/commandLocales";
import { humanisePermission } from "@lib/format/format.util";

/** Writes docs/commands.md from the commands on disk, so the list cannot go stale. */

const client = loadRegistry();

const commands = [...client.commands.values()];
const shown = ALL_CATEGORIES.filter((category) => !HIDDEN_CATEGORIES.includes(category));
const listed = commands.filter((command) => command.panelOnly !== true && shown.includes(command.category));
const subcommandCount = listed.reduce(
	(total, command) => total + subcommandsOf(command).filter((sub) => sub.panelOnly !== true).length,
	0,
);
const aliasesOf = (command: Command): string[] => [
	...(command.aliases ?? []),
	...subcommandsOf(command)
		.filter((sub) => sub.panelOnly !== true)
		.flatMap((sub) => sub.aliases ?? []),
];
const aliasCount = listed.reduce((total, command) => total + aliasesOf(command).length, 0);

type DocLanguage = "en" | "pt";

const ENGLISH_CATEGORIES: Record<string, string> = {
	community: "Community",
	economy: "Economy",
	casino: "Casino",
	fun: "Fun",
	games: "Games",
	info: "Info",
	levelling: "Levelling",
	moderation: "Moderation",
	settings: "Settings",
	tickets: "Tickets",
	giveaway: "Giveaways",
	developer: "Feedback",
	owner: "Owner",
};

const ptNames = readCommandNameTranslations().pt ?? {};
const ptDescriptions = readCommandTranslations().pt ?? {};

const MENU_DESCRIPTIONS_PT: Record<string, string> = {
	"Add to starboard": "Coloca uma mensagem nos destaques, tenha ela quantas estrelas tiver.",
	"Report message": "Envia uma mensagem, e o que há de errado com ela, para o canal de modmail do servidor.",
	"Time out": "Silencia um membro pelo tempo digitado em um formulário, exatamente como `/silenciar`.",
	Warn: "Adverte um membro, com o motivo digitado em um formulário, exatamente como `/advertir criar`.",
};

const nameOf = (language: DocLanguage, name: string): string => (language === "pt" ? (ptNames[name] ?? name) : name);
const descriptionOf = (language: DocLanguage, key: string, fallback: string): string =>
	language === "pt" ? (ptDescriptions[key] ?? fallback) : fallback;
const headingOf = (language: DocLanguage, category: (typeof shown)[number]): string =>
	`${categoryEmoji(category)} ${language === "pt" ? categoryLabel(category) : (ENGLISH_CATEGORIES[category] ?? categoryLabel(category))}`;

const badge = (label: string, value: number, colour: string): string =>
	`![${label}: ${value}](https://img.shields.io/badge/${encodeURIComponent(label)}-${value}-${colour}?style=for-the-badge)`;

const permissionsIn = (flags: PermissionResolvable[] = []): PermissionsString[] =>
	new PermissionsBitField(flags).toArray();

function label(permission: PermissionsString, language: DocLanguage = "en"): string {
	const words = language === "pt" ? permissionName("pt", permission) : humanisePermission(permission);
	return words.charAt(0).toUpperCase() + words.slice(1);
}

function needs(
	permissions: PermissionResolvable[] | undefined,
	subcommands: readonly Subcommand[] = [],
	language: DocLanguage = "en",
): string {
	const whole = permissionsIn(permissions);
	const bySubcommand = new Map<PermissionsString, string[]>();
	for (const sub of subcommands) {
		for (const permission of permissionsIn(sub.permissions)) {
			if (whole.includes(permission)) continue;
			bySubcommand.set(permission, [...(bySubcommand.get(permission) ?? []), `\`${nameOf(language, sub.name)}\``]);
		}
	}

	const names = [
		...whole.map((permission) => label(permission, language)),
		...[...bySubcommand].map(
			([permission, subs]) => `${label(permission, language)} ${language === "pt" ? "para" : "for"} ${subs.join(", ")}`,
		),
	];
	return names.length === 0 ? "—" : names.join("; ");
}

/** GitHub's heading anchor: symbols go, a variation selector and the space after an emoji stay. */
const anchor = (heading: string): string =>
	heading
		.toLowerCase()
		.replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, "")
		.replace(/\s/g, "-");

function build(language: DocLanguage): string[] {
	const pt = language === "pt";
	const prefix = pt ? "k!" : "k!";
	const lines: string[] = [
		'<div align="center">',
		"",
		pt ? "# 📋 Comandos" : "# 📋 Commands",
		"",
		pt
			? "**Todo comando funciona como `/nome` e como `k!nome` — uma implementação, dois jeitos de usar.**"
			: "**Every command works as `/name` and as `k!name` — one implementation, two ways in.**",
		"",
		[
			badge(pt ? "comandos" : "commands", listed.length, "8b5cf6"),
			badge(pt ? "subcomandos" : "subcommands", subcommandCount, "0ea5e9"),
			badge(pt ? "apelidos de prefixo" : "prefix aliases", aliasCount, "16a34a"),
		].join(" "),
		"",
		"</div>",
		"",
		"> [!NOTE]",
		pt
			? "> Este arquivo é gerado por `npm run docs:commands` a partir dos próprios comandos — edite os comandos, não este arquivo."
			: "> This file is generated by `npm run docs:commands` from the commands themselves — edit the commands, not this.",
		pt
			? "> Comandos só do dono ficam de fora. Use `/ajuda` no Discord para a versão navegável."
			: "> Owner-only commands are left out. Run `/help` in Discord for the browsable version.",
		"",
		pt ? "| Categoria | Comandos | Subcomandos |" : "| Category | Commands | Subcommands |",
		"| --- | :---: | :---: |",
	];

	for (const category of shown) {
		const inCategory = listed.filter((command) => command.category === category);
		if (inCategory.length === 0) continue;
		const heading = headingOf(language, category);
		const subs = inCategory.reduce(
			(total, command) => total + subcommandsOf(command).filter((sub) => sub.panelOnly !== true).length,
			0,
		);
		lines.push(`| [${heading}](#${anchor(heading)}) | ${inCategory.length} | ${subs} |`);
	}

	lines.push("");

	for (const category of shown) {
		const inCategory = listed
			.filter((command) => command.category === category)
			.sort((a, b) => nameOf(language, a.name).localeCompare(nameOf(language, b.name)));
		if (inCategory.length === 0) continue;

		lines.push(`## ${headingOf(language, category)}`, "");
		lines.push(
			pt
				? "| Comando | Descrição | Subcomandos | Apelidos de prefixo | Precisa de |"
				: "| Command | Description | Subcommands | Prefix aliases | Needs |",
			"| --- | --- | --- | --- | --- |",
		);

		for (const command of inCategory) {
			const subcommands = subcommandsOf(command)
				.filter((sub) => sub.panelOnly !== true)
				.map((sub) => `\`${nameOf(language, sub.name)}\``)
				.join(", ");
			const aliasNames = aliasesOf(command);
			if (pt && nameOf(language, command.name) !== command.name) aliasNames.unshift(nameOf(language, command.name));
			const aliases = aliasNames.map((alias) => `\`${prefix}${alias}\``).join(", ");

			lines.push(
				`| \`/${nameOf(language, command.name)}\` | ${descriptionOf(language, command.name, command.description)} | ${subcommands || "—"} | ${aliases || "—"} | ${needs(command.permissions, subcommandsOf(command), language)} |`,
			);
		}

		lines.push("");
	}

	const menus = [...client.contextMenus.values()].sort((a, b) => a.name.localeCompare(b.name));
	if (menus.length > 0) {
		lines.push(
			pt ? "## 🖱️ Ações do botão direito" : "## 🖱️ Right-click actions",
			"",
			pt
				? "Em um servidor, clique com o botão direito em um membro ou em uma mensagem (ou segure no celular) e abra **Apps**."
				: "In a server, right-click a member or a message (or long-press it on a phone) and open **Apps**.",
			"",
			pt ? "| Ação | Em | O que faz | Precisa de |" : "| Action | On | What it does | Needs |",
			"| --- | --- | --- | --- |",
		);
		for (const menu of menus) {
			const menuName = pt ? (ptDescriptions[`menu: ${menu.name}`] ?? menu.name) : menu.name;
			const menuDescription = pt ? (MENU_DESCRIPTIONS_PT[menu.name] ?? menu.description) : menu.description;
			const on = menu.type === "user" ? (pt ? "Um membro" : "A member") : pt ? "Uma mensagem" : "A message";
			lines.push(`| **${menuName}** | ${on} | ${menuDescription} | ${needs(menu.permissions, [], language)} |`);
		}
		lines.push("");
	}

	return lines;
}

async function main(): Promise<void> {
	for (const [language, file] of [
		["en", "commands.md"],
		["pt", "commands.pt.md"],
	] as const) {
		const target = resolve(process.cwd(), "docs", file);
		// Formatted here, so the file passes `format:check` the moment it is written.
		const formatted = await format(`${build(language).join("\n")}\n`, {
			...(await resolveConfig(target)),
			parser: "markdown",
		});
		writeFileSync(target, formatted, "utf8");
		console.log(`Wrote docs/${file} with ${listed.length} commands.`);
	}
}

main().catch((error: unknown) => {
	console.error(error);
	process.exit(1);
});
