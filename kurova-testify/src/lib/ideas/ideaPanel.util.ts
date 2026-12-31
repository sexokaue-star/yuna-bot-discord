import { ButtonStyle } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { type StoredIdea } from "@database/repositories/ideaRepository";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text, withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { blockquote, discordTime, escapeMarkdown, profileLink } from "@lib/format/format.util";
import { IDEA_ID, IDEA_SETTINGS_ID } from "@lib/ideas/ideas.constants";
import {
	cannotPostRows,
	channelPicker,
	postingStatus,
	settingsScreen,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { type IdeaSettings, type IdeaStatus } from "@testify/shared";

const STATUS_WORD: Record<Exclude<IdeaStatus, "open">, string> = {
	accepted: "✅ **Aceita**",
	declined: "❌ **Recusada**",
};

const STATUS_ACCENT = { accepted: theme.colours.success, declined: theme.colours.error } as const;

function ideaStatusLine(idea: Pick<StoredIdea, "status" | "reason" | "decidedByName" | "decidedAt">): string {
	if (idea.status === "open") return `${KV_EMOJIS.aviso} **Aberta** — vote com os botões abaixo.`;

	const by = idea.decidedByName === null ? "" : ` por ${escapeMarkdown(idea.decidedByName)}`;
	const when = idea.decidedAt === null ? "" : ` ${discordTime(idea.decidedAt, "R")}`;
	const line = `${STATUS_WORD[idea.status]}${by}${when}`;

	return idea.reason === "" ? line : `${line}\n${blockquote(idea.reason)}`;
}

/** The post members vote on, which quotes a member and names its author, so it pings nobody. */
export function ideaPost(idea: StoredIdea): ContainerMessage & { allowedMentions: { parse: [] } } {
	const open = idea.status === "open";
	const vote = (side: "up" | "down", count: number, emoji: string): ReturnType<typeof button> =>
		button({ id: customId(IDEA_ID, side, idea.id), label: String(count), emoji, disabled: !open });

	const staff = open
		? [
				button({ id: customId(IDEA_ID, "accept", idea.id), label: "Aceitar", style: ButtonStyle.Success }),
				button({ id: customId(IDEA_ID, "decline", idea.id), label: "Recusar", style: ButtonStyle.Danger }),
			]
		: [
				button({
					id: customId(IDEA_ID, idea.status === "accepted" ? "decline" : "accept", idea.id),
					label: idea.status === "accepted" ? "Recusar" : "Aceitar",
				}),
				button({ id: customId(IDEA_ID, "reopen", idea.id), label: "Reabrir" }),
			];

	const parts: ContainerPart[] = [
		text(`## 💡 Ideia #${String(idea.number)}\n${idea.text}`),
		text(`-# De ${profileLink(idea.authorId, idea.authorName)} · ${discordTime(idea.createdAt, "R")}`),
		divider(),
		text(ideaStatusLine(idea)),
		row(vote("up", idea.upVoters.length, "👍"), vote("down", idea.downVoters.length, "👎"), ...staff),
	];

	return withoutPings(
		containerMessage(
			container(
				idea.status === "open" ? { category: "community", parts } : { accent: STATUS_ACCENT[idea.status], parts },
			),
		),
	);
}

/** The private note staff get on deciding, and the DM the idea's author gets. */
export function decisionText(idea: StoredIdea, guildName: string, link: string | null): string {
	const verb = idea.status === "accepted" ? "aceita" : idea.status === "declined" ? "recusada" : "reaberta";
	const lines = [`💡 Sua ideia #${String(idea.number)} em **${escapeMarkdown(guildName)}** foi ${verb}.`];
	if (idea.reason !== "") lines.push(blockquote(idea.reason));
	if (link !== null) lines.push(`-# ${link}`);

	return lines.join("\n");
}

/** `/idea settings`: the switch, the channel and how many ideas stand where, each applied on the press. */
export function ideaSettingsPanel(settings: IdeaSettings, ownerId: string, note?: string): ContainerMessage {
	const { counts } = settings;

	return settingsScreen({
		id: IDEA_SETTINGS_ID,
		ownerId,
		category: "community",
		title: "💡 Quadro de ideias",
		status: postingStatus(
			settings,
			(channel) => `as ideias são postadas em ${channel}.`,
			"os membros ainda não podem postar ideias.",
		),
		...(note !== undefined ? { note } : {}),
		rows: [
			{
				label: "Ideias até agora",
				value: `${String(counts.open)} abertas · ${String(counts.accepted)} aceitas · ${String(counts.declined)} recusadas`,
			},
			...cannotPostRows(settings.channelId, settings.canSend),
		],
		pickers: [
			channelPicker(IDEA_SETTINGS_ID, "channel", ownerId, {
				label: "Postado em",
				hint: "Cada ideia vira uma postagem aqui, com botões para votar nela.",
				placeholder: "Canal das ideias…",
				channelId: settings.channelId,
			}),
		],
		actions: [switchAction(settings.enabled, settings.channelId !== null)],
		footer:
			"Os membros postam com `/ideia enviar`. A equipe com Gerenciar servidor aceita ou recusa. `/feedback sugerir` é diferente: vai para os desenvolvedores da Kurova.",
	});
}
