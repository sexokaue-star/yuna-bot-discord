import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { button, row } from "@lib/discord/components.util";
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

/**
 * The old cooldown reminder button ("Definir lembrete", Secondary + alarme), on every
 * cooldown command's success and cooldown panels. The due second travels in the custom ID
 * and the owner last; the handler lives in src/buttons/economyActivities.ts and stores one
 * reminder per command, updating it on a repeated click, as the old bot did.
 */
/** Same handler as the activities (src/buttons/economyActivities.ts), action "lembrete". */
export const ECONOMY_LEMBRETE_ID = "economy-activities";

export type LembreteComando =
	"daily" | "semanal" | "mensal" | "trabalhar" | "crime" | "pescar" | "cacar" | "minerar" | "caixa";

/** The old reminder wording per command: name for confirmations, notice when it fires. */
export const LEMBRETE_TEXTOS: Record<LembreteComando, { nome: string; disponivel: string; acao: string }> = {
	daily: {
		nome: "daily",
		disponivel: "Seu **daily** já está disponível!",
		acao: "Use /daily para coletar sua recompensa.",
	},
	semanal: {
		nome: "/semanal",
		disponivel: "Seu **/semanal** já está disponível!",
		acao: "Use /semanal para coletar sua recompensa.",
	},
	mensal: {
		nome: "/mensal",
		disponivel: "Seu **/mensal** já está disponível!",
		acao: "Use /mensal para coletar sua recompensa.",
	},
	trabalhar: {
		nome: "/trabalhar",
		disponivel: "O **/trabalhar** já liberou!",
		acao: "Use /trabalhar para começar outro turno.",
	},
	crime: {
		nome: "/crime",
		disponivel: "Seu **/crime** já está disponível!",
		acao: "Use /crime para tentar outro golpe.",
	},
	pescar: {
		nome: "/pescar",
		disponivel: "Seu **/pescar** já está disponível!",
		acao: "Use /pescar para pescar de novo.",
	},
	cacar: {
		nome: "/caçar",
		disponivel: "Seu **/caçar** já está disponível!",
		acao: "Use /caçar para caçar de novo.",
	},
	minerar: {
		nome: "/minerar",
		disponivel: "Seu **/minerar** já está disponível!",
		acao: "Use /minerar para minerar de novo.",
	},
	caixa: {
		nome: "/caixa",
		disponivel: "Você já pode comprar outra **caixa**!",
		acao: "Use /caixa para escolher e abrir uma caixa.",
	},
};

export interface LembreteOptions {
	comando: LembreteComando;
	ownerId: string;
	/** When the command frees up, epoch ms; the reminder fires then. */
	liberaEmMs: number;
}

export function lembreteRow(options: LembreteOptions): ContainerPart {
	return row(
		button({
			id: customId(
				ECONOMY_LEMBRETE_ID,
				"lembrete",
				options.comando,
				Math.floor(options.liberaEmMs / 1000),
				options.ownerId,
			),
			label: "Definir lembrete",
			emoji: KV_EMOJIS.lembrete,
		}),
	);
}

export interface OldPanelOptions {
	/** Title emoji; the old painel() took one per command (calendario, pata, presente...). */
	emoji?: string;
	titulo: string;
	texto: string;
	linhas?: string[];
	rodape?: string;
	lembrete?: LembreteOptions;
}

/** The old economy panel: a Components V2 container with no accent colour. */
export function oldEconomyPanel(options: OldPanelOptions): ContainerMessage {
	const parts: ContainerPart[] = [
		text(`## ${options.emoji ?? KV_EMOJIS.calendario} ${options.titulo}`),
		text(options.texto),
	];
	if (options.linhas !== undefined && options.linhas.length > 0) {
		parts.push(divider(), text(options.linhas.join("\n")));
	}
	if (options.rodape !== undefined) {
		parts.push(divider(), text(`-# ${options.rodape}`));
	}
	if (options.lembrete !== undefined) parts.push(lembreteRow(options.lembrete));
	return containerMessage(container({ parts }));
}

export function oldWalletLine(antes: number, depois: number): string {
	return `**Carteira:** ${formatOldCoins(antes)} → **${formatOldCoins(depois)}** moedas 🪙`;
}

export function oldRewardLine(amount: number): string {
	return `➕ **+${formatOldCoins(amount)}** 🪙 moedas`;
}
