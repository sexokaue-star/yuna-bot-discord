import { Collection } from "discord.js";
import { type TestifyClient } from "@core/client";
import { subcommandsOf } from "@core/command";
import { loadEverything } from "@core/loader";
import { createLogger } from "@core/logger";

const client = {
	commands: new Collection(),
	aliases: new Collection(),
	buttons: new Collection(),
	contextMenus: new Collection(),
	messageHandlers: [],
	logger: createLogger("fatal", false),
	on: () => undefined,
	once: () => undefined,
} as unknown as TestifyClient;
loadEverything(client);

function privateNames(): string[] {
	const names: string[] = [];
	for (const command of client.commands.values()) {
		if (command.private === true) names.push(command.name);
		for (const sub of subcommandsOf(command)) {
			if (command.private !== true && sub.private === true) names.push(`${command.name} ${sub.name}`);
		}
	}
	return names.sort();
}

describe("which commands answer privately", () => {
	/** Agreed command by command, so a server is not flooded and nothing meant to be seen goes missing. */
	it("is exactly the agreed list", () => {
		expect(privateNames()).toEqual(
			[
				"add",
				"afk",
				"announce",
				"anti-link",
				"appeals",
				"ask",
				"audit-logging",
				"auto-responder",
				"auto-role",
				"automod",
				"birthday list",
				"birthday remove",
				"birthday set",
				"birthday settings",
				"blacklist",
				"bot",
				"bot-notifications",
				"bot-stats-channel",
				"calculate",
				"case list",
				"case log",
				"case view",
				"clear",
				"counting",
				"create",
				"delete-my-data",
				"feedback",
				"giveaway",
				"help",
				"idea settings",
				"idea submit",
				"impersonate",
				"invites settings",
				"levelling",
				"member-count",
				"modmail open",
				"modmail settings",
				"nickname",
				"permissions",
				"owner",
				"ping",
				"prefix",
				"privacy",
				"profile",
				"honeypot",
				"raid-protection",
				"remind list",
				"remind me",
				"reset",
				"role",
				"role-menu",
				"roleinfo",
				"say",
				"serverinfo",
				"shardlens",
				"softban list",
				"starboard",
				"schedule add",
				"schedule list",
				"sticky-message",
				"temp-voice",
				"ticket",
				"verify",
				"voice-stats",
				"warn punishments",
				"welcome",
			].sort(),
		);
	});
});
