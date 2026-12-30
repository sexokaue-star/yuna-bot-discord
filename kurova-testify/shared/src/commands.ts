type CommandOptionType = "string" | "integer" | "number" | "boolean" | "user" | "channel" | "role" | "attachment";

export interface CommandOptionSummary {
	name: string;
	nameLocalizations?: Record<string, string> | undefined;
	description: string;
	descriptionLocalizations?: Record<string, string> | undefined;
	type: CommandOptionType;
	required: boolean;
	choices: { name: string; value: string | number }[];
	min: number | null;
	max: number | null;
}

export interface SubcommandSummary {
	name: string;
	nameLocalizations?: Record<string, string> | undefined;
	description: string;
	descriptionLocalizations?: Record<string, string> | undefined;
	aliases: string[];
	options: CommandOptionSummary[];
}

export interface CommandSummary {
	name: string;
	nameLocalizations?: Record<string, string> | undefined;
	description: string;
	descriptionLocalizations?: Record<string, string> | undefined;
	category: string;
	aliases: string[];
	subcommands: SubcommandSummary[];
	options: CommandOptionSummary[];
	permissions: string[];
	botPermissions: string[];
	cooldownMs: number | null;
	guildOnly: boolean;
	ownerOnly: boolean;
	nsfw: boolean;
}

export interface CommandCatalogue {
	commands: CommandSummary[];
	categories: string[];
	prefix: string;
}

export function countSubcommands(commands: CommandSummary[]): number {
	return commands.reduce((total, command) => total + command.subcommands.length, 0);
}

export function localizedCommandName(
	command: Pick<CommandSummary, "name" | "nameLocalizations">,
	language: string,
): string {
	return command.nameLocalizations?.[language] ?? command.name;
}

export function localizedCommandDescription(
	command: Pick<CommandSummary, "description" | "descriptionLocalizations">,
	language: string,
): string {
	return command.descriptionLocalizations?.[language] ?? command.description;
}

export function matchesSearch(command: CommandSummary, search: string): boolean {
	const term = search.trim().toLowerCase();
	if (term === "") return true;

	const haystack = [
		command.name,
		command.description,
		...Object.values(command.nameLocalizations ?? {}),
		...Object.values(command.descriptionLocalizations ?? {}),
		...command.aliases,
		...command.subcommands.flatMap((subcommand) => [
			subcommand.name,
			subcommand.description,
			...Object.values(subcommand.nameLocalizations ?? {}),
			...Object.values(subcommand.descriptionLocalizations ?? {}),
		]),
		...command.options.flatMap((option) => [option.name, ...Object.values(option.nameLocalizations ?? {})]),
	];

	return haystack.some((value) => value.toLowerCase().includes(term));
}
