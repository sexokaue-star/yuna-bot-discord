import directMessage from "@commands/owner/subcommands/directMessage.command";
import evalCommand from "@commands/owner/subcommands/eval.command";
import flushLogs from "@commands/owner/subcommands/flushLogs.command";
import guildList from "@commands/owner/subcommands/guildList.command";
import resetTimes from "@commands/owner/subcommands/resetTimes.command";
import { asSubcommand, defineCommand } from "@core/command";

export default defineCommand({
	name: "owner",
	description: "Owner-only tools.",
	category: "owner",
	ownerOnly: true,
	private: true,

	subcommands: [
		asSubcommand(directMessage),
		asSubcommand(evalCommand, ["avaliar-codigo"]),
		asSubcommand(flushLogs, ["limpar-registros"]),
		asSubcommand(guildList, ["lista-servidores"]),
		asSubcommand(resetTimes, ["resetar-tempos"]),
	],
});
