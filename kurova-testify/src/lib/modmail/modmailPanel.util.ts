import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { type StoredConversation } from "@database/repositories/modmailRepository";
import { button, channelSelect, option, roleSelect, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { blockquote, discordTime, escapeMarkdown, profileLink } from "@lib/format/format.util";
import { MODMAIL_ID, MODMAIL_SETTINGS_ID } from "@lib/modmail/modmail.constants";
import { settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import { MODMAIL_NOTE_PREFIX, type ModmailSettings } from "@testify/shared";

/** The thread's name in the staff channel, inside Discord's 100 characters. */
export function threadName(username: string): string {
	return `📬 ${username}`.slice(0, 100);
}

/** The first post in a conversation's thread, carrying what the member wrote and the Close button. */
export function openingPost(
	conversation: StoredConversation,
	firstMessage: string,
	pingRoleId: string | null,
): ContainerMessage {
	const ping = pingRoleId === null ? "" : `<@&${pingRoleId}> `;
	const parts: ContainerPart[] = [
		text(`## 📬 Mod mail\n${ping}${profileLink(conversation.userId, conversation.username)} · ${conversation.userId}`),
		text(blockquote(firstMessage)),
		divider(),
		text(
			`-# Tudo que você escrever neste tópico é enviado para a pessoa, exceto uma mensagem começando com \`${MODMAIL_NOTE_PREFIX}\`, que fica aqui. Aberta ${discordTime(conversation.createdAt, "R")}.`,
		),
		row(button({ id: customId(MODMAIL_ID, "close", conversation.id), label: "Fechar", style: ButtonStyle.Danger })),
	];

	return containerMessage(container({ category: "moderation", parts }));
}

/** `/modmail open`: the button that opens the form, because a prefix command cannot show one. */
export function writePanel(guildName: string, guildId: string, userId: string): ContainerMessage {
	return containerMessage(
		container({
			category: "moderation",
			parts: [
				text(
					`## 📬 Escreva para a equipe de ${escapeMarkdown(guildName)}\nSó eles leem. As respostas chegam para você em mensagem direta, e tudo que você me enviar lá volta para eles até um de vocês fechar.`,
				),
				row(
					button({ id: customId(MODMAIL_ID, "write", guildId, userId), label: "Escrever para a equipe", emoji: "✏️" }),
				),
			],
		}),
	);
}

/** Offered in a direct message to somebody with nothing open who shares servers that take mod mail. */
export function offerPanel(servers: readonly { id: string; name: string }[], userId: string): ContainerMessage {
	return containerMessage(
		container({
			category: "moderation",
			parts: [
				text(
					"## 📬 Escrever para a equipe de um servidor?\nEscolha o servidor e escreva sua mensagem. A equipe recebe em um tópico privado e as respostas voltam para cá.",
				),
				row(
					select({
						id: customId(MODMAIL_ID, "pick", userId),
						placeholder: "Escolha um servidor…",
						options: servers.map((server) => option({ label: server.name.slice(0, 100), value: server.id })),
					}),
				),
			],
		}),
	);
}

/** Sent to the member once a conversation opens, with their own way to close it. */
export function openedNotice(guildName: string, conversationId: string, userId: string): ContainerMessage {
	return containerMessage(
		container({
			category: "moderation",
			parts: [
				text(
					`## 📬 Enviado para a equipe de ${escapeMarkdown(guildName)}\nTudo que você me enviar aqui agora vai para eles, e as respostas voltam para cá, até um de vocês fechar.`,
				),
				row(
					button({
						id: customId(MODMAIL_ID, "close-own", conversationId, userId),
						label: "Fechar",
						style: ButtonStyle.Secondary,
					}),
				),
			],
		}),
	);
}

/** What the member's own Close leaves; a Components V2 message can only be edited into another. */
export function closedNotice(): ContainerMessage {
	return containerMessage(
		container({
			category: "moderation",
			parts: [text("📬 Fechada. Escreva para mim de novo quando quiser começar outra.")],
		}),
	);
}

/** How a staff reply is signed in the member's direct messages. */
export function staffSignature(guildName: string, staffName: string, anonymous: boolean): string {
	return anonymous
		? `**Equipe de ${escapeMarkdown(guildName)}**`
		: `**${escapeMarkdown(staffName)}** · equipe de ${escapeMarkdown(guildName)}`;
}

/** `/modmail settings`: the switch, the channel threads are made in, who is pinged and how replies are signed. */
export function modmailSettingsPanel(settings: ModmailSettings, ownerId: string, note?: string): ContainerMessage {
	const status = settings.enabled
		? `${statusDot(true)} — os membros podem escrever para a equipe, em tópicos em <#${settings.channelId ?? ""}>.`
		: settings.channelId === null
			? `${statusDot(false)} — escolha um canal abaixo e depois ative.`
			: `${statusDot(false)} — os membros ainda não podem escrever para a equipe.`;

	return settingsScreen({
		id: MODMAIL_SETTINGS_ID,
		ownerId,
		category: "moderation",
		title: "📬 Mod mail",
		status,
		...(note !== undefined ? { note } : {}),
		rows: [
			{ label: "Conversas abertas", value: String(settings.open) },
			...(settings.channelId !== null && !settings.canUse
				? [
						{
							label: "⚠️ Não consigo trabalhar lá",
							value: "Deixe-me enviar mensagens, criar tópicos públicos e gerenciar tópicos nesse canal.",
						},
					]
				: []),
		],
		pickers: [
			{
				label: "Tópicos vão em",
				hint: "Cada conversa ganha um tópico aqui. Deixe o canal só para a equipe.",
				control: row(
					channelSelect({
						id: customId(MODMAIL_SETTINGS_ID, "channel", ownerId),
						placeholder: "Canal do mod mail…",
						...(settings.channelId === null ? {} : { defaultChannelIds: [settings.channelId] }),
					}),
				),
			},
			{
				label: "Marcar quando uma abrir",
				hint: "Deixe vazio para não marcar ninguém.",
				control: row(
					roleSelect({
						id: customId(MODMAIL_SETTINGS_ID, "ping", ownerId),
						placeholder: "Ninguém",
						minValues: 0,
						...(settings.pingRoleId === null ? {} : { defaultRoleIds: [settings.pingRoleId] }),
					}),
				),
			},
			{
				label: "Respostas são assinadas",
				control: row(
					select({
						id: customId(MODMAIL_SETTINGS_ID, "signed", ownerId),
						options: [
							option({ label: "Com o nome do membro da equipe", value: "named", selected: !settings.anonymous }),
							option({ label: "Como a equipe do servidor", value: "anonymous", selected: settings.anonymous }),
						],
					}),
				),
			},
		],
		actions: [switchAction(settings.enabled, settings.channelId !== null)],
		footer: `Os membros começam com /modmail open ou me mandando mensagem direta. A equipe precisa de Gerenciar mensagens para fechar uma.`,
	});
}
