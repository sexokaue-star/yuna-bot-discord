import { defineCommand } from "@core/command";
import { sendShardlensNow, shardlensStatus } from "@lib/bot";
import { embed, reply } from "@lib/discord";
import { discordTime, formatNumber } from "@lib/format";
import { type ShardlensFlush, type ShardlensState, type ShardlensStatus } from "@testify/shared";

const STATES: Record<ShardlensState, string> = {
	off: "Desligado. Nada está conectado e nada é enviado. Defina `SHARDLENS_MONGODB=true` para rodar um coletor dentro do bot no MongoDB dele, ou `SHARDLENS_URL` e `SHARDLENS_INGEST_KEY` para enviar para um que você mesmo roda.",
	waiting: "Aguardando o coletor responder. Os eventos esperam na memória e vão assim que ele responder.",
	sending:
		"Enviando a cada poucos segundos. Quem executou cada comando só é identificado enquanto o coletor está em modo de auditoria; fora isso, vai com hash.",
};

export function shardlensEmbed(status: ShardlensStatus, note?: string) {
	const lines = [STATES[status.state]];
	if (note !== undefined) lines.unshift(note, "");
	if (status.collector !== null) {
		lines.push("", `Painel dele: ${status.collector}${status.inBot ? ", na máquina onde o bot roda" : ""}`);
	}

	const problem = status.lastProblem;
	return embed({
		category: "owner",
		title: "Análises do Shardlens",
		description: lines.join("\n"),
		fields:
			status.state === "off"
				? []
				: [
						{ name: "Modo", value: status.mode ?? "Só dá para saber quando o coletor responder", inline: true },
						{ name: "Aguardando envio", value: formatNumber(status.queued), inline: true },
						{ name: "Ainda sendo respondidos", value: formatNumber(status.waitingForResponse), inline: true },
						{ name: "Descartados", value: formatNumber(status.dropped), inline: true },
						{ name: "Envios que falharam", value: formatNumber(status.failedSends), inline: true },
						{
							name: "Último problema",
							value:
								problem === null
									? "Nenhum desde que o bot iniciou"
									: `\`${problem.name}\` ${discordTime(Date.parse(problem.at), "R")}`,
							inline: true,
						},
					],
	});
}

export function sendNote(flushed: ShardlensFlush): string {
	if (flushed.problem !== null) {
		return `Não consegui enviar (\`${flushed.problem}\`). Ele guarda os eventos e tenta de novo sozinho.`;
	}
	if (flushed.sent === 0) return "Nada estava aguardando envio.";
	return "Enviei o que estava aguardando.";
}

export default defineCommand({
	name: "shardlens",
	description: "Shows how the bot's Shardlens analytics are doing.",
	category: "owner",
	private: true,
	ownerOnly: true,
	subcommands: [
		{
			name: "status",
			description: "Shows whether analytics are on, where they go and what is waiting.",
			async run(interaction, client) {
				await reply(interaction, { embeds: [shardlensEmbed(shardlensStatus(client))] });
			},
		},
		{
			name: "send",
			description: "Sends what is waiting now rather than at the next five-second send.",
			async run(interaction, client) {
				await interaction.deferReply();
				const flushed = await sendShardlensNow(client);
				const status = flushed?.status ?? shardlensStatus(client);
				await reply(interaction, {
					embeds: [shardlensEmbed(status, flushed === null ? undefined : sendNote(flushed))],
				});
			},
		},
	],
});
