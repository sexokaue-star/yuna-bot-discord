import { ButtonStyle } from "discord.js";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { TREASURE_PANEL_ID } from "@lib/economy/economy.constants";
import { formatDuration, formatNumber } from "@lib/format/format.util";
import { settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import { type TreasureSettings } from "@testify/shared";

const range = (min: number, max: number): string => `${formatNumber(min)}–${formatNumber(max)}`;

export function treasurePanel(settings: TreasureSettings, ownerId: string): ContainerMessage {
	return settingsScreen({
		id: TREASURE_PANEL_ID,
		ownerId,
		category: "economy",
		title: "⚙️ Drops de tesouro",
		status: statusDot(settings.enabled),
		note: settings.configured
			? "Drops aleatórios de dinheiro no chat."
			: "Ainda não configurado. Estes são os padrões. Aperte **Ativar** para ligar os drops.",
		rows: [
			{
				label: "Mensagens entre drops",
				value: range(settings.minMessages, settings.maxMessages),
				action: { action: "edit-messages", label: "Alterar" },
			},
			{
				label: "Valor do drop",
				value: range(settings.minAmount, settings.maxAmount),
				action: { action: "edit-amount", label: "Alterar" },
			},
			{
				label: "Tempo de espera",
				value: formatDuration(settings.cooldownMs),
				action: { action: "edit-cooldown", label: "Alterar" },
			},
		],
		actions: [switchAction(settings.enabled), { action: "reset", label: "Restaurar padrões" }],
	});
}

export function treasureResetPanel(ownerId: string): ContainerMessage {
	return settingsScreen({
		id: TREASURE_PANEL_ID,
		ownerId,
		category: "economy",
		title: "⚙️ Restaurar os drops de tesouro?",
		status: "Todos os números voltam ao padrão. Se os drops estão ligados, continua como está.",
		actions: [
			{ action: "reset-yes", label: "Restaurar", style: ButtonStyle.Danger },
			{ action: "reset-no", label: "Cancelar" },
		],
	});
}
