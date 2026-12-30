import { POLL_LIMITS } from "@lib/polls/polls.constants";
import { parseAnswers, pollMessage } from "@lib/polls/polls.util";

const request = { question: "Best snack?", answers: "Crisps | Fruit | Cake", hours: null, multiple: null };

describe("parseAnswers", () => {
	it("refuses a poll with fewer than two answers or more than ten", () => {
		expect(() => parseAnswers("Yes")).toThrow("Dê de 2 a 10 respostas");
		expect(() => parseAnswers(Array.from({ length: 11 }, (_, index) => `Answer ${String(index)}`).join("|"))).toThrow(
			"Dê de 2 a 10 respostas",
		);
	});

	/** Discord refuses the whole poll over one long answer, so the answer that is too long is named. */
	it("names the answer that is longer than Discord allows", () => {
		const long = "x".repeat(POLL_LIMITS.maxAnswer + 1);

		expect(() => parseAnswers(`Yes | ${long}`)).toThrow(`"${long}" passou disso`);
	});

	it("refuses two answers that differ only in case", () => {
		expect(() => parseAnswers("Yes | yes")).toThrow("Cada resposta precisa ser diferente.");
	});
});

describe("pollMessage", () => {
	it("posts a native poll that runs a day unless told otherwise, with one choice each", () => {
		expect(pollMessage(request)).toEqual({
			poll: {
				question: { text: "Best snack?" },
				answers: [{ text: "Crisps" }, { text: "Fruit" }, { text: "Cake" }],
				duration: POLL_LIMITS.defaultHours,
				allowMultiselect: false,
			},
			allowedMentions: { parse: [] },
		});
	});

	it("refuses an empty or overlong question", () => {
		expect(() => pollMessage({ ...request, question: " \u200b " })).toThrow("Faça uma pergunta");
		expect(() => pollMessage({ ...request, question: "x".repeat(POLL_LIMITS.maxQuestion + 1) })).toThrow(
			"Deixe a pergunta com até 300 caracteres.",
		);
	});

	it("refuses a length Discord will not keep a poll open for", () => {
		expect(() => pollMessage({ ...request, hours: 0 })).toThrow("de 1 hora a 768 horas");
		expect(() => pollMessage({ ...request, hours: POLL_LIMITS.maxHours + 1 })).toThrow("de 1 hora a 768 horas");
	});
});
