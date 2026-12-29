import { withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import {
	cannotPostRows,
	channelPicker,
	postingStatus,
	settingsScreen,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { GOODBYE_PANEL_ID } from "@lib/welcome/welcome.constants";
import { PLACEHOLDER_LINE } from "@lib/welcome/welcome.util";
import { type GoodbyeSettings } from "@testify/shared";

const STYLE_LABELS = { text: "Mensagem simples", embed: "Embed", container: "Container" } as const;

export function goodbyePanel(
	settings: GoodbyeSettings,
	ownerId: string,
	note?: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	return withoutPings(
		settingsScreen({
			id: GOODBYE_PANEL_ID,
			ownerId,
			category: "settings",
			title: "👋 Mensagens de despedida",
			status: postingStatus(
				settings,
				(channel) => `uma despedida é postada em ${channel} quando alguém sai.`,
				"ninguém recebe despedida ainda.",
			),
			...(note !== undefined ? { note } : {}),
			rows: [
				{ label: "A mensagem", value: `>>> ${settings.message}`, action: { action: "edit", label: "Editar" } },
				{
					label: "Enviada como",
					value: STYLE_LABELS[settings.style],
					action: {
						action: "style",
						label:
							settings.style === "text"
								? "Usar um embed"
								: settings.style === "embed"
									? "Usar um container"
									: "Usar uma mensagem simples",
						args: [settings.style === "text" ? "embed" : settings.style === "embed" ? "container" : "text"],
					},
				},
				...cannotPostRows(settings.channelId, settings.canSend, "enviar mensagens e inserir links"),
			],
			pickers: [
				channelPicker(GOODBYE_PANEL_ID, "channel", ownerId, {
					label: "Postado em",
					hint: "Para onde vai a despedida quando alguém sai do servidor.",
					placeholder: "Canal das despedidas…",
					channelId: settings.channelId,
				}),
			],
			actions: [{ action: "preview", label: "Prévia" }, switchAction(settings.enabled, settings.channelId !== null)],
			footer: `${PLACEHOLDER_LINE} Ninguém é marcado, porque o membro já saiu.`,
		}),
	);
}
