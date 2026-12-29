import { type Guild, type Invite } from "discord.js";
import { DAY_MS } from "@config/constants";
import { theme } from "@config/theme";
import { linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, text, withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { discordMoment, escapeMarkdown } from "@lib/format/format.util";
import { HONEYPOT_HEADING, HONEYPOT_LIMITS } from "@testify/shared";

/** What the honeypot says: the warning in the channel, and the note to whoever it removes. */

type Quiet = ContainerMessage & { allowedMentions: { parse: [] } };

export function honeypotWarning(message: string): Quiet {
	return withoutPings(
		containerMessage(container({ accent: theme.colours.error, parts: [text(HONEYPOT_HEADING), text(message)] })),
	);
}

/** Discord draws no channel mention for somebody outside the server, so the channel is named in plain text. */
export function removalNotice(guild: Pick<Guild, "name">, channelName: string, invite: Invite | null): Quiet {
	const ends = invite?.expiresAt ?? new Date(Date.now() + HONEYPOT_LIMITS.inviteDays * DAY_MS);
	const back =
		invite === null
			? "Não consegui criar um convite para você, então peça um novo a alguém do servidor."
			: `Este convite é seu. Ele funciona uma vez e expira ${discordMoment(ends)}.\n${invite.url}`;

	return withoutPings(
		containerMessage(
			container({
				accent: theme.colours.error,
				parts: [
					text(
						[
							`## Você foi removido de ${escapeMarkdown(guild.name)}`,
							`Sua conta postou em **#${escapeMarkdown(channelName)}**, que é uma armadilha para bots de spam e contas hackeadas. Quem posta lá é removido e suas mensagens recentes são apagadas.`,
						].join("\n"),
					),
					text(`### Você pode voltar\nVocê não está banido. ${back}`),
					text(
						"### Se não foi você que postou lá\nProvavelmente outra pessoa está usando sua conta. Troque sua senha agora e depois abra **Configurações de usuário → Aplicativos autorizados** e remova tudo que você não conhecer.",
					),
					...(invite === null ? [] : [row(linkButton("Voltar", invite.url))]),
				],
			}),
		),
	);
}
