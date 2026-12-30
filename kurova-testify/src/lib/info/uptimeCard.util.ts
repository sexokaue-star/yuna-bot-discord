import { KV_EMOJIS, onlineEmoji } from "@config/emojis";
import { linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { formatDurationLong } from "@lib/format/format.util";

export interface UptimeData {
	name: string;
	avatarUrl: string | undefined;
	processMs: number;
	gatewayMs: number | null;
	latencyMs: number;
	version: string;
	statusUrl: string | null;
	supportUrl: string | null;
}

function shortDuration(ms: number): string {
	const totalSeconds = Math.max(0, Math.floor(ms / 1000));
	const days = Math.floor(totalSeconds / 86_400);
	const hours = Math.floor((totalSeconds % 86_400) / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	if (days > 0) return `${String(days)} d ${String(hours)} h`;
	if (hours > 0) return `${String(hours)} h ${String(minutes)} min`;
	if (minutes > 0) return `${String(minutes)} min ${String(seconds)} s`;
	return `${String(seconds)} s`;
}

/** `/bot tempo-online` versão 2 (status primeiro): container sem cor lateral, `-#` no topo, emojis cinza. */
export function uptimeCard(data: UptimeData): ContainerMessage {
	const head = [
		`-# ${data.name}  •  status`,
		"## Tempo online",
		`${onlineEmoji()} **Online há ${formatDurationLong(data.processMs)}**`,
		"Respondendo normalmente desde que ligou.",
	].join("\n");

	const lines = [
		`${KV_EMOJIS.relogio} **Processo** — ${shortDuration(data.processMs)}`,
		`${KV_EMOJIS.ping} **Gateway** — ${data.gatewayMs === null ? "não conectado" : shortDuration(data.gatewayMs)}`,
		`${KV_EMOJIS.calendario} **Iniciado** — há ${formatDurationLong(data.processMs)}`,
		`${KV_EMOJIS.raio} **Latência** — ${String(Math.max(0, Math.round(data.latencyMs)))} ms`,
	].join("\n");

	const connectNote =
		data.gatewayMs === null
			? "Ainda conectando no Discord."
			: `Levou ${formatDurationLong(Math.max(0, data.processMs - data.gatewayMs))} pra conectar no Discord.`;

	const buttons = [
		...(data.statusUrl === null ? [] : [linkButton("Ver status", data.statusUrl, KV_EMOJIS.ping)]),
		...(data.supportUrl === null ? [] : [linkButton("Suporte", data.supportUrl, KV_EMOJIS.ajuda)]),
	];

	return containerMessage(
		container({
			parts: [
				data.avatarUrl === undefined ? text(head) : sectionWithThumbnail(head, data.avatarUrl, data.name),
				divider(),
				text(lines),
				divider(),
				text(connectNote),
				...(buttons.length === 0 ? [] : [row(...buttons)]),
				text(`-# ${data.name} v${data.version}  •  atualizado agora`),
			],
		}),
	);
}
