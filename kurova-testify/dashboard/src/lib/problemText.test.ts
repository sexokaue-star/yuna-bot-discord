import { PROBLEM_CODES } from "@testify/shared";
import { problemText } from "@/lib/problemText";
import { t } from "@/test/english";

describe("problemText", () => {
	/** A code with no key renders the key itself, which reads as a bug rather than as advice. */
	it("translates every code shared can return", () => {
		for (const code of PROBLEM_CODES) {
			const sentence = problemText({ code, values: { max: 5, min: 5, held: 5 } }, t);

			expect(sentence).not.toContain("problem.");
			expect(sentence).not.toContain("undefined");
		}
	});

	it("interpolates the numbers the refusal carries", () => {
		expect(problemText({ code: "giveaway.maxWinners", values: { max: 5 } }, t)).toBe(
			"Discord will not let one giveaway have more than 5 winners.",
		);
	});
});
