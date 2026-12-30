import { PermissionFlagsBits } from "discord.js";
import mute from "@commands/moderation/subcommands/mute.command";
import unmute from "@commands/moderation/subcommands/unmute.command";
import { asSubcommand, defineCommand } from "@core/command";

export default defineCommand({
	name: "silence",
	description: "Time a member out, or lift their timeout.",
	category: "moderation",
	guildOnly: true,
	permissions: [PermissionFlagsBits.ModerateMembers],
	botPermissions: [PermissionFlagsBits.ModerateMembers],

	subcommands: [asSubcommand(mute, ["silenciar"]), asSubcommand(unmute, ["dessilenciar"])],
});
