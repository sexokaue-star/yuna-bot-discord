import { customId } from "@core/button";
import { KV_EMOJIS } from "@config/emojis";
import { channelSelect, option, row, select } from "@lib/discord/components.util";
import { withoutPings } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { blockquote, discordTime, formatNumber, truncate } from "@lib/format/format.util";
import { HONEYPOT_PANEL_ID } from "@lib/honeypot/honeypot.constants";
import { type ScreenRow, settingsScreen, statusDot, switchAction } from "@lib/settings/settingsScreen.util";
import {
	HONEYPOT_CLEANUP_HOURS,
	HONEYPOT_EXEMPT,
	HONEYPOT_LIMITS,
	type HoneypotExempt,
	honeypotExemptions,
	type HoneypotOverview,
	honeypotState,
} from "@testify/shared";

const EXEMPT_NAMES: Record<HoneypotExempt, string> = {
	ManageMessages: "Gerenciar mensagens",
	ModerateMembers: "Moderar membros",
	KickMembers: "Expulsar membros",
	BanMembers: "Banir membros",
	ManageGuild: "Gerenciar servidor",
	Administrator: "Administrador",
};

const PREVIEW = 300;

const DAY_HOURS = 24;

export function cleanupWords(hours: number): string {
	if (hours === 1) return "na última hora";
	return hours <= DAY_HOURS ? `nas últimas ${String(hours)} horas` : `nos últimos ${String(hours / DAY_HOURS)} dias`;
}

function exemptWords(exempt: HoneypotExempt): string {
	const [, ...stronger] = honeypotExemptions(exempt).map((permission) => EXEMPT_NAMES[permission]);
	return stronger.length === 0 ? "Ninguém mais, além do dono" : `Ou ${stronger.join(", ")}`;
}

/** Each thing stopping the trap from working, with what puts it right. */
function problems(trap: HoneypotOverview, channelGone: boolean): ScreenRow[] {
	const rows: ScreenRow[] = [];
	if (!trap.canBan) rows.push({ label: "⚠️ Não consigo remover ninguém", value: "Me dê a permissão Banir membros." });
	if (trap.channelId !== null && !channelGone) {
		if (!trap.canPost) {
			rows.push({
				label: "⚠️ Não consigo postar o aviso lá",
				value: "Deixe-me ver esse canal e enviar mensagens nele.",
			});
		}
		if (!trap.isOpen) {
			rows.push({
				label: "⚠️ Ninguém poderia cair nela",
				value: "Deixe o @everyone ver esse canal e enviar mensagens nele.",
			});
		}
		if (trap.enabled && trap.canPost && !trap.warningPosted) {
			rows.push({
				label: "⚠️ O aviso foi apagado",
				value: "Pressione **Postar o aviso de novo**, para os membros saberem que não devem postar lá.",
			});
		}
	}
	if (!trap.canInvite) {
		rows.push({
			label: "⚠️ Não consigo convidar as pessoas de volta",
			value:
				"Me dê Criar convite em um canal que o @everyone possa ver, diferente da armadilha, como seu canal de regras.",
		});
	}
	if (trap.catchHasNoPost) {
		rows.push({
			label: "⚠️ O registro de auditoria não tem postagem para uma captura",
			value:
				"Ative **Captura do honeypot** no painel, em **Registro de auditoria** (`/painel`) para ter uma postagem dizendo quem foi e o que foi feito.",
		});
	}
	return rows;
}

