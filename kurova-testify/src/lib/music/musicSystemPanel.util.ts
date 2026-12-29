import { ButtonStyle } from "discord.js";
import { customId } from "@core/button";
import { button, roleSelect, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, text, withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { MUSIC_ID } from "@lib/music/music.constants";
import { MUSIC_LIMITS } from "@lib/music/musicSettings.util";
import { type MusicSettings } from "@testify/shared";

/** Whether the music system runs in this server, and which roles may drive it. */

export function djLine(settings: MusicSettings): string {
	if (settings.djRoleIds.length === 0) return "Qualquer pessoa no servidor pode usar o player.";

	return `Só estes cargos podem usar o player: ${settings.djRoleIds.map((roleId) => `<@&${roleId}>`).join(" ")}`;
}

export function musicSystemPanel(
	settings: MusicSettings,
	userId: string,
	note?: string,
): ContainerMessage & { allowedMentions: { parse: [] } } {
	const parts: ContainerPart[] = [text("## 🎛️ Sistema de música")];

	if (note !== undefined) parts.push(text(`-# ${note}`));

	parts.push(
		text(
			settings.enabled
				? "**Ligado.** O `/play` e os controles do `/music` estão disponíveis neste servidor."
				: "**Desligado.** Todos os comandos de música ficam bloqueados aqui até ligar de novo.",
		),
		row(
			button({
				id: customId(MUSIC_ID, settings.enabled ? "system-off" : "system-on", userId),
				label: settings.enabled ? "Desativar" : "Ativar",
				emoji: settings.enabled ? "🚫" : "✅",
				style: settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success,
			}),
		),
		divider(),
		text("### 🎧 Cargos de DJ"),
		text(djLine(settings)),
		// Pre-ticked, so removing a role is deselecting it rather than a second control to find.
		row(
			roleSelect({
				id: customId(MUSIC_ID, "djroles", userId),
				placeholder: "Deixe vazio para qualquer pessoa usar",
				minValues: 0,
				maxValues: MUSIC_LIMITS.maxDjRoles,
				defaultRoleIds: settings.djRoleIds,
			}),
		),
		text("-# Quem tiver Gerenciar Servidor sempre pode usar o player, independente do que for escolhido aqui."),
	);

	return withoutPings(containerMessage(container({ category: "music", parts })));
}
