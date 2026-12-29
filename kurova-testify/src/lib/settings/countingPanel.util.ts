import { ButtonStyle } from "discord.js";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { formatNumber } from "@lib/format/format.util";
import { COUNTING_PANEL_ID } from "@lib/settings/settings.constants";
import { type CountingPanelState } from "@lib/settings/settings.types";
import { channelPicker, channelValue, settingsScreen } from "@lib/settings/settingsScreen.util";

/** The counting game, configured from one screen rather than four subcommands. */

export function countingPanel(state: CountingPanelState, ownerId: string): ContainerMessage {
	const off = state.channelId === null;

	return settingsScreen({
		id: COUNTING_PANEL_ID,
		ownerId,
		category: "settings",
		title: "🔢 Contagem",
		status: off
			? "Ainda não está rodando. Escolha um canal e os membros podem começar a contar do **1**."
			: `Os membros estão contando em ${channelValue(state.channelId)}.`,
		...(state.note !== undefined ? { note: state.note } : {}),
		rows: off
			? []
			: [
					{
						label: "Próximo número",
						value: formatNumber(state.count + 1),
						action: { action: "reset", label: "Reiniciar" },
					},
					{
						label: "Meta",
						value: formatNumber(state.goal),
						action: { action: "goal", label: "Alterar" },
					},
					...(state.canPost
						? []
						: [
								{
									label: "⚠️ Não consigo responder lá",
									value: "Me deixe enviar mensagens, inserir links e adicionar reações nesse canal, ou escolha outro.",
								},
							]),
				],
		pickers: [
			channelPicker(COUNTING_PANEL_ID, "channel", ownerId, {
				label: "Canal da contagem",
				hint: "Onde os membros contam. Mover mantém o número atual.",
				placeholder: off ? "Contar em…" : "Mover a contagem para outro lugar…",
				channelId: state.channelId,
			}),
		],
		actions: [{ action: "off", label: "Desativar", style: ButtonStyle.Danger, disabled: off }],
		footer: "Ninguém pode contar duas vezes seguidas, e um número errado volta todo mundo para o 1.",
	});
}
