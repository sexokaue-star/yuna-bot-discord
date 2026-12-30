import { instanceConfig } from "@config/instance";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { inlineCode } from "@lib/format/format.util";
import { PREFIX_LIMITS, PREFIX_PANEL_ID } from "@lib/settings/settings.constants";
import { type PrefixPanelState } from "@lib/settings/settings.types";
import { settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import { sanitiseText } from "@testify/shared";

/** The prefix for text commands, from one screen rather than four subcommands. */

/** A prefix with a space in it can never match, and one that is only whitespace would match every message. */
export function checkPrefix(raw: string): { ok: true; value: string } | { ok: false; reason: string } {
	const value = sanitiseText(raw);

	if (value.length === 0) return { ok: false, reason: "O prefixo não pode ficar vazio." };
	if (value.length > PREFIX_LIMITS.maxLength) {
		return { ok: false, reason: `Deixe com até ${PREFIX_LIMITS.maxLength} caracteres.` };
	}
	if (/\s/.test(value))
		return { ok: false, reason: "Um prefixo não pode ter espaços — nada nunca combinaria com ele." };

	return { ok: true, value };
}

export function prefixPanel(state: PrefixPanelState, ownerId: string): ContainerMessage {
	return settingsScreen({
		id: PREFIX_PANEL_ID,
		ownerId,
		category: "settings",
		title: "⌨️ Prefixo dos comandos de texto",
		status: state.isEnabled
			? `Os membros podem usar comandos com ${inlineCode(`${state.prefix}help`)}, além do \`/help\`.`
			: "Os comandos de texto estão desligados aqui. Os comandos de barra continuam funcionando.",
		...(state.note !== undefined ? { note: state.note } : {}),
		rows: [
			{ label: "Prefixo", value: inlineCode(state.prefix), action: { action: "edit", label: "Alterar" } },
			{ label: "Comandos de texto", value: statusDot(state.isEnabled) },
		],
		actions: [
			switchAction(state.isEnabled),
			{
				action: "reset",
				label: `Restaurar para ${instanceConfig().defaultPrefix}`,
				disabled: state.prefix === instanceConfig().defaultPrefix,
			},
		],
		footer: "Mencionar o bot também funciona como prefixo, independente do que estiver aqui.",
	});
}
