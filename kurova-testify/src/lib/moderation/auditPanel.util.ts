import { ButtonStyle } from "discord.js";
import { type BotLanguage } from "@config/languages";
import { theme } from "@config/theme";
import { customId } from "@core/button";
import { permissionList, say } from "@core/language";
import { button, channelSelect, confirmRow, option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithButton, text } from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { AUDIT_EVENT_LABELS } from "@lib/moderation/auditLabels.util";
import { AUDIT_PANEL_ID } from "@lib/moderation/moderation.constants";
import {
	AUDIT_EVENT_GROUP,
	AUDIT_EVENTS,
	AUDIT_GROUPS,
	auditChannelFor,
	type AuditChannelProblem,
	type AuditEvent,
	auditEventsIn,
	type AuditGroup,
	type AuditLogConfigResponse,
	type AuditLogTestResult,
	auditRouteOf,
	type AuditScope,
	isAuditEvent,
} from "@testify/shared";

/** Audit logging, set up from one message: a home screen, one screen per group and one per event. */

export interface AuditPanelView {
	ownerId: string;
	language: BotLanguage;
	hint?: string | null;
	note?: string;
}

const GROUP_LABELS: Record<AuditGroup, string> = {
	Messages: "Mensagens",
	Channels: "Canais",
	Roles: "Cargos",
	Members: "Membros",
	Server: "Servidor",
};

const GROUP_EMOJI: Record<AuditGroup, string> = {
	Messages: "✉️",
	Channels: "💬",
	Roles: "🏷️",
	Members: "👤",
	Server: "⚙️",
};

const MOST_PROBLEMS = 5;
const MOST_RESULTS = 8;

type On = AuditLogConfigResponse & { channelId: string };

const isOn = (state: AuditLogConfigResponse): state is On => state.enabled && state.channelId !== null;

const id = (view: AuditPanelView, action: string, ...args: string[]): string =>
	customId(AUDIT_PANEL_ID, action, ...args, view.ownerId);

function drawn(parts: ContainerPart[]): ContainerMessage {
	return containerMessage(container({ category: "settings", parts }));
}

const noted = ({ note }: AuditPanelView): ContainerPart[] => (note === undefined ? [] : [text(note)]);

const hinted = ({ hint }: AuditPanelView): ContainerPart[] => (typeof hint === "string" ? [text(`-# ${hint}`)] : []);

export function auditPanel(state: AuditLogConfigResponse, view: AuditPanelView): ContainerMessage {
	if (!isOn(state)) return offScreen(view);

	const warnings = [...problemLines(state, state.problems, view.language), ...actorWarning(state, view.language)];
	return drawn([
		text(
			`## ${theme.emoji.auditLog} Registro de auditoria\n` +
				`Postando em <#${state.channelId}>, exceto onde um grupo ou evento tem um canal próprio.\n` +
				`-# ${String(state.events.length)} de ${String(AUDIT_EVENTS.length)} tipos de evento estão ligados`,
		),
		...noted(view),
		...(warnings.length === 0 ? [] : [text(warnings.join("\n"))]),
		divider(),
		...AUDIT_GROUPS.map((group) =>
			sectionWithButton(
				groupLines(state, group),
				button({ id: id(view, "group", group), label: "Alterar", style: ButtonStyle.Secondary }),
			),
		),
		divider(),
		row(channelSelect({ id: id(view, "main"), placeholder: "Mover o canal principal…" })),
		row(
			button({
				id: id(view, "all"),
				label: "Ligar tudo",
				disabled: state.events.length === AUDIT_EVENTS.length,
			}),
			button({
				id: id(view, "test"),
				label: "Enviar um teste",
				style: ButtonStyle.Primary,
				disabled: state.events.length === 0,
			}),
			button({ id: id(view, "off"), label: "Desligar", style: ButtonStyle.Danger }),
		),
		...hinted(view),
	]);
}