/** Whether anybody is being removed, and if not, why. */
function statusWords(trap: HoneypotOverview, channelGone: boolean): string {
	const place = `<#${trap.channelId ?? ""}>`;
	switch (honeypotState(trap, channelGone)) {
		case "none":
			return `${statusDot(false)} — escolha um canal de armadilha abaixo e depois ative.`;
		case "gone":
			return `${KV_EMOJIS.aviso} Não configurado — o canal de armadilha foi apagado. Escolha outro abaixo.`;
		case "off":
			return `${statusDot(false)} — postar em ${place} ainda não faz nada.`;
		case "used":
			return `${KV_EMOJIS.aviso} Ligado, mas ninguém é removido — **${trap.usedBy?.label ?? ""}** também usa ${place}. Mova um deles para outro canal.`;
		case "stuck":
			return `${KV_EMOJIS.aviso} Ligado, mas ninguém é removido — o que impede está marcado abaixo.`;
		case "oneWay":
			return `${statusDot(true)} — quem postar em ${place} é removido, sem convite para voltar.`;
		case "set":
			return `${statusDot(true)} — quem postar em ${place} é removido.`;
	}
}

function caughtWords({ caught, lastCaughtAt }: HoneypotOverview): string {
	if (caught === 0) return "Ninguém ainda.";
	const last = lastCaughtAt === null ? "" : `, a última ${discordTime(new Date(lastCaughtAt), "R")}`;
	return `**${formatNumber(caught)}** ${caught === 1 ? "pessoa" : "pessoas"}${last}.`;
}

export function honeypotPanel(
	trap: HoneypotOverview,
	ownerId: string,
	{ channelGone = false, note }: { channelGone?: boolean; note?: string } = {},
): ContainerMessage & { allowedMentions: { parse: [] } } {
	return withoutPings(
		settingsScreen({
			id: HONEYPOT_PANEL_ID,
			ownerId,
			category: "moderation",
			title: "🍯 Honeypot",
			status: statusWords(trap, channelGone),
			...(note !== undefined ? { note } : {}),
			rows: [
				{ label: "Pegos até agora", value: caughtWords(trap) },
				{
					label: "O aviso no canal",
					value: blockquote(truncate(trap.message, PREVIEW)),
					action: { action: "message", label: "Editar" },
				},
				...problems(trap, channelGone),
			],
			pickers: [
				{
					label: "Canal de armadilha",
					hint: "Crie um canal novo para isso. Um que os membros já usam é recusado.",
					control: row(
						channelSelect({
							id: customId(HONEYPOT_PANEL_ID, "channel", ownerId),
							placeholder: "Canal onde ninguém deve postar…",
							minValues: 0,
							...(trap.channelId === null || channelGone ? {} : { defaultChannelIds: [trap.channelId] }),
						}),
					),
				},
				{
					label: "Quem pode postar lá",
					hint: "Membros com esta permissão, ou uma mais poderosa, são deixados em paz.",
					control: row(
						select({
							id: customId(HONEYPOT_PANEL_ID, "exempt", ownerId),
							options: HONEYPOT_EXEMPT.map((permission) =>
								option({
									label: EXEMPT_NAMES[permission],
									value: permission,
									description: exemptWords(permission),
									selected: permission === trap.exemptPermission,
								}),
							),
						}),
					),
				},
				{
					label: "Mensagens a apagar",
					hint: "Quanto do que a pessoa postou no servidor inteiro vai junto com ela.",
					control: row(
						select({
							id: customId(HONEYPOT_PANEL_ID, "cleanup", ownerId),
							options: HONEYPOT_CLEANUP_HOURS.map((hours) =>
								option({
									label: `Mensagens ${cleanupWords(hours)}`,
									value: String(hours),
									selected: hours === trap.cleanupHours,
								}),
							),
						}),
					),
				},
			],
			actions: [
				// Says which it wants, so a second manager's press, or one on an old panel, cannot undo the first.
				{ ...switchAction(trap.enabled, trap.channelId !== null), action: trap.enabled ? "off" : "on" },
				{ action: "repost", label: "Postar o aviso de novo", disabled: !trap.enabled },
			],
			footer: `Quem postar lá é banido e desbanido na hora e recebe um convite de retorno que funciona uma vez em até ${String(HONEYPOT_LIMITS.inviteDays)} dias. Bots e webhooks são ignorados.`,
		}),
	);
}
