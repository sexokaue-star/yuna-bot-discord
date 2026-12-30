import bugReport from "@commands/developer/subcommands/bugReport.command";
import suggest from "@commands/developer/subcommands/suggest.command";
import { asSubcommand, defineCommand } from "@core/command";

export default defineCommand({
	name: "feedback",
	description: "Report a bug or send a suggestion to the developers.",
	category: "developer",
	private: true,

	subcommands: [asSubcommand(bugReport, ["relatar-erro"]), asSubcommand(suggest, ["sugerir"])],
});
