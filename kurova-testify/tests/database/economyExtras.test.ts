import {
	claimRolePay,
	createRedeemCode,
	hashRedeemCode,
	listTransactions,
	recordTransaction,
	redeemCode,
	saveRolePay,
} from "@database/repositories/economyExtrasRepository";
import { findAccount } from "@database/repositories/economyRepository";
import { describeWithMongo } from "@tests/helpers/mongo";

const GUILD = "900000000000000001";
const USER = "100000000000000001";
const OTHER = "100000000000000002";

describe("redeem code hashing", () => {
	it("normalises case and spaces, and differs per server", () => {
		expect(hashRedeemCode(GUILD, " vip10 ")).toBe(hashRedeemCode(GUILD, "VIP10"));
		expect(hashRedeemCode(GUILD, "VIP10")).not.toBe(hashRedeemCode("900000000000000002", "VIP10"));
		expect(hashRedeemCode(GUILD, "VIP10")).not.toContain("VIP10");
	});
});

describeWithMongo("economy extras against a database", () => {
	it("pays a code once per member, and only as many times as it was made for", async () => {
		await createRedeemCode(GUILD, "FESTA", 300, 1, USER);

		expect(await redeemCode(GUILD, USER, "festa")).toEqual({ ok: true, amount: 300 });
		expect((await findAccount(GUILD, USER))?.wallet).toBe(300);
		expect(await redeemCode(GUILD, USER, "FESTA")).toEqual({ ok: false, reason: "already" });
		expect(await redeemCode(GUILD, OTHER, "FESTA")).toEqual({ ok: false, reason: "used" });
		expect(await redeemCode(GUILD, OTHER, "NADA")).toEqual({ ok: false, reason: "missing" });
	});

	it("refuses a second code with the same text", async () => {
		await createRedeemCode(GUILD, "FESTA", 300, 1, USER);
		expect(await createRedeemCode(GUILD, " festa ", 100, 1, USER)).toBeNull();
	});

	it("claims a paid role once per interval", async () => {
		const config = await saveRolePay(GUILD, "700000000000000001", 250, 24, USER);
		const now = new Date("2026-12-30T12:00:00Z");

		expect(await claimRolePay(GUILD, USER, config, now)).toBe(true);
		expect(await claimRolePay(GUILD, USER, config, now)).toBe(false);
		expect(await claimRolePay(GUILD, USER, config, new Date(now.getTime() + 25 * 60 * 60 * 1_000))).toBe(true);
	});

	it("lists the ledger newest first, a page at a time", async () => {
		for (let amount = 1; amount <= 12; amount += 1) {
			await recordTransaction(GUILD, USER, { kind: "daily", amount });
		}
		const first = await listTransactions(GUILD, USER, 1);
		const second = await listTransactions(GUILD, USER, 2);

		expect(first.total).toBe(12);
		expect(first.pages).toBe(2);
		expect(first.rows).toHaveLength(10);
		expect(second.rows).toHaveLength(2);
		expect(first.rows[0]?.amount).toBe(12);
	});
});
