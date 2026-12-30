import { type MessageCreateOptions } from "discord.js";
import { linkButton, row } from "@lib/discord/components.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { embed } from "@lib/discord/embeds.util";
import { channelUrl } from "@lib/format/format.util";
import {
	cannotPostRows,
	channelPicker,
	postingStatus,
	settingsScreen,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { STARBOARD_SETTINGS_ID } from "@lib/starboard/starboard.constants";
import { STARBOARD_EMOJI, type StarboardSettings } from "@testify/shared";

/** What the repost needs from the starred message, read off it before anything is sent. */
export interface StarredMessage {
	guildId: string;
	channelId: string;
	channelName: string;
	messageId: string;
	authorName: string;
	authorAvatar: string | null;
	content: string;
	imageUrl: string | null;
}

/** Voters who count: never a bot, and never the author unless the server allows it. */
export function starsFrom(
	voters: readonly { id: string; bot: boolean }[],
	authorId: string,
	selfStar: boolean,
): number {
	return voters.filter((voter) => !voter.bot && (selfStar || voter.id !== authorId)).length;
}

export function starLine(stars: number, channelId: string): string {
	return `${STARBOARD_EMOJI} **${String(stars)}** · <#${channelId}>`;
}

/** Reposted text can mention anybody, so nothing the board sends may ping. */
export function starboardPost(message: StarredMessage, stars: number): MessageCreateOptions {
	return {
		content: starLine(stars, message.channelId),
		embeds: [
			embed({
				category: "community",
				author: {
					name: message.authorName,
					...(message.authorAvatar === null ? {} : { iconURL: message.authorAvatar }),
				},
				...(message.content === "" ? {} : { description: message.content }),
				...(message.imageUrl === null ? {} : { image: message.imageUrl }),
				footer: `#${message.channelName}`,
			}),
		],
		components: [
			row(linkButton("Ir para a mensagem", channelUrl(message.guildId, message.channelId, message.messageId))),
		],
		allowedMentions: { parse: [] },
	};
}

export function starboardSettingsPanel(settings: StarboardSettings, ownerId: string, note?: string): ContainerMessage {
	return settingsScreen({
		id: STARBOARD_SETTINGS_ID,
		ownerId,
		category: "community",
		title: `${STARBOARD_EMOJI} Destaques`,
		status: postingStatus(
			settings,
			(channel) => `mensagens com ${String(settings.threshold)} ${STARBOARD_EMOJI} são republicadas em ${channel}.`,
			"nada é republicado ainda.",
		),
		...(note !== undefined ? { note } : {}),
		rows: [
			{
				label: "Estrelas necessárias",
				value: `${String(settings.threshold)} ${STARBOARD_EMOJI}`,
				action: { action: "threshold", label: "Alterar" },
			},
			{
				label: "A estrela do próprio autor",
				value: settings.selfStar ? "Conta" : "Não conta",
				action: { action: "self", label: settings.selfStar ? "Parar de contar" : "Contar" },
			},
			{ label: "Mensagens no quadro", value: String(settings.posts) },
			...cannotPostRows(settings.channelId, settings.canSend, "enviar mensagens e inserir links"),
		],
		pickers: [
			channelPicker(STARBOARD_SETTINGS_ID, "channel", ownerId, {
				label: "Republicadas em",
				hint: "Um canal para destaques. Estrelas no próprio quadro não contam.",
				placeholder: "Canal dos destaques…",
				channelId: settings.channelId,
			}),
		],
		actions: [switchAction(settings.enabled, settings.channelId !== null)],
		footer: `Reaja com ${STARBOARD_EMOJI} a uma mensagem. Apagar a original tira a republicação também, e uma republicação que um moderador apagar fica fora do quadro.`,
	});
}
