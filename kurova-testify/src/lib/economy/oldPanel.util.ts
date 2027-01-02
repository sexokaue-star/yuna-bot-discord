import { KV_EMOJIS } from "@config/emojis";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";

const DAY_MS = 24 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;

/** The old long cooldown wording: "6 dias e 3h", "2 dias", "5h 12min". */
export function tempoRestanteLongo(ms: number): string {
	if (ms <= 0) return "agora";
	const dias = Math.floor(ms / DAY_MS);
	const horas = Math.floor((ms % DAY_MS) / (60 * MIN_MS));
	const minutos = Math.floor((ms % (60 * MIN_MS)) / MIN_MS);
	const segundos = Math.floor((ms % MIN_MS) / 1000);
	if (dias > 0) {
		return horas > 0 ? `${dias} ${dias === 1 ? "dia" : "dias"} e ${horas}h` : `${dias} ${dias === 1 ? "dia" : "dias"}`;
	}
	if (horas > 0) return minutos > 0 ? `${horas}h ${minutos}min` : `${horas}h`;
	if (minutos > 0) return `${minutos}min`;
	return `${Math.max(segundos, 1)}s`;
}

export interface OldPanelOptions {
	titulo: string;
	texto: string;
	linhas?: string[];
	rodape?: string;
}

/** The old economy panel: a Components V2 container with no accent colour. */
export function oldEconomyPanel(options: OldPanelOptions): ContainerMessage {
	const parts: ContainerPart[] = [text(`## ${KV_EMOJIS.calendario} ${options.titulo}`), text(options.texto)];
	if (options.linhas !== undefined && options.linhas.length > 0) {
		parts.push(divider(), text(options.linhas.join("\n")));
	}
	if (options.rodape !== undefined) {
		parts.push(divider(), text(`-# ${options.rodape}`));
	}
	return containerMessage(container({ parts }));
}

export function oldWalletLine(antes: number, depois: number): string {
	return `**Carteira:** ${formatOldCoins(antes)} → **${formatOldCoins(depois)}** moedas 🪙`;
}

export function oldRewardLine(amount: number): string {
	return `➕ **+${formatOldCoins(amount)}** 🪙 moedas`;
}