function offScreen(view: AuditPanelView): ContainerMessage {
	return drawn([
		text(
			`## ${theme.emoji.auditLog} Registro de auditoria\n` +
				"Isto está desligado. Escolha um canal para ligar com todos os tipos de evento e depois altere os que quiser.\n" +
				"-# O registro cita mensagens e diz quem fez o quê, então escolha um canal que só seus moderadores possam ler.",
		),
		...noted(view),
		divider(),
		row(channelSelect({ id: id(view, "on"), placeholder: "Escolha um canal para o registro…" })),
		...hinted(view),
	]);
}

function onOf(state: On, group: AuditGroup): AuditEvent[] {
	return auditEventsIn(group).filter((event) => state.events.includes(event));
}

function groupLines(state: On, group: AuditGroup): string {
	const events = auditEventsIn(group);
	const on = onOf(state, group);
	const usual = auditRouteOf(state.routes, group) ?? state.channelId;
	return (
		`**${GROUP_EMOJI[group]} ${GROUP_LABELS[group]}** em <#${usual}>\n` +
		`-# ${on.length === 0 ? "Tudo desligado" : on.length === events.length ? "Tudo ligado" : `${String(on.length)} de ${String(events.length)} ligados`}` +
		elsewhere(state, group)
	);
}

function elsewhere(state: On, group: AuditGroup): string {
	return auditEventsIn(group)
		.flatMap((event) => {
			const own = auditRouteOf(state.routes, event);
			return own === null ? [] : [`\n-# ${AUDIT_EVENT_LABELS[event].label} em <#${own}>`];
		})
		.join("");
}

export function scopeLabel(scope: AuditScope): string {
	return isAuditEvent(scope) ? AUDIT_EVENT_LABELS[scope].label : GROUP_LABELS[scope];
}

/** What a channel is used for, since one that was deleted has no name left to show. */
function usedFor(state: On, channelId: string): string {
	const scopes = state.routes.filter((route) => route.channelId === channelId).map(({ scope }) => scopeLabel(scope));
	return [...(state.channelId === channelId ? ["o registro principal"] : []), ...scopes].join(", ");
}

function problemLines(state: On, problems: AuditChannelProblem[], language: BotLanguage): string[] {
	const lines = problems.slice(0, MOST_PROBLEMS).map(({ channelId, gone, missing }) => {
		const lost = `Nada chega de ${usedFor(state, channelId)} até isso ser corrigido.`;
		return gone
			? `⚠️ O canal de ${usedFor(state, channelId)} foi apagado. Nada chega até você escolher outro.`
			: `⚠️ ${say(language, "iNeedIn", { channel: `<#${channelId}>`, permissions: permissionList(language, missing) })}. ${lost}`;
	});
	const more = problems.length - MOST_PROBLEMS;
	return more > 0 ? [...lines, `⚠️ Mais ${String(more)} canais também têm um problema.`] : lines;
}

function actorWarning(state: On, language: BotLanguage): string[] {
	if (state.namesActor) return [];
	const needs = say(language, "iNeed", { permissions: permissionList(language, ["ViewAuditLog"]) });
	return [`⚠️ ${needs}. Sem isso, uma postagem não pode dizer quem fez uma alteração.`];
}

export function auditGroupPanel(
	state: AuditLogConfigResponse,
	group: AuditGroup,
	view: AuditPanelView,
): ContainerMessage {
	if (!isOn(state)) return offScreen(view);

	const events = auditEventsIn(group);
	const own = auditRouteOf(state.routes, group);
	const channelId = own ?? state.channelId;

	return drawn([
		text(
			`## ${GROUP_EMOJI[group]} ${GROUP_LABELS[group]}\n` +
				`Postado em <#${channelId}>, ${own === null ? "o canal principal" : "um canal próprio"}.` +
				elsewhere(state, group),
		),
		...noted(view),
		...problemsHere(state, [channelId, ...events.map((event) => auditChannelFor(state, event))], view),
		divider(),
		row(
			select({
				id: id(view, "events", group),
				placeholder: "Tudo desligado. Escolha o que registrar…",
				minValues: 0,
				maxValues: events.length,
				options: events.map((event) =>
					option({
						label: AUDIT_EVENT_LABELS[event].label,
						value: event,
						description: AUDIT_EVENT_LABELS[event].describes,
						selected: state.events.includes(event),
					}),
				),
			}),
		),
		row(
			channelSelect({ id: id(view, "route", group), placeholder: `Dar um canal próprio para ${GROUP_LABELS[group]}…` }),
		),
		row(
			select({
				id: id(view, "event", group),
				placeholder: "Dar um canal próprio a um evento…",
				options: events.map((event) =>
					option({
						label: AUDIT_EVENT_LABELS[event].label,
						value: event,
						description:
							auditRouteOf(state.routes, event) === null ? "Vai para onde o grupo vai" : "Tem um canal próprio",
					}),
				),
			}),
		),
		row(
			button({ id: id(view, "home"), label: "Voltar" }),
			button({ id: id(view, "unroute", group), label: "Usar o canal principal", disabled: own === null }),
		),
	]);
}

