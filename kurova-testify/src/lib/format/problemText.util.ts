import { type Problem, type ProblemCode } from "@testify/shared";

/** The English sentence for a refusal `@testify/shared` names, so the rule lives there and the wording here. */

const SENTENCES: Record<ProblemCode, (values: Record<string, number>) => string> = {
	"automod.word": () => "Digite a palavra ou frase para bloquear.",
	"automod.mentionLimit": ({ min = 0, max = 0 }) =>
		`Escolha quantas menções permitir, de ${String(min)} a ${String(max)}.`,
	"giveaway.channel": () => "Escolha um canal para postar.",
	"giveaway.prize": () => "Diga o que vai ser sorteado.",
	"giveaway.prizeLength": ({ max = 0 }) => `O prêmio não pode passar de ${String(max)} caracteres.`,
	"giveaway.winners": () => "Precisa ter pelo menos um ganhador.",
	"giveaway.maxWinners": ({ max = 0 }) => `O Discord não deixa um sorteio ter mais de ${String(max)} ganhadores.`,
	"giveaway.tooShort": () => "Um sorteio precisa durar pelo menos um minuto.",
	"giveaway.tooLong": () => "Um sorteio não pode durar mais de 30 dias.",
	"warning.reason": () => "Diga por que essa pessoa está sendo advertida.",
	"warning.reasonLength": ({ max = 0 }) => `Um motivo não pode passar de ${String(max)} caracteres.`,
	"sticky.channel": () => "Escolha um canal para esta mensagem fixa.",
	"sticky.duplicate": () => "Esse canal já tem uma mensagem fixa. Edite a que já existe.",
	"sticky.message": () => "Uma mensagem fixa precisa dizer alguma coisa.",
	"ticket.panelChannel": () => "Escolha onde o painel é postado.",
	"ticket.category": () => "Escolha a categoria onde os tickets novos são criados.",
	"ticket.transcriptChannel": () => "Escolha para onde as transcrições são enviadas.",
	"ticket.staffRole": () => "Escolha o cargo que cuida dos tickets.",
	"roleMenu.channel": () => "Escolha onde o menu é postado.",
	"roleMenu.title": () => "Dê um título ao menu.",
	"roleMenu.roles": () => "Escolha pelo menos um cargo para oferecer.",
	"roleMenu.tooManyRoles": ({ max = 0 }) => `Um menu não pode oferecer mais de ${String(max)} cargos.`,
	"autoResponder.trigger": () => "Diga a quais palavras ela responde.",
	"autoResponder.reply": () => "Escreva o que ela responde.",
	"autoResponder.duplicate": () => "Já existe uma resposta automática para essas palavras. Edite aquela.",
	"schedule.channel": () => "Escolha o canal onde ela é postada.",
	"schedule.message": () => "Escreva a mensagem para postar.",
	"schedule.time": () => "Diga quando postar, tipo `30m`, `2h` ou `1d`.",
	"schedule.past": () => "Esse horário já passou. Escolha um pelo menos um minuto a partir de agora.",
	"schedule.tooFar": ({ max = 0 }) => `Uma mensagem pode ser agendada no máximo ${String(max)} dias à frente.`,
	"notice.startPast": () =>
		"Esse horário já passou. Escolha um pelo menos um minuto a partir de agora, ou poste agora.",
	"notice.startTooFar": ({ max = 0 }) => `Uma notificação pode entrar no máximo ${String(max)} dias à frente.`,
	"notice.endBeforeStart": () => "Ela precisa sair depois de entrar, e depois de agora.",
	"notice.endTooLong": ({ max = 0 }) => `Uma notificação pode ficar no ar por no máximo ${String(max)} dias.`,
};

export function problemText(problem: Problem): string;
export function problemText(problem: Problem | null): string | null;
export function problemText(problem: Problem | null): string | null {
	return problem === null ? null : SENTENCES[problem.code](problem.values ?? {});
}
