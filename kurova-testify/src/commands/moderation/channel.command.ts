import { PermissionFlagsBits } from "discord.js";
import lock from "@commands/moderation/subcommands/lock.command";
import unlock from "@commands/moderation/subcommands/unlock.command";
import { asSubcommand, defineCommand } from "@core/command";

export default defineCommand({
	name: "channel",
	description: "Lock or unlock a channel.",
	category: "moderation",
	guildOnly: true,
	permissions: [PermissionFlagsBits.ManageChannels],
	botPermissions: [PermissionFlagsBits.ManageRoles],

	subcommands: [asSubcommand(lock, ["trancar"]), asSubcommand(unlock, ["destrancar"])],
});
