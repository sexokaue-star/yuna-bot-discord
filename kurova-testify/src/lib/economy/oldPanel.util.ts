import { AttachmentBuilder } from "discord.js";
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

/** The old /daily hourglass thumbnail (assets/daily.png in the old bot), shrunk to thumbnail size. */
const DAILY_THUMB_PNG_BASE64 =
	"iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAABgFBMVEX9+an+85D96IT733n40nH8zl/3wlfytUfT1cbNvqTjr1G1" +
	"r7F65PdZ1fdhu+k+tvXjpD7bmze7n3iZnLPDiz25diaViI2ZcUpandJtia0zm+gwiNWAdINmcJY1dbcfcsmiXBuDWDdoXXNmUlh/" +
	"SSJ6PRVeR01hNidNTnZONmBMLl9PL1hIK11EK2BIKk4nYKcsVJJAOWMwOmJCKmFCKVo/KVs4Kls9JV48I185JF02JFw5JFo0I1o6" +
	"JFY8JE04IVs2HlYyHlUyGk8yGU0wGU06HDIwGUowGEouHFAvGUsuGEsvGEouGEovGEgvGEUwF0ovF0ovF0gvFkkuF0oxFi8sGk8s" +
	"GE4sGEwrGE0rF00sGUorF0orGEUqFkknFkcoFEUnFUInFEMoEzYmFUQlFEUmFEMlFEMkFEMlFEImFEElFEEmE0UmE0MmE0IkE0Ik" +
	"E0ElE0AkFEAkE0AkEz8jEz8jFDUkEkIkEj8jEj4iEkAiEj4hEj4iEjsiET4iEDQXCx9c9xUBAAAe/klEQVR42oWbCUNaydKGj4pE" +
	"YVzYRTlGwQVjNDpRsxhNVAKCYGSMCwoiQR1AEAYYQG+c+evfW9V9WDT3fjWKBzS8T1dVV1efZpTHh4dH2AOs0Wi0nvDVT7puVO8b" +
	"9LxSrlQb1WKuVKpUiqUcfuZKN+lUtlCq5fOpfCGXKZTL99V7eiN6tyq/n2Z8/RM/6w16Qm9O9qg8thQf2v+8Wm90vFKvVOgVUFQq" +
	"JVguVyjVS/nrVCGfKUAflsnmasVyhWErjYfqA71DlZ7X29+MZH8+PD4wwE9FG/Jj+59ATnta1ZDEezQq5UwqxXq1Qv76OnVLlzfX" +
	"9JgFQK2QK9UJoCr/Va1UrTYq9YcOgJZJD8Aawi/SGY2Kpo8RVUm6LhzayEH+8hIE14RxXSjkmYAdACtkCtlCAUGqiHdolArlJk31" +
	"FwgagPB7Kx6QozepViplevZQYXsoFzKXBHCZz+Dx+hqjLkgA1s+CCQA5BEz4sFpHwMqVZhr8hx38FKDpnbbLxk+hyd6Tl5XsZTbP" +
	"HrhkDAoGqWZSHAC6KkiQbKZ4D7FGOVepl6ocgcZDQ74zWUPkws+nSQgviNwVHqjgDTAW8gRyL3OJd5YAZOlUJl9gNQIoEIOUzyJI" +
	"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";

export function dailyThumbAttachment(): AttachmentBuilder {
	return new AttachmentBuilder(Buffer.from(DAILY_THUMB_PNG_BASE64, "base64"), { name: "daily.png" });
}
