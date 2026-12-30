import { transactionsPanel } from "@lib/economy";
import { buttonsOf, idsOf, textOf } from "@tests/helpers/containers";

const OWNER = "100000000000000001";
const user = { id: OWNER, username: "kermit", displayAvatarURL: () => "https://cdn.example/a.png" } as never;

describe("the transactions panel", () => {
	it("is a gold embed with an empty state and no buttons", () => {
		const panel = transactionsPanel(user, [], 1, 1, 0);

		expect(panel.embeds[0]?.data.color).toBe(0xf1c40f);
		expect(textOf(panel)).toContain("Nenhuma transação registrada ainda");
		expect(buttonsOf(panel)).toEqual([]);
	});

	it("signs each row and pages with the owner last in the id", () => {
		const base = {
			guildId: "900000000000000001",
			userId: OWNER,
			note: null,
			createdAt: new Date(),
			updatedAt: new Date(),
		};
		const rows = [
			{ ...base, kind: "daily", amount: 500, counterpartyId: null },
			{ ...base, kind: "pay", amount: -200, counterpartyId: "100000000000000002" },
		];
		const panel = transactionsPanel(user, rows, 1, 3, 25);

		expect(textOf(panel)).toContain("+500");
		expect(textOf(panel)).toContain("−200");
		expect(textOf(panel)).toContain("Página 1 de 3");
		expect(idsOf(panel)).toEqual([`tx:page:0:${OWNER}`, `tx:page:2:${OWNER}`]);
		const [back, next] = buttonsOf(panel);
		expect(back?.disabled).toBe(true);
		expect(next?.disabled).toBeFalsy();
	});
});
