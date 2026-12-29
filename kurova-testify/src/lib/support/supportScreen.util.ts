import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { button, linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithButton, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { truncate } from "@lib/format/format.util";
import { SUPPORT_PANEL_ID, SUPPORT_TOPIC_LABELS } from "@lib/support/support.constants";
import { linkTarget, type SupportArticleLink, type SupportReply, type SupportTopic } from "@testify/shared";

/** The support answer as a Discord message: the article, then a button beside each related one. */

const TOPIC_EMOJI: Record<SupportTopic, string> = {
	"getting-started": "🚀",
	dashboard: "🖥️",
	setup: "⚙️",
	moderation: "🛡️",
	community: "🎉",
	music: "🎵",
	troubleshooting: "🧰",
	commands: "⌨️",
};

/** Discord caps an autocomplete choice's name at 100 characters. */
const CHOICE_NAME_MAX = 100;

export function choiceName(name: string): string {
	return truncate(name, CHOICE_NAME_MAX);
}

export function suggestionName(link: SupportArticleLink): string {
	return choiceName(`${TOPIC_EMOJI[link.topic]} ${link.title}`);
}

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** A dashboard path becomes a full link when the dashboard is on, and plain text when there is nowhere to send it. */
export function discordMarkdown(body: string, dashboard: string | null): string {
	return body.replace(LINK, (_whole, label: string, href: string) => {
		const target = linkTarget(href);
		if (target === null) return label;
		if (target.external) return `[${label}](${target.href})`;

		return dashboard === null ? label : `[${label}](${dashboard}${target.href})`;
	});
}

interface SupportScreenOptions {
	bot: string;
	ownerId: string;
	dashboard: string | null;
	/** Apart from `dashboard`, because Discord refuses a button to an address only this machine opens. */
	helpPage: string | null;
	supportServer: string | null;
}

export function supportScreen(reply: SupportReply, options: SupportScreenOptions): ContainerMessage {
	const parts: ContainerPart[] = [];

	if (reply.answer === null) {
		parts.push(
			text("## Nenhum artigo para isso"),
			text(
				`Só consigo ajudar com ${options.bot}: o painel dele, adicionar ele a um servidor, configurar ele e os comandos dele.\n\nTente perguntar de outro jeito — o \`/ask\` sugere artigos enquanto você digita${reply.related.length > 0 ? ", ou abra um destes" : ""}.`,
			),
		);
	} else {
		const { topic, title, body } = reply.answer;
		parts.push(
			text(`-# ${TOPIC_EMOJI[topic]} ${SUPPORT_TOPIC_LABELS[topic]}\n## ${title}`),
			text(discordMarkdown(body, options.dashboard)),
		);
	}

	if (reply.related.length > 0) {
		parts.push(divider(), text("### Relacionados"));
		for (const link of reply.related) {
			parts.push(
				sectionWithButton(
					suggestionName(link),
					button({
						id: customId(SUPPORT_PANEL_ID, "open", link.id, options.ownerId),
						label: "Abrir",
						style: ButtonStyle.Secondary,
					}),
				),
			);
		}
	}

	const links = [
		...(options.helpPage === null ? [] : [linkButton("Página de ajuda", options.helpPage, "📖")]),
		...(options.supportServer === null ? [] : [linkButton("Servidor de suporte", options.supportServer, "💬")]),
	];
	if (links.length > 0) parts.push(divider(), row(...links));

	parts.push(text("-# Toda resposta é um artigo de ajuda escrito, então nada aqui é inventado."));
	return containerMessage(container({ category: "info", parts }));
}
