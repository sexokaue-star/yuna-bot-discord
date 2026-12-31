import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { channelSelect, option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, text, withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { discordMoment, oneLine, truncate } from "@lib/format/format.util";
import { SCHEDULE_PANEL_ID } from "@lib/scheduledMessages/scheduledMessages.constants";
import { REPEAT_LABELS } from "@lib/scheduledMessages/scheduledMessages.util";
import { settingsScreen, type ScreenAction, type ScreenRow } from "@lib/settings/settingsScreen.util";
import { SCHEDULE_LIMITS, type ScheduledMessage } from "@testify/shared";

type QuietPanel = ContainerMessage & { allowedMentions: { parse: [] } };

const flat = (value: string): string => value.replace(/\s+/g, " ");

/** A select option cannot show a timestamp, so it is written out in UTC there and nowhere else. */
function utc(iso: string): string {
	return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function when(iso: string): string {
	return discordMoment(new Date(iso));
}

/** Every scheduled message in the server, soonest first, picked from one menu. */
export function scheduleHub(messages: readonly ScheduledMessage[], ownerId: string, note?: string): QuietPanel {
	const parts: ContainerPart[] = [
		text(
			`## ⏰ Mensagens agendadas\n${
				messages.length === 0
					? "Nenhuma ainda. Use **Mensagens agendadas** no painel (`/painel`) para postar uma mensagem depois, uma vez só, todo dia ou toda semana."
					: `${String(messages.length)} de ${String(SCHEDULE_LIMITS.maxPerGuild)}.`
			}`,
		),
	];
	if (note !== undefined) parts.push(text(`-# ${note}`));

	if (messages.length > 0) {
		parts.push(
			divider(),
			text(
				messages
					.map(
						(entry, index) =>
							`${String(index + 1)}. <#${entry.channelId}> · ${when(entry.nextAt)} · ${REPEAT_LABELS[entry.repeat]}\n` +
							`-# ${oneLine(entry.message, 80)}`,
					)
					.join("\n"),
			),
			row(
				select({
					id: customId(SCHEDULE_PANEL_ID, "open", ownerId),
					placeholder: "Escolha uma para alterar ou apagar…",
					options: messages.map((entry) =>
						option({
							label: truncate(flat(entry.message), 100),
							value: entry.id,
							description: `${REPEAT_LABELS[entry.repeat]} · próxima ${utc(entry.nextAt)}`,
						}),
					),
				}),
			),
		);
	}

	parts.push(text("-# Nenhuma postagem menciona ninguém, então uma menção nela aparece, mas ninguém é notificado."));

	return withoutPings(containerMessage(container({ category: "settings", parts })));
}

interface ScheduleEditorState {
	schedule: ScheduledMessage;
	note?: string;
	confirmingDelete?: boolean;
}

/** One scheduled message: where, when, how often and what it says, each applied on the press. */
export function scheduleEditor(state: ScheduleEditorState, ownerId: string): QuietPanel {
	const { schedule } = state;
	const args = [schedule.id];

	const rows: ScreenRow[] = [
		{ label: "Próxima postagem", value: when(schedule.nextAt), action: { action: "time", label: "Alterar", args } },
		{
			label: "Repete",
			value: REPEAT_LABELS[schedule.repeat],
			action: { action: "repeat", label: "Alterar", args },
		},
		{ label: "Mensagem", value: truncate(schedule.message, 1_000), action: { action: "edit", label: "Editar", args } },
	];
	if (!schedule.canSend) {
		rows.push({
			label: "⚠️ Não dá para postar",
			value: `Não consigo postar em <#${schedule.channelId}>, então essa vai ser pulada. Me dê Enviar Mensagens lá, ou mova ela.`,
		});
	}

	const actions: ScreenAction[] = state.confirmingDelete
		? [
				{ action: "delete-yes", label: "Apagar", style: ButtonStyle.Danger, args },
				{ action: "delete-no", label: "Manter", args },
			]
		: [
				{ action: "delete", label: "Apagar", style: ButtonStyle.Danger, args },
				{ action: "hub", label: "Todas as mensagens agendadas" },
			];

	return withoutPings(
		settingsScreen({
			id: SCHEDULE_PANEL_ID,
			ownerId,
			category: "settings",
			title: "⏰ Mensagem agendada",
			status: state.confirmingDelete
				? "Apagar esta mensagem agendada? Ela não vai ser postada."
				: `Posta em <#${schedule.channelId}>. Toda mudança vale no momento em que você faz.`,
			...(state.note !== undefined ? { note: state.note } : {}),
			rows,
			pickers: [
				{
					label: "Postado em",
					control: row(
						channelSelect({
							id: customId(SCHEDULE_PANEL_ID, "channel", schedule.id, ownerId),
							placeholder: "Canal para postar…",
							defaultChannelIds: [schedule.channelId],
						}),
					),
				},
			],
			actions,
		}),
	);
}
