import { customId } from "@core/button";
import { permissionName } from "@core/language";
import { option, row, select } from "@lib/discord/components.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { ANTILINK_PANEL_ID } from "@lib/moderation/moderation.constants";
import { type AntiLinkPanelState } from "@lib/moderation/moderation.types";
import { settingsScreen, switchAction } from "@lib/settings/settingsScreen.util";
import { BYPASS_PERMISSIONS, DEFAULT_BYPASS, isBypassPermission } from "@testify/shared";

/** Link removal, configured from one screen. */

/** The permissions worth offering as a bypass live in `@testify/shared`, so the web form offers the same four. */
export { DEFAULT_BYPASS, isBypassPermission };

export function antiLinkPanel(state: AntiLinkPanelState, ownerId: string): ContainerMessage {
	return settingsScreen({
		id: ANTILINK_PANEL_ID,
		ownerId,
		category: "settings",
		title: "🔗 Remoção de links",
		status: state.enabled
			? `Links postados por membros sem **${permissionName("pt", state.bypass)}** são apagados e o membro é avisado.`
			: "Os membros podem postar links livremente. Ative abaixo.",
		...(state.note !== undefined ? { note: state.note } : {}),
		pickers: [
			{
				label: "Permissão que ignora",
				hint: "Quem tiver esta permissão pode postar links. Os links dos outros são removidos.",
				control: row(
					select({
						id: customId(ANTILINK_PANEL_ID, "bypass", ownerId),
						placeholder: "Quem ainda pode postar links…",
						disabled: !state.enabled,
						options: BYPASS_PERMISSIONS.map((permission) =>
							option({
								label: permissionName("pt", permission),
								value: permission,
								description: `Membros com ${permissionName("pt", permission)} não são filtrados`,
								selected: permission === state.bypass,
							}),
						),
					}),
				),
			},
		],
		actions: [switchAction(state.enabled)],
		footer: "Cada remoção é registrada como um aviso, então quem repete aparece em `/warn list`.",
	});
}
