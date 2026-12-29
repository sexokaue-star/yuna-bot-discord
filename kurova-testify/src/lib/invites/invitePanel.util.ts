import { type StoredStanding } from "@database/repositories/inviteRepository";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { formatNumber } from "@lib/format/format.util";
import { INVITE_SETTINGS_ID } from "@lib/invites/invites.constants";
import {
	cannotPostRows,
	channelPicker,
	settingsScreen,
	statusDot,
	switchAction,
} from "@lib/settings/settingsScreen.util";
import { type InviteSettings } from "@testify/shared";

/** `/invites settings`: the switch and where each join is announced, applied on the press. */
export function inviteSettingsPanel(settings: InviteSettings, ownerId: string, note?: string): ContainerMessage {
	const status = !settings.canRead
		? `${statusDot(false)} — preciso da permissão Gerenciar servidor para ver qual convite cada membro usou.`
		: settings.enabled
			? `${statusDot(true)} — o convite de cada novo membro é registrado${settings.logChannelId === null ? "." : `, e anunciado em <#${settings.logChannelId}>.`}`
			: `${statusDot(false)} — as entradas não estão sendo registradas.`;

	return settingsScreen({
		id: INVITE_SETTINGS_ID,
		ownerId,
		category: "community",
		title: "📨 Rastreamento de convites",
		status,
		...(note !== undefined ? { note } : {}),
		rows: cannotPostRows(settings.logChannelId, settings.canSend),
		pickers: [
			channelPicker(INVITE_SETTINGS_ID, "channel", ownerId, {
				label: "Anunciar entradas em",
				hint: "Opcional. Cada entrada diz de quem era o convite. Ninguém é marcado.",
				placeholder: "Sem anúncios",
				channelId: settings.logChannelId,
				optional: true,
			}),
		],
		actions: [switchAction(settings.enabled, settings.canRead)],
		footer: "A contagem começa quando é ativado; membros que entraram antes não são contados.",
	});
}

/** One line per inviter on `/invites top`, ranked by the members who stayed. */
export function standingLines(top: readonly StoredStanding[], nameOf: (userId: string) => string): string {
	if (top.length === 0) return "Ninguém trouxe ninguém ainda, pelo que vi.";

	return top
		.map(
			(standing, index) =>
				`**${String(index + 1)}.** ${nameOf(standing.inviterId)} — ${formatNumber(standing.joins - standing.left)} ainda aqui, ${formatNumber(standing.left)} saíram`,
		)
		.join("\n");
}
