import { Collection, MessageFlags } from "discord.js";
import { INSTANCE_DEFAULTS, useInstance } from "@config/instance";
import { parseCustomId } from "@core/button";
import { type TestifyClient } from "@core/client";
import { defineCommand } from "@core/command";
import {
	categoryControls,
	categoryPage,
	commandPage,
	helpHome,
	helpHomeMessage,
	helpMessage,
	helpLinks,
	resolveCategory,
} from "@lib/info/helpPages.util";
import { createMockClient } from "@tests/helpers/mocks";

function clientWith(count: number, category: "fun" | "owner" = "fun"): TestifyClient {
	const commands = new Collection<string, ReturnType<typeof defineCommand>>();

	for (let index = 0; index < count; index += 1) {
		commands.set(
			`cmd${index}`,
			defineCommand({ name: `cmd${index}`, description: `Command ${index}.`, category, run: jest.fn() }),
		);
	}

	return createMockClient({ commands });
}

describe("the page controls", () => {
	const OWNER = "100000000000000001";
	const idsOf = (controls: ReturnType<typeof categoryControls>) =>
		controls.toJSON().components.map((part) => (part as { custom_id: string }).custom_id);

	/** On a one-page category Previous and Next both point at page 0, and Discord refused the whole reply. */
	it("never gives two buttons the same id, however many pages there are", () => {
		for (const total of [1, 2, 5]) {
			for (let page = 0; page < total; page += 1) {
				const ids = idsOf(categoryControls("fun", page, total, "slash", OWNER));
				expect(new Set(ids).size).toBe(ids.length);
			}
		}
	});

	it("still reads the page to go to, and keeps the owner last", () => {
		const [previous, , next] = idsOf(categoryControls("fun", 1, 3, "slash", OWNER)).map(parseCustomId);

		expect(previous).toMatchObject({ action: "page", args: ["slash", "fun", "0", "prev", OWNER] });
		expect(next).toMatchObject({ action: "page", args: ["slash", "fun", "2", "next", OWNER] });
	});
});

describe("helpMessage", () => {
	/** A container, select menu inside it, and no coloured stripe down the side. */
	it("wraps a page in a stripeless V2 container", () => {
		const client = clientWith(3);
		const payload = helpMessage(helpHome(client, "slash", "!"));
		expect(payload.flags).toBe(MessageFlags.IsComponentsV2);
		const built = payload.components[0]!.toJSON() as unknown as Record<string, unknown>;
		expect(built.accent_color).toBeUndefined();
		expect(JSON.stringify(built)).toContain("Central de ajuda");
	});
});

describe("the search-first front page", () => {
	it("asks what you are looking for, with most-used and category buttons and no stripe", () => {
		const commands = new Collection(
			["userinfo", "serverinfo", "bans", "ticket", "rank"].map((name) => [
				name,
				defineCommand({ name, description: `${name}.`, category: "info" as const, run: jest.fn() }),
			]),
		);
		const payload = helpHomeMessage(createMockClient({ commands }), "slash", "k!", "100000000000000001");
		const built = JSON.stringify(payload.components[0]!.toJSON());

		expect(payload.flags).toBe(MessageFlags.IsComponentsV2);
		expect(built).toContain("O que você procura?");
		expect(built).toContain("Mais usados");
		expect(built).toContain("/banir");
		expect(built).toContain("Ou navegue por categoria");
		expect(built).toContain("Todas as categorias");
		expect(built).not.toContain("accent_color");
	});
});

describe("what the pages say", () => {
	it("shows the prefix on the front page", () => {
		expect(JSON.stringify(helpHome(clientWith(3), "slash", "!"))).toContain("!");
	});
});

describe("the front page's hosting partner", () => {
	afterEach(() => {
		useInstance(INSTANCE_DEFAULTS);
	});

	const labels = (client: TestifyClient) =>
		helpLinks(client).flatMap((row) => row.toJSON().components.map((part) => (part as { label: string }).label));

	it("shows neither the button nor the note on a copy that names no host", () => {
		const client = clientWith(1);

		expect(labels(client)).not.toContain("Run your own copy");
		expect(helpHome(client, "slash", "!").toJSON().description).not.toContain("affiliate link");
	});

	it("never shows the hosting partner button or note", () => {
		useInstance({ ...INSTANCE_DEFAULTS, hostingPartner: { name: "Blip Host", url: "https://bliphost.com/r/abc" } });
		const client = clientWith(1);

		expect(labels(client)).not.toContain("Hospede sua própria cópia");
		expect(helpHome(client, "slash", "!").toJSON().description).not.toContain("Blip Host");
	});
});

describe("resolving what the user asked for", () => {
	it("accepts a real category and rejects anything else", () => {
		expect(resolveCategory("fun")).toBe("fun");
		expect(resolveCategory("Diversão")).toBe("fun");
		expect(resolveCategory("moderacao")).toBe("moderation");
		expect(resolveCategory("nonsense")).toBeNull();
	});
});

describe("richer command pages", () => {
	const full = defineCommand({
		name: "ban",
		description: "Bans a member.",
		category: "moderation",
		aliases: ["hammer"],
		cooldown: 5_000,
		options: [
			{ name: "user", description: "Who to ban.", type: "user", required: true },
			{ name: "reason", description: "Why.", type: "string" },
		],
		run: () => Promise.resolve(),
	});

	const withSubs = defineCommand({
		name: "settings",
		description: "Server settings.",
		category: "settings",
		subcommands: Array.from({ length: 14 }, (_unused, index) => ({
			name: `sub${index}`,
			description: `Does thing ${index}.`,
			aliases: [`s${index}`],
			run: () => Promise.resolve(),
		})),
	});

	it("lists cooldown, aliases and options when a command has them", () => {
		const rendered = JSON.stringify(commandPage(full, "slash", "t?").toJSON());

		expect(rendered).toContain("Tempo de espera");
		expect(rendered).toContain("5s");
		expect(rendered).toContain("hammer");
		expect(rendered).toContain("(obrigatória)");
	});

	/** Discord caps a field at 1024 characters, so a long subcommand list has to stop. */
	it("caps a long subcommand list and says how many were hidden", () => {
		const client = createMockClient({
			commands: new Collection([["settings", withSubs]]),
		});

		const rendered = JSON.stringify(categoryPage(client, "settings", 0, "slash", "t?").toJSON());

		expect(rendered).toContain("…e mais 4");
	});

	it("lists prefix aliases only on the prefix surface", () => {
		const client = createMockClient({
			commands: new Collection([["ban", full]]),
		});

		expect(JSON.stringify(categoryPage(client, "moderation", 0, "prefix", "t?").toJSON())).toContain("**Também**");
		expect(JSON.stringify(categoryPage(client, "moderation", 0, "slash", "t?").toJSON())).not.toContain("**Também**");
	});
});
