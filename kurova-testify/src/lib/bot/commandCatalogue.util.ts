import { PermissionsBitField, type PermissionResolvable } from "discord.js";
import { type Command, type CommandOption, stringKey, type Subcommand } from "@core/command";
import { descriptionLocalizationsFor, nameLocalizationsFor } from "@core/commandLocales";
import {
	type CommandCatalogue,
	type CommandOptionSummary,
	type CommandSummary,
	type SubcommandSummary,
} from "@testify/shared";

/** Turns the live command registry into the shape the dashboard reads. */

function optionOf(command: string, sub: string | undefined, option: CommandOption): CommandOptionSummary {
	return {
		name: option.name,
		nameLocalizations: nameLocalizationsFor(option.name),
		description: option.description,
		descriptionLocalizations: descriptionLocalizationsFor(stringKey(command, sub, option.name)),
		type: option.type,
		required: option.required ?? false,
		choices: option.choices ?? [],
		min: option.min ?? null,
		max: option.max ?? null,
	};
}

function subcommandOf(command: string, subcommand: Subcommand): SubcommandSummary {
	return {
		name: subcommand.name,
		nameLocalizations: nameLocalizationsFor(subcommand.name),
		description: subcommand.description,
		descriptionLocalizations: descriptionLocalizationsFor(stringKey(command, subcommand.name)),
		aliases: subcommand.aliases ?? [],
		options: (subcommand.options ?? []).map((option) => optionOf(command, subcommand.name, option)),
	};
}

/** Discord's own names for the flags, `ManageGuild` and so on, which each surface turns into words of its own. */
function permissionNames(permissions: PermissionResolvable[] | undefined): string[] {
	if (permissions === undefined || permissions.length === 0) return [];

	return new PermissionsBitField(permissions).toArray();
}

export function summariseCommand(command: Command): CommandSummary {
	return {
		name: command.name,
		nameLocalizations: nameLocalizationsFor(command.name),
		description: command.description,
		descriptionLocalizations: descriptionLocalizationsFor(command.name),
		category: command.category,
		aliases: command.aliases ?? [],
		subcommands: (command.subcommands ?? [])
			.filter((sub) => sub.panelOnly !== true)
			.map((sub) => subcommandOf(command.name, sub)),
		options: (command.options ?? []).map((option) => optionOf(command.name, undefined, option)),
		permissions: permissionNames(command.permissions),
		botPermissions: permissionNames(command.botPermissions),
		cooldownMs: command.cooldown ?? null,
		guildOnly: command.guildOnly ?? false,
		ownerOnly: command.ownerOnly ?? false,
		nsfw: command.nsfw ?? false,
	};
}

/** Owner commands are left out for everybody else rather than shown disabled. */
export function buildCatalogue(
	commands: Iterable<Command>,
	options: { prefix: string; includeOwnerOnly: boolean },
): CommandCatalogue {
	const summaries = [...commands]
		.filter((command) => command.panelOnly !== true && (options.includeOwnerOnly || command.ownerOnly !== true))
		.map(summariseCommand)
		.sort((left, right) => left.name.localeCompare(right.name));

	return {
		commands: summaries,
		categories: [...new Set(summaries.map((command) => command.category))].sort((left, right) =>
			left.localeCompare(right),
		),
		prefix: options.prefix,
	};
}
