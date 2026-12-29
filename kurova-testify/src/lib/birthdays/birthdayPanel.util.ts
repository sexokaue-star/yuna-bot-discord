import { BIRTHDAY_PANEL_ID } from "@lib/birthdays/birthdays.constants";
import { withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import {
	cannotPostRows,
	channelPicker,
	postingStatus,
	settingsScreen,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { type BirthdaySettings } from "@testify/shared";

export function birthdaySettingsPanel(
	settings: BirthdaySettings,
	shared: number,
	ownerId: string,
	note?: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	return withoutPings(
		settingsScreen({
			id: BIRTHDAY_PANEL_ID,
			ownerId,
			category: "settings",
			title: "🎂 Aniversários",
			status: postingStatus(
				settings,
				(channel) => `os aniversários são postados em ${channel} no dia.`,
				"nenhum aniversário é postado ainda.",
			),
			...(note !== undefined ? { note } : {}),
			rows: [
				{ label: "A mensagem", value: `>>> ${settings.message}`, action: { action: "edit", label: "Editar" } },
				{
					label: "Compartilharam com este servidor",
					value: `${String(shared)} ${shared === 1 ? "membro" : "membros"}, cada um usando \`/birthday set\` aqui.`,
				},
				...cannotPostRows(settings.channelId, settings.canSend),
			],
			pickers: [
				channelPicker(BIRTHDAY_PANEL_ID, "channel", ownerId, {
					label: "Postado em",
					hint: "Onde o aniversário é postado, no dia, em UTC.",
					placeholder: "Canal dos aniversários…",
					channelId: settings.channelId,
				}),
			],
			actions: [switchAction(settings.enabled, settings.channelId !== null)],
			footer:
				"Variáveis: `{user}` menciona a pessoa, `{username}` mostra o nome dela, `{server}` é este servidor. Só o membro é marcado, e a idade nunca aparece, pois não é guardada.",
		}),
	);
}
