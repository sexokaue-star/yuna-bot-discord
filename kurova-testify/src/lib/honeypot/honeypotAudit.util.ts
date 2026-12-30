import { type Message } from "discord.js";
import { personText } from "@lib/discord/people.util";
import { cleanupWords } from "@lib/honeypot/honeypotPanel.util";
import { contentsOf } from "@lib/moderation/auditMessages.util";
import { aboutPerson, line, madeAt } from "@lib/moderation/auditParts.util";
import { type AuditEntry } from "@lib/moderation/auditPost.util";
import { type HoneypotCleanup } from "@testify/shared";

export interface Caught {
	/** For the case, which says the same in one line. */
	reason: string;
	/** Whether they got the note, and whether it had a way back in it. */
	noted: boolean;
	invited: boolean;
	/** False when Discord refused to lift the ban, which the softban job then does. */
	lifted: boolean;
	cleanupHours: HoneypotCleanup;
}

export function honeypotCaught(message: Message<true>, caught: Caught): AuditEntry {
	const { author, channelId } = message;
	const said = contentsOf(message);

	return {
		event: "honeypotCatch",
		emoji: "🍯",
		title: "Pego pelo honeypot",
		tone: "moderated",
		lines: [
			...line("Membro", personText(author)),
			...line("Postado em", `<#${channelId}>`),
			...line("Conta criada", madeAt(author.id)),
			...line(
				"Banimento",
				caught.lifted
					? "Aplicado e removido na hora, para a pessoa poder voltar"
					: "Aplicado, mas o Discord não removeu. Tento de novo em até dois minutos",
			),
			...line("Apagadas", `Tudo que a pessoa postou neste servidor ${cleanupWords(caught.cleanupHours)}`),
			...line("Recado para a pessoa", noteSent(caught)),
			...said.lines,
		],
		quotes: said.quotes,
		...aboutPerson(author, caught.lifted ? "gone" : "banned"),
		screen: "/honeypot",
		ids: { User: author.id },
	};
}

function noteSent({ noted, invited }: Caught): string {
	if (!noted)
		return "Não enviado, pois não consigo mandar mensagem para a pessoa, então ela não tem convite para voltar";
	return invited
		? "Enviado, com um convite de retorno que funciona uma vez"
		: "Enviado sem convite, pois não consegui criar um, então pede para a pessoa solicitar um";
}
