import { KV_EMOJIS, newEmoji, onlineEmoji } from "@config/emojis";
import { linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";
import { formatNumber, inlineCode } from "@lib/format/format.util";

export interface BotInfoData {
	name: string;
	avatarUrl: string | undefined;
	latencyMs: number;
	onlineFor: string;
	guilds: number;
	members: number;
	commands: number;
	prefix: string;
	version: string;
	developer: string;
	inviteUrl: string | null;
	supportUrl: string | null;
}

/** `/bot info` versão 2 (status primeiro): container sem cor lateral, `-#` no topo, emojis cinza. */
export function botInfoCard(data: BotInfoData): ContainerMessage {
	const head = [
		`-# ${data.name}  •  status`,
		`## ${data.name}`,
		`${onlineEmoji()} **Online e respondendo**`,
		"Seu servidor, do seu jeito — moderação, níveis, tickets, sorteios e muito mais.",
	].join("\n");

	const lines = [
		`${KV_EMOJIS.ping} **Latência** — ${String(Math.max(0, Math.round(data.latencyMs)))} ms`,
		`${KV_EMOJIS.nivel} **Online há** — ${data.onlineFor}`,
		`${KV_EMOJIS.servidor} **Servidores** — ${formatNumber(data.guilds)}  •  ${formatNumber(data.members)} membros`,
		`${KV_EMOJIS.livro} **Comandos** — ${formatNumber(data.commands)}  •  prefixo ${inlineCode(data.prefix)}`,
		`${KV_EMOJIS.engrenagem} **Versão** — v${data.version}`,
	].join("\n");

	const buttons = [
		...(data.inviteUrl === null
			? []
			: [linkButton("Adicionar ao servidor", data.inviteUrl, newEmoji("kv_adicionar") ?? KV_EMOJIS.ajuda)]),
		...(data.supportUrl === null ? [] : [linkButton("Servidor de suporte", data.supportUrl, KV_EMOJIS.ajuda)]),
	];

	return containerMessage(
		container({
			parts: [
				data.avatarUrl === undefined ? text(head) : sectionWithThumbnail(head, data.avatarUrl, data.name),
				divider(),
				text(lines),
				divider(),
				...(buttons.length === 0 ? [] : [row(...buttons)]),
				text(`-# ${data.name} v${data.version}  •  desenvolvido por ${data.developer}`),
			],
		}),
	);
}
