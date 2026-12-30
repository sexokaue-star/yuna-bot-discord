import { boostDays } from "@lib/info/profileTracker.util";
import type { ProfileHistoryRecord } from "@database/models/profileHistory.schema";

const row = (kind: ProfileHistoryRecord["kind"], at: string): ProfileHistoryRecord => ({
	userId: "1",
	guildId: "2",
	kind,
	value: at,
	viewerId: null,
	at: new Date(at),
});

describe("boostDays", () => {
	it("counts observed boost days until the end", () => {
		expect(boostDays([row("boostStart", "2026-12-01T00:00:00Z"), row("boostEnd", "2026-12-11T00:00:00Z")], null)).toBe(10);
	});
	it("is zero without a boost", () => {
		expect(boostDays([], null)).toBe(0);
	});
});
