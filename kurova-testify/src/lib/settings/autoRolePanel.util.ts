import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { roleSelect, row } from "@lib/discord/components.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { AUTOROLE_PANEL_ID, MAX_AUTO_ROLES } from "@lib/settings/settings.constants";
import { roleValue, settingsScreen } from "@lib/settings/settingsScreen.util";

/** Auto-roles, as a pre-ticked menu rather than `add` and `remove` subcommands. */

interface AutoRolePanelState {
	roleIds: string[];
	/** Roles the bot cannot actually assign, so the panel can say so. */
	unusable?: string[];
	note?: string;
}

export function autoRolePanel(state: AutoRolePanelState, ownerId: string): ContainerMessage {
	const unusable = state.unusable ?? [];

	return settingsScreen({
		id: AUTOROLE_PANEL_ID,
		ownerId,
		category: "settings",
		title: "🎭 Cargos automáticos",
		status:
			state.roleIds.length === 0
				? "Membros novos ainda não recebem nada. Escolha os cargos abaixo."
				: `Membros novos recebem ${roleValue(state.roleIds)}.`,
		...(state.note !== undefined ? { note: state.note } : {}),
		rows:
			unusable.length === 0
				? []
				: [
						{
							label: "⚠️ Não consigo entregar estes",
							value: `${roleValue(unusable)}\nMova meu cargo para acima deles em Configurações do Servidor → Cargos, ou desmarque eles.`,
						},
					],
		pickers: [
			{
				label: "Cargos dados ao entrar",
				hint: "O que está marcado é o que membros novos recebem — desmarque um cargo para parar de entregar.",
				control: row(
					roleSelect({
						id: customId(AUTOROLE_PANEL_ID, "roles", ownerId),
						placeholder: "Cargos para dar a membros novos…",
						minValues: 0,
						maxValues: MAX_AUTO_ROLES,
						defaultRoleIds: state.roleIds,
					}),
				),
			},
		],
		actions: [
			{
				action: "clear",
				label: "Não dar nada",
				style: ButtonStyle.Danger,
				disabled: state.roleIds.length === 0,
			},
		],
		footer: "Vale no momento em que alguém entra. Cargos gerenciados por integrações não podem ser entregues.",
	});
}
