import { countdownLabel, isNewYearSeason, nextNewYear } from "./NewYearFx";

describe("NewYearFx season", () => {
	it("runs from 26 December to 6 January", () => {
		expect(isNewYearSeason(new Date(2026, 11, 25))).toBe(false);
		expect(isNewYearSeason(new Date(2026, 11, 26))).toBe(true);
		expect(isNewYearSeason(new Date(2026, 11, 31))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 1))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 6))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 7))).toBe(false);
	});

	it("counts down to the coming 1 January", () => {
		expect(nextNewYear(new Date(2026, 11, 30))).toEqual(new Date(2027, 0, 1));
		expect(countdownLabel(new Date(2026, 11, 30, 12, 0, 0))).toBe("1d 12:00:00");
		expect(countdownLabel(new Date(2027, 0, 2))).toBe("2027");
	});
});
