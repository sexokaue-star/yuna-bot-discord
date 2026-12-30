import { countdownLabel, isNewYearCelebration, isNewYearSeason, nextNewYear } from "./NewYearFx";

describe("NewYearFx season", () => {
	it("runs from 26 December to 6 January", () => {
		expect(isNewYearSeason(new Date(2026, 11, 25))).toBe(false);
		expect(isNewYearSeason(new Date(2026, 11, 26))).toBe(true);
		expect(isNewYearSeason(new Date(2026, 11, 31))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 1))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 6))).toBe(true);
		expect(isNewYearSeason(new Date(2027, 0, 7))).toBe(false);
	});

	it("only starts the big celebration at midnight on 1 January", () => {
		expect(isNewYearCelebration(new Date(2026, 11, 31, 23, 59, 59))).toBe(false);
		expect(isNewYearCelebration(new Date(2027, 0, 1, 0, 0, 0))).toBe(true);
		expect(isNewYearCelebration(new Date(2027, 0, 6, 23, 59, 59))).toBe(true);
	});

	it("counts down to the coming 1 January", () => {
		expect(nextNewYear(new Date(2026, 11, 30))).toEqual(new Date(2027, 0, 1));
		expect(countdownLabel(new Date(2026, 11, 30, 12, 0, 0))).toBe("1d 12:00:00");
		expect(countdownLabel(new Date(2027, 0, 2))).toBe("2027");
	});
});
