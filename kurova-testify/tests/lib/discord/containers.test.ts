import { ComponentType, MessageFlags } from "discord.js";
import { button, row } from "@lib/discord/components.util";
import {
	BLACK_ACCENT,
	container,
	containerMessage,
	containerPayload,
	sectionWithButton,
	text,
} from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";

const json = (builder: { toJSON(): unknown }): Record<string, unknown> => builder.toJSON() as Record<string, unknown>;

describe("containerMessage", () => {
	/** Discord rejects the message outright without this flag. */
	it("sets the Components V2 flag", () => {
		expect(containerMessage(container({ parts: [text("hi")] })).flags).toBe(MessageFlags.IsComponentsV2);
	});

	/** The flag makes `embeds` and `content` illegal, so the payload must not carry them. */
	it("carries only components, never embeds or content", () => {
		const payload = containerMessage(container({ parts: [text("hi")] })) as unknown as Record<string, unknown>;

		expect(Object.keys(payload).sort()).toEqual(["components", "flags"]);
	});
});

describe("the component limit", () => {
	it("counts a section as three, and refuses a message of more than 40", () => {
		const sections = (count: number) =>
			Array.from({ length: count }, (_, at) => sectionWithButton("x", button({ id: `a:${String(at)}`, label: "Buy" })));

		expect(() => containerMessage(container({ parts: sections(13) }))).not.toThrow();
		expect(() => containerMessage(container({ parts: [...sections(13), text("one more")] }))).toThrow(/has 41/);
	});
});

describe("sectionWithButton", () => {
	/** The point of V2: the control sits beside the thing it acts on. */
	it("puts the button on the section rather than in a row below", () => {
		const built = json(sectionWithButton("Buy me", button({ id: "a:b", label: "Buy" })));
		const accessory = built.accessory as { type: number; label: string };

		expect(accessory.type).toBe(ComponentType.Button);
		expect(accessory.label).toBe("Buy");
	});
});

describe("container", () => {
	/** Kurova's stripe is black whatever the panel is about or how it turned out. */
	it("is always black, by category, accent or neither", () => {
		expect(BLACK_ACCENT).toBe(0x000000);
		expect(json(container({ parts: [text("x")] })).accent_color).toBe(0);
		expect(json(container({ category: "economy", parts: [text("x")] })).accent_color).toBe(0);
		expect(json(container({ accent: "Red", parts: [text("x")] })).accent_color).toBe(0);
	});

	/** The help pages wear no stripe at all; `accent: null` is the only way to ask for that. */
	it("drops the stripe entirely for accent: null", () => {
		expect(json(container({ accent: null, parts: [text("x")] })).accent_color).toBeUndefined();
		const payload = containerPayload({ embeds: [embed({ title: "Help" })] }, { accent: null });
		expect(json(payload.components[0]!).accent_color).toBeUndefined();
	});
});

describe("containerPayload", () => {
	const built = embed({
		author: { name: "Sam" },
		title: "Balance",
		description: "For <@123>",
		fields: [{ name: "Wallet", value: "500", inline: true }],
		thumbnail: "https://a.test/avatar.png",
		image: "https://a.test/card.png",
		footer: "Page 1",
	});

	it("turns an embed and its rows into one black container, keeping ephemeral", () => {
		const payload = containerPayload({
			content: "hi <@999>",
			embeds: [built],
			components: [row(button({ id: "a:b", label: "Buy" }))],
			flags: MessageFlags.Ephemeral,
		}) as unknown as Record<string, unknown>;

		expect(payload.content).toBeUndefined();
		expect(payload.embeds).toBeUndefined();
		expect(payload.flags).toBe(MessageFlags.Ephemeral | MessageFlags.IsComponentsV2);

		const components = payload.components as { toJSON(): Record<string, unknown> }[];
		expect(components).toHaveLength(1);
		expect(components[0]!.toJSON().accent_color).toBe(0);

		const rendered = JSON.stringify(components[0]!.toJSON());
		for (const shown of ["Sam", "## Balance", "**Wallet:** 500", "-# Page 1", "avatar.png", "card.png", "Buy"]) {
			expect(rendered).toContain(shown);
		}
	});

	/** Heading, fields and small print sit in bands ruled apart; the footer keeps its -# subtext. */
	it("separates head, fields and footer with dividers", () => {
		const payload = containerPayload({ embeds: [built] });
		const parts = (payload.components[0]!.toJSON() as unknown as { components: { type: number; content?: string }[] })
			.components;
		const types = parts.map((part) => part.type);
		expect(types.filter((type) => type === ComponentType.Separator)).toHaveLength(2);
		expect(parts.map((part) => part.content ?? "").join("\n")).toContain("-# Page 1");
	});

	/** Inline fields keep label and value on one shared line, as the embed laid them out. */
	it("renders inline fields inline, grouped on one line", () => {
		const payload = containerPayload({
			embeds: [
				embed({
					title: "Saldo",
					fields: [
						{ name: "Carteira", value: "500", inline: true },
						{ name: "Banco", value: "1.000", inline: true },
						{ name: "Detalhes", value: "texto longo" },
					],
				}),
			],
		});
		const rendered = JSON.stringify(payload.components[0]!.toJSON());
		expect(rendered).toContain("**Carteira:** 500  •  **Banco:** 1.000");
		expect(rendered).toContain("**Detalhes**\\ntexto longo");
	});

	/** Unicode emoji wear the grey custom set; colour circles keep their meaning untouched. */
	it("swaps mapped unicode emoji for kv_* and leaves colour circles alone", () => {
		const payload = containerPayload({
			embeds: [embed({ title: "✅ Feito ⚠️", description: "🔴🟢⚫ ♠" })],
		});
		const rendered = JSON.stringify(payload.components[0]!.toJSON());
		expect(rendered).toContain("kv_sucesso");
		expect(rendered).toContain("kv_aviso");
		expect(rendered).toContain("🔴🟢⚫ ♠");
		expect(rendered).not.toContain("✅");
	});

	/** Embed text never pinged; content did. The conversion keeps exactly that. */
	it("pings only the users the content named, never the ones inside the embed", () => {
		const payload = containerPayload({ content: "hi <@999>", embeds: [built] }) as unknown as Record<string, unknown>;
		expect(payload.allowedMentions).toEqual({ parse: [], users: ["999"] });

		const embedOnly = containerPayload({ embeds: [built] }) as unknown as Record<string, unknown>;
		expect(embedOnly.allowedMentions).toEqual({ parse: [] });
	});

	it("leaves polls, empty payloads and already-V2 messages untouched", () => {
		const poll = { poll: { question: { text: "?" } } };
		expect(containerPayload(poll)).toBe(poll);

		const empty = { embeds: [], components: [] };
		expect(containerPayload(empty)).toBe(empty);

		const v2 = containerMessage(container({ parts: [text("hi")] }));
		expect(containerPayload(v2)).toBe(v2);
	});

	/** An embed may hold 6,000 characters; a V2 message may hold 4,000 of text in all. */
	it("cuts a long embed to what a container can carry instead of failing the send", () => {
		const payload = containerPayload({
			embeds: [embed({ description: "x".repeat(4_096), fields: [{ name: "More", value: "y".repeat(1_024) }] })],
		}) as unknown as { components: { toJSON(): unknown }[] };

		const rendered = JSON.stringify(payload.components[0]!.toJSON());
		expect(rendered.length).toBeLessThan(4_200);
	});
});
