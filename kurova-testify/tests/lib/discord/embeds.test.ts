import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { embed, refusalEmbed, withPageFooter } from "@lib/discord/embeds.util";

describe("embed", () => {
	/** Embeds are the one shape that carries colour: explicit colour, then category, then the default. */
	it("keeps the colour it is given", () => {
		expect(embed({ category: "levelling" }).data.color).toBe(0xeb459e);
		expect(embed({ category: "levelling", colour: "Red" }).data.color).toBe(0xed4245);
		expect(embed({}).data.color).toBe(0);
	});

	it("always sets a footer, because Discord rejects an empty one", () => {
		expect(embed({}).data.footer?.text).toBe(botName());
		expect(embed({ footer: " " }).data.footer?.text).toBe(botName());
		expect(embed({ footer: "Page 1" }).data.footer?.text).toBe("Page 1");
	});

	it("clamps a description Discord would reject", () => {
		const built = embed({ description: "x".repeat(5_000) });
		expect(built.data.description?.length).toBeLessThanOrEqual(4_096);
	});

	/** Text from a name or another server can be empty, and discord.js throws on an empty title rather than leaving it out. */
	it("leaves out an empty title, description or author instead of throwing", () => {
		const built = embed({ title: "", description: " ", author: { name: "" } });

		expect(built.data.title).toBeUndefined();
		expect(built.data.description).toBeUndefined();
		expect(built.data.author).toBeUndefined();
	});

	/** Discord refuses the whole message for a field with nothing in it, and discord.js does not notice first. */
	it("leaves out a field with no value, and gives one with no name an invisible one", () => {
		const built = embed({
			fields: [
				{ name: "Topic", value: " " },
				{ name: "", value: "Kept" },
			],
		});

		expect(built.data.fields).toEqual([{ name: "\u200b", value: "Kept" }]);
	});

	it("can turn the timestamp off", () => {
		expect(embed({ timestamp: false }).data.timestamp).toBeUndefined();
		expect(embed({}).data.timestamp).toBeDefined();
	});
});

describe("withPageFooter", () => {
	it("keeps the footer's words and its picture", () => {
		const paged = withPageFooter(embed({ footer: "Requested by Sam", footerIcon: "https://a.test/s.png" }), 1, 5);

		expect(paged.data.footer).toEqual({ text: "Página 2 de 5 • Requested by Sam", icon_url: "https://a.test/s.png" });
	});
});

describe("refusalEmbed", () => {
	it("keeps a plain refusal as an error", () => {
		expect(refusalEmbed("Nope.").data.description).toBe(`${theme.emoji.error} Nope.`);
	});

	it("gives a titled refusal its own heading and no error cross", () => {
		const data = refusalEmbed({ title: "Under maintenance", message: "Back later." }).data;

		expect(data.title).toBe("Under maintenance");
		expect(data.description).toBe("Back later.");
	});
});
