import { PermissionFlagsBits } from "discord.js";
import ban from "@commands/moderation/subcommands/ban.command";
import unban from "@commands/moderation/subcommands/unban.command";
import { asSubcommand, defineCommand } from "@core/command";

export default defineCommand({
	name: "bans",
	description: "Ban or unban a member.",
	category: "moderation",
	guildOnly: true,
	permissions: [PermissionFlagsBits.BanMembers],
	botPermissions: [PermissionFlagsBits.BanMembers],

	subcommands: [asSubcommand(ban, ["banir"]), asSubcommand(unban, ["desbanir"])],
});
