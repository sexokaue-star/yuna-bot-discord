import { problemText } from "@lib/format/problemText.util";
import { PROBLEM_CODES, problem } from "@testify/shared";

describe("problemText", () => {
	/** A code with no sentence renders as `undefined` to whoever was told why their change was refused. */
	it("writes a sentence for every code shared can return", () => {
		for (const code of PROBLEM_CODES) {
			const sentence = problemText({ code, values: { max: 5, min: 5, held: 5 } });

			expect(sentence).toMatch(/[a-z]/i);
			expect(sentence).not.toContain("undefined");
		}
	});

	it("interpolates the numbers the refusal carries", () => {
		expect(problemText(problem("giveaway.maxWinners", { max: 500 }))).toBe(
			"O Discord não deixa um sorteio ter mais de 500 ganhadores.",
		);
	});
});
