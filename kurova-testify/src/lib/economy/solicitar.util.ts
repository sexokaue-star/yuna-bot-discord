import { ButtonStyle, type User } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import type { ContainerMessage } from "@lib/discord/discord.types";
import { fmt } from "@lib/economy/economy.util";
import { ECONOMY_BANK_ID } from "@lib/economy/extrato.util";

export const SOLICITACAO_TTL_MS = 24 * 60 * 60 * 1000;
/** The old per-transfer limits at the current scale (old máximo 100.000 × 1.000). */
export const SOLICITAR_MINIMO = 1;
export const SOLICITAR_MAXIMO = 100_000_000;

/**
 * A solicitação carries its whole state in the buttons' custom IDs (nonce,
 * solicitante, valor, creation second; who pays last), so no record is stored.
 * This set only claims a nonce while an answer is being processed, so a double
 * click cannot debit twice; the answered message loses its buttons.
 */
const claimed = new Set<string>();

export function claimSolicitacao(nonce: string): boolean {
	if (claimed.has(nonce)) return false;
	claimed.add(nonce);
	setTimeout(() => claimed.delete(nonce), SOLICITACAO_TTL_MS).unref();
	return true;
}

export function releaseSolicitacao(nonce: string): void {
	claimed.delete(nonce);
}

export interface SolicitacaoState {
	nonce: string;
	solicitanteId: string;
	valor: number;
	criadaEmSeg: number;
	pagadorId: string;
}

export function buildSolicitacaoMessage(
	solicitante: User,
	valor: number,
	motivo: string,
	state: SolicitacaoState,
): ContainerMessage {
	const linhas = [`**Valor:** ${fmt(valor)} moedas ${KV_EMOJIS.grafico}`];
	if (motivo !== "") linhas.push(`**Motivo:** ${motivo}`);
	const painel = container({
		parts: [
			sectionWithThumbnail(
				`# ${KV_EMOJIS.grafico} Solicitação de moedas\n<@${solicitante.id}> pediu **${fmt(valor)} moedas** para você.`,
				solicitante.displayAvatarURL({ size: 128 }),
			),
			divider(),
			text(linhas.join("\n")),
			divider(),
			text(
				`-# Só você pode aceitar ou recusar • Expira em ${String(Math.round(SOLICITACAO_TTL_MS / 3600000))} horas • Ao aceitar, o valor é enviado imediatamente`,
			),
			row(
				button({
					id: customId(
						ECONOMY_BANK_ID,
						"solicitar-aceitar",
						state.nonce,
						state.solicitanteId,
						state.valor,
						state.criadaEmSeg,
						state.pagadorId,
					),
					label: "Aceitar",
					emoji: KV_EMOJIS.sucesso,
					style: ButtonStyle.Success,
				}),
				button({
					id: customId(
						ECONOMY_BANK_ID,
						"solicitar-recusar",
						state.nonce,
						state.solicitanteId,
						state.valor,
						state.criadaEmSeg,
						state.pagadorId,
					),
					label: "Recusar",
					emoji: KV_EMOJIS.erro,
					style: ButtonStyle.Danger,
				}),
			),
		],
	});
	return containerMessage(painel);
}

export function solicitacaoExpirada(criadaEmSeg: number, agora = Date.now()): boolean {
	return agora - criadaEmSeg * 1000 > SOLICITACAO_TTL_MS;
}
