import { type InteractionReplyOptions } from "discord.js";
import { UserFacingError } from "@core/errors";
import { ANSWER_SEPARATOR, POLL_LIMITS } from "@lib/polls/polls.constants";
import { sanitiseLine } from "@testify/shared";

/** A poll Discord itself runs, so the bot counts nothing and stores nothing. */

interface PollRequest {
	question: string;
	answers: string;
	hours: number | null;
	multiple: boolean | null;
}

export function parseAnswers(input: string): string[] {
	const answers = input
		.split(ANSWER_SEPARATOR)
		.map(sanitiseLine)
		.filter((answer) => answer !== "");
	const { minAnswers, maxAnswers, maxAnswer } = POLL_LIMITS;

	if (answers.length < minAnswers || answers.length > maxAnswers) {
		throw new UserFacingError(
			`Dê de ${String(minAnswers)} a ${String(maxAnswers)} respostas, separadas por \`${ANSWER_SEPARATOR}\`, tipo \`Sim ${ANSWER_SEPARATOR} Não\`.`,
		);
	}

	const tooLong = answers.find((answer) => answer.length > maxAnswer);
	if (tooLong !== undefined) {
		throw new UserFacingError(
			`Deixe cada resposta com até ${String(maxAnswer)} caracteres. "${tooLong}" passou disso.`,
		);
	}

	const seen = new Set(answers.map((answer) => answer.toLowerCase()));
	if (seen.size !== answers.length) throw new UserFacingError("Cada resposta precisa ser diferente.");

	return answers;
}

export function pollMessage(request: PollRequest): InteractionReplyOptions {
	const question = sanitiseLine(request.question);
	const { maxQuestion, minHours, maxHours, defaultHours } = POLL_LIMITS;

	if (question === "") throw new UserFacingError("Faça uma pergunta para a enquete.");
	if (question.length > maxQuestion) {
		throw new UserFacingError(`Deixe a pergunta com até ${String(maxQuestion)} caracteres.`);
	}

	const hours = request.hours ?? defaultHours;
	if (!Number.isInteger(hours) || hours < minHours || hours > maxHours) {
		throw new UserFacingError(
			`Uma enquete pode ficar aberta de ${String(minHours)} hora a ${String(maxHours)} horas (32 dias).`,
		);
	}

	return {
		poll: {
			question: { text: question },
			answers: parseAnswers(request.answers).map((text) => ({ text })),
			duration: hours,
			allowMultiselect: request.multiple ?? false,
		},
		allowedMentions: { parse: [] },
	};
}
