import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { AUTO_RESPONDER_PANEL_ID } from "@lib/autoResponders/autoResponders.constants";
import { ANSWER_EVERY_MS, MATCH_LABELS } from "@lib/autoResponders/autoResponders.util";
import { button, option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, text, withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { escapeMarkdown, formatDurationLong, oneLine, truncate } from "@lib/format/format.util";
import { settingsScreen, type ScreenAction } from "@lib/settings/settingsScreen.util";
import { AUTO_RESPONDER_LIMITS, type AutoResponder } from "@testify/shared";

type QuietPanel = ContainerMessage & { allowedMentions: { parse: [] } };

/** Every responder in the server, picked from one menu, since a button each would run past Discord's 40 components. */
export function autoResponderHub(responders: readonly AutoResponder[], ownerId: string, note?: string): QuietPanel {
	const full = responders.length >= AUTO_RESPONDER_LIMITS.maxPerGuild;
	const parts: ContainerPart[] = [
		text(
			`## 💬 Respostas automáticas\n${
				responders.length === 0
					? "Nenhuma ainda. Adicione uma e ela responde às palavras que você escolher com a resposta que você escrever."
					: `${String(responders.length)} of ${String(AUTO_RESPONDER_LIMITS.maxPerGuild)}.`
			}`,
		),
	];
	if (note !== undefined) parts.push(text(`-# ${note}`));

	if (responders.length > 0) {
		parts.push(
			divider(),
			text(
				responders
					.map(
						(responder, index) =>
							`${String(index + 1)}. **${oneLine(responder.trigger, 40)}** → ${oneLine(responder.reply, 50)}`,
					)
					.join("\n"),
			),
			row(
				select({
					id: customId(AUTO_RESPONDER_PANEL_ID, "open", ownerId),
					placeholder: "Escolha uma para alterar ou apagar…",
					options: responders.map((responder) =>
						option({
							label: truncate(responder.trigger, 100),
							value: responder.id,
							description: truncate(responder.reply.replace(/\s+/g, " "), 100),
						}),
					),
				}),
			),
		);
	}

	parts.push(
		row(
			button({
				id: customId(AUTO_RESPONDER_PANEL_ID, "new", ownerId),
				label: "Nova resposta automática",
				emoji: "➕",
				style: ButtonStyle.Success,
				disabled: full,
			}),
		),
		text(
			full
				? "-# Esse é o máximo que um servidor pode ter. Apague uma para adicionar outra."
				: `-# Elas respondem a membros, nunca a bots, no máximo uma vez a cada ${formatDurationLong(ANSWER_EVERY_MS)} em um canal, e nunca marcam ninguém.`,
		),
	);

	return withoutPings(containerMessage(container({ category: "settings", parts })));
}

interface AutoResponderEditorState {
	responder: AutoResponder;
	note?: string;
	confirmingDelete?: boolean;
}

/** One responder: its words, how they are matched and its reply, each applied on the press. */
export function autoResponderEditor(state: AutoResponderEditorState, ownerId: string): QuietPanel {
	const { responder } = state;
	const args = [responder.id];

	const actions: ScreenAction[] = state.confirmingDelete
		? [
				{ action: "delete-yes", label: "Apagar", style: ButtonStyle.Danger, args },
				{ action: "delete-no", label: "Manter", args },
			]
		: [
				{ action: "delete", label: "Apagar", style: ButtonStyle.Danger, args },
				{ action: "hub", label: "Todas as respostas automáticas" },
			];

	return withoutPings(
		settingsScreen({
			id: AUTO_RESPONDER_PANEL_ID,
			ownerId,
			category: "settings",
			title: "💬 Resposta automática",
			status: state.confirmingDelete
				? "Apagar esta resposta automática? Ela para de responder na hora."
				: "Toda alteração vale no momento em que você faz.",
			...(state.note !== undefined ? { note: state.note } : {}),
			rows: [
				{
					label: "Responde",
					value: escapeMarkdown(responder.trigger),
					action: { action: "edit", label: "Editar", args },
				},
				{
					label: "Combina",
					value: MATCH_LABELS[responder.match],
					action: { action: "match", label: "Alterar", args },
				},
				{ label: "Responde com", value: truncate(responder.reply, 1_000) },
			],
			actions,
		}),
	);
}