export function auditEventPanel(
	state: AuditLogConfigResponse,
	event: AuditEvent,
	view: AuditPanelView,
): ContainerMessage {
	if (!isOn(state)) return offScreen(view);

	const group = AUDIT_EVENT_GROUP[event];
	const own = auditRouteOf(state.routes, event);
	const channelId = auditChannelFor(state, event);
	const on = state.events.includes(event);
	const whose =
		own !== null
			? "um canal próprio"
			: auditRouteOf(state.routes, group) !== null
				? `o canal de ${GROUP_LABELS[group]}`
				: "o canal principal";

	return drawn([
		text(
			`## ${GROUP_EMOJI[group]} ${AUDIT_EVENT_LABELS[event].label}\n` +
				`${on ? "Postado" : "Isto está desligado. Seria postado"} em <#${channelId}>, ${whose}.\n` +
				`-# ${AUDIT_EVENT_LABELS[event].describes}`,
		),
		...noted(view),
		...problemsHere(state, [channelId], view),
		divider(),
		row(channelSelect({ id: id(view, "route", event), placeholder: "Dar um canal próprio…" })),
		row(
			button({ id: id(view, "group", group), label: `Voltar para ${GROUP_LABELS[group]}` }),
			button({ id: id(view, "unroute", event), label: "Postar junto com o grupo", disabled: own === null }),
			button({
				id: id(view, on ? "mute" : "unmute", event),
				label: on ? "Desligar isto" : "Ligar isto",
				style: on ? ButtonStyle.Danger : ButtonStyle.Success,
			}),
		),
	]);
}

function problemsHere(state: On, channelIds: string[], { language }: AuditPanelView): ContainerPart[] {
	const here = state.problems.filter(({ channelId }) => channelIds.includes(channelId));
	return here.length === 0 ? [] : [text(problemLines(state, here, language).join("\n"))];
}

/** Asked only when there is something to lose, since turning it back on starts from one channel again. */
export function auditOffPanel(state: AuditLogConfigResponse, view: AuditPanelView): ContainerMessage {
	const count = state.routes.length;
	return drawn([
		text(
			"## Desligar o registro de auditoria?\n" +
				`Nada é registrado até você ligar de novo, e ${count === 1 ? "o canal" : `os ${String(count)} canais`} ` +
				"que você deu a grupos e eventos são esquecidos.",
		),
		confirmRow(AUDIT_PANEL_ID, "off", view.ownerId),
	]);
}

export function auditTestNote({ results }: AuditLogTestResult): string {
	const [arrived, lost] = [results.filter(({ delivered }) => delivered), results.filter((one) => !one.delivered)];
	const lines = [...lost, ...arrived]
		.slice(0, MOST_RESULTS)
		.map(({ channelId, delivered, reason }) =>
			delivered ? `✅ <#${channelId}>` : `❌ <#${channelId}>: ${reason ?? "Este canal foi apagado."}`,
		);
	const more = results.length - lines.length;

	return [
		`**O teste chegou a ${String(arrived.length)} de ${String(results.length)}**`,
		...lines,
		...(more > 0 ? [`-# E mais ${String(more)}`] : []),
	].join("\n");
}
