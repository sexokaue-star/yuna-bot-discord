import { KV_EMOJIS } from "@config/emojis";
import { linkButton, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import { type ContainerMessage } from "@lib/discord/discord.types";

export interface SpecsData {
	name: string;
	avatarUrl: string | undefined;
	platform: string;
	cores: number;
	latencyMs: number;
	botMemory: string;
	serverMemory: string;
	nodeMajor: string;
	cpuModel: string;
	discordJsVersion: string;
	heapUsed: string;
	version: string;
	statusUrl: string | null;
	supportUrl: string | null;
}

/** `/bot especificacoes` versão 1 (grade técnica): container sem cor lateral, `-#` no topo, emojis cinza. */
export function specsCard(data: SpecsData): ContainerMessage {
	const head = [`-# ${data.name}  •  hardware e ambiente`, "## Especificações"].join("\n");

	const grade = [
		`${KV_EMOJIS.servidor} **${data.platform}** plataforma  •  ${KV_EMOJIS.engrenagem} **${String(data.cores)} núcleos** processador`,
		`${KV_EMOJIS.ping} **${String(Math.max(0, Math.round(data.latencyMs)))} ms** latência  •  ${KV_EMOJIS.nivel} **${data.botMemory}** memória do bot`,
		`${KV_EMOJIS.clan} **${data.serverMemory}** memória do servidor  •  ${KV_EMOJIS.livro} **Node ${data.nodeMajor}** ambiente`,
	].join("\n");

	const lines = [
		`**Processador** — ${data.cpuModel}`,
		`**discord.js** — v${data.discordJsVersion}`,
		`**Heap usado** — ${data.heapUsed}`,
	].join("\n");

	const buttons = [
		...(data.statusUrl === null ? [] : [linkButton("Ver status", data.statusUrl, KV_EMOJIS.ping)]),
		...(data.supportUrl === null ? [] : [linkButton("Servidor de suporte", data.supportUrl, KV_EMOJIS.ajuda)]),
	];

	return containerMessage(
		container({
			parts: [
				data.avatarUrl === undefined ? text(head) : sectionWithThumbnail(head, data.avatarUrl, data.name),
				divider(),
				text(grade),
				divider(),
				text(lines),
				divider(),
				...(buttons.length === 0 ? [] : [row(...buttons)]),
				text(`-# ${data.name} v${data.version}  •  atualizado agora`),
			],
		}),
	);
}
