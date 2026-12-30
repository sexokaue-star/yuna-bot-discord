import { PermissionFlagsBits } from "discord.js";
import { type Command } from "@core/command";
import { commandReference, fillPlaceholders, loadArticles, parseArticle } from "@lib/support/supportArticles.util";

const ARTICLE = [
	"---",
	"id: add-the-bot",
	"title: Adding {bot}",
	"topic: getting-started",
	"keywords: add, invite",
	"questions: How do I add it? | How do I invite it?",
	"commands: help",
	"related: sign-in",
	"featured: true",
	"---",
	"Press **Add**. A message earns {fact:levelling.xpMin} XP.",
	"",
].join("\n");

describe("parseArticle", () => {
	it("refuses an article that is malformed in any way", () => {
		const broken: [string, string, string][] = [
			["no frontmatter", "add-the-bot.md", "Just a body."],
			["an id that is not the file name", "other.md", ARTICLE],
			["an id that is not a slug", "Bad Id.md", ARTICLE.replace("id: add-the-bot", "id: Bad Id")],
			["a topic that does not exist", "add-the-bot.md", ARTICLE.replace("topic: getting-started", "topic: gossip")],
			["an unknown field", "add-the-bot.md", ARTICLE.replace("featured: true", "secret: yes")],
			["markup in the title", "add-the-bot.md", ARTICLE.replace("Adding {bot}", "<b>Adding</b>")],
			["an empty body", "add-the-bot.md", ARTICLE.replace(/---\nPress[\s\S]*$/, "---\n")],
			["a body past the limit", "add-the-bot.md", ARTICLE.replace("Press **Add**.", "a".repeat(3_001))],
			["a fact the code does not have", "add-the-bot.md", ARTICLE.replace("levelling.xpMin", "levelling.madeUp")],
		];

		expect(broken.filter(([, file, source]) => parseArticle(file, source).ok).map(([label]) => label)).toEqual([]);
	});
});

describe("loadArticles", () => {
	/** A broken article is skipped with a warning at start-up, so this is where its author learns of it. */
	it("parses every article in assets/support", () => {
		expect(loadArticles().filter((result) => !result.ok)).toEqual([]);
	});
});

function command(overrides: Partial<Command>): Command {
	return { name: "ban", description: "Bans a user from the server.", category: "moderation", ...overrides };
}

describe("commandReference", () => {
	it("lists each subcommand with its own usage, and the permission only it needs", () => {
		const page = commandReference(
			command({
				name: "giveaway",
				subcommands: [
					{ name: "start", description: "Start one.", options: [], run: jest.fn() },
					{ name: "delete", description: "Remove it.", permissions: [PermissionFlagsBits.ManageGuild], run: jest.fn() },
				],
			}),
		);

		expect(page).toContain("- `/giveaway start`: Start one.");
		expect(page).toContain("- `/giveaway delete`: Remove it. Precisa de **Gerenciar servidor**.");
	});
});

describe("fillPlaceholders", () => {
	const context = { bot: "Testify", prefix: "t?" };

	/** `String.replace` reads `$&` in a replacement string as "the match", which a server's prefix may well contain. */
	it("writes a prefix with a dollar sign in it literally", () => {
		expect(fillPlaceholders("{prefix}help", { ...context, prefix: "$&" })).toBe("$&help");
	});
});
