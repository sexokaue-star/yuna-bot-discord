import {
	COMMAND_EMOJIS,
	COMMAND_NEW_EMOJI,
	ensureCustomEmojis,
	kvEmoji,
	kvEmojiText,
	onlineEmoji,
} from "@config/emojis";
import { botInfoCard } from "@lib/info/botInfoCard.util";

describe("emojis dos comandos", () => {
	it("cada comando tem emoji próprio, sem repetição no estado final", () => {
		const final = Object.entries(COMMAND_EMOJIS).map(([command, fallback]) => COMMAND_NEW_EMOJI[command] ?? fallback);
		expect(new Set(final).size).toBe(final.length);
		expect(Object.keys(COMMAND_EMOJIS).length).toBeGreaterThanOrEqual(72);
	});

	it("os 40 emojis novos são únicos e todos têm comando", () => {
		const names = Object.values(COMMAND_NEW_EMOJI);
		expect(names).toHaveLength(40);
		expect(new Set(names).size).toBe(40);
		for (const command of Object.keys(COMMAND_NEW_EMOJI)) {
			expect(COMMAND_EMOJIS[command]).toBeDefined();
		}
	});
});

describe("bola verde de online", () => {
	it("cria o kv_online na inicialização e usa ele no bot info, sem a bola padrão", async () => {
		let nextId = 1000;
		const create = jest.fn(async ({ name }: { name: string }) => ({ id: String(nextId++), name }));
		const application = {
			emojis: {
				fetch: jest.fn(async () => new Map()),
				create,
			},
		};

		const result = await ensureCustomEmojis(application as never);

		expect(result.online).toBe(true);
		expect(create).toHaveBeenCalledWith(expect.objectContaining({ name: "kv_online" }));
		expect(onlineEmoji()).toMatch(/^<:kv_online:\d+>$/);
		expect(kvEmoji("🟢")).toBe(onlineEmoji());
		expect(kvEmojiText("🟢 Online")).toBe(`${onlineEmoji()} Online`);

		const card = botInfoCard({
			name: "Kurova",
			avatarUrl: undefined,
			latencyMs: 90,
			onlineFor: "19 minutos",
			guilds: 2,
			members: 23,
			commands: 69,
			prefix: "k!",
			version: "1.0.0",
			developer: "Vitor",
			inviteUrl: null,
			supportUrl: null,
		});
		const json = JSON.stringify(card.components.map((component) => component.toJSON()));
		expect(json).toContain(`${onlineEmoji()} **Online e respondendo**`);
		expect(json).not.toContain("🟢");
	});
});
