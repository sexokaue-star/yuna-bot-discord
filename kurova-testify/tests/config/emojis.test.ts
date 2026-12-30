import { COMMAND_EMOJIS, COMMAND_NEW_EMOJI } from "@config/emojis";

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
