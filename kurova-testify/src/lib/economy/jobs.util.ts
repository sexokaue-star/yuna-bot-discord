import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { option, row, select } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import { type ContainerMessage, type ContainerPart } from "@lib/discord/discord.types";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";
import { lembreteRow } from "@lib/economy/oldPanel.util";

export const ECONOMY_JOBS_ID = "economy-jobs";

/** The old shift: one hour between turns, shared across professions, about eight seconds on screen, +10 XP. */
export const WORK_COOLDOWN_MS = 60 * 60 * 1000;
export const WORK_SHIFT_MS = 8000;
export const WORK_XP = 10;

export interface Profession {
	id: string;
	nome: string;
	icone: string;
	descricao: string;
	nivelMin: number;
	recompensaMin: number;
	recompensaMax: number;
	cenarios: string[];
}

/**
 * The old bot's seven professions, word for word. Rewards are the old ranges at the current
 * economy's scale (x1000: 50-150 became 50K-150K), like the daily and weekly ports.
 * Icons stay the old unicode ones; the grey kv mapping in text() swaps the ones it knows.
 */
export const WORK_PROFESSIONS: Profession[] = [
	{
		id: "organizador",
		nome: "Organizador de Estoque",
		icone: "📦",
		descricao: "Organiza caixas, conta o estoque e deixa tudo no lugar.",
		nivelMin: 0,
		recompensaMin: 50_000,
		recompensaMax: 150_000,
		cenarios: [
			"organizou o estoque e contou todas as caixas",
			"arrumou as prateleiras do depósito",
			"separou os pedidos para a entrega",
			"etiquetou os produtos novos que chegaram",
		],
	},
	{
		id: "atendente",
		nome: "Atendente",
		icone: "😄",
		descricao: "Atende os clientes, anota pedidos e resolve dúvidas.",
		nivelMin: 5,
		recompensaMin: 80_000,
		recompensaMax: 200_000,
		cenarios: [
			"atendeu os clientes com paciência e um sorriso",
			"anotou os pedidos do dia no balcão",
			"resolveu as dúvidas dos clientes",
			"serviu as mesas do salão",
		],
	},
	{
		id: "cozinheiro",
		nome: "Cozinheiro",
		icone: "👨‍🍳",
		descricao: "Prepara os pratos do dia na cozinha do servidor.",
		nivelMin: 10,
		recompensaMin: 120_000,
		recompensaMax: 280_000,
		cenarios: [
			"preparou o prato do dia na cozinha",
			"cortou os ingredientes e acendeu o fogão",
			"montou os lanches do almoço",
			"experimentou uma receita nova e deu certo",
		],
	},
	{
		id: "mecanico",
		nome: "Mecânico",
		icone: "🔨",
		descricao: "Conserta veículos e deixa tudo funcionando.",
		nivelMin: 15,
		recompensaMin: 180_000,
		recompensaMax: 380_000,
		cenarios: [
			"trocou o óleo e revisou o motor",
			"consertou o freio do carro do cliente",
			"alinhou as rodas e calibrou os pneus",
			"diagnosticou o barulho estranho no motor",
		],
	},
	{
		id: "programador",
		nome: "Programador",
		icone: "💻",
		descricao: "Escreve código, corrige bugs e lança novidades.",
		nivelMin: 20,
		recompensaMin: 250_000,
		recompensaMax: 500_000,
		cenarios: [
			"corrigiu um bug que ninguém achava",
			"escreveu uma função nova para o sistema",
			"fez o deploy da atualização",
			"otimizou o código e tudo ficou mais rápido",
		],
	},
	{
		id: "gerente",
		nome: "Gerente",
		icone: "📊",
		descricao: "Comanda a equipe, organiza as metas e fecha o mês.",
		nivelMin: 30,
		recompensaMin: 350_000,
		recompensaMax: 700_000,
		cenarios: [
			"organizou a escala da equipe da semana",
			"fechou as metas do mês com o time",
			"resolveu um problema com um fornecedor",
			"apresentou os resultados na reunião",
		],
	},
	{
		id: "empresario",
		nome: "Empresário",
		icone: "💼",
		descricao: "Administra a empresa, fecha negócios e expande o império.",
		nivelMin: 50,
		recompensaMin: 500_000,
		recompensaMax: 1_000_000,
		cenarios: [
			"fechou um contrato importante",
			"abriu uma filial nova da empresa",
			"negociou com investidores",
			"aprovou a expansão do negócio",
		],
	},
];

/** The stored profession, or Organizador de Estoque for a new account and for names the old scale left behind. */
export function professionById(stored: string | null | undefined): Profession {
	return WORK_PROFESSIONS.find((profession) => profession.id === stored) ?? WORK_PROFESSIONS[0]!;
}

export function randomCenario(profession: Profession): string {
	return profession.cenarios[Math.floor(Math.random() * profession.cenarios.length)] ?? "trabalhou duro";
}

/** The old bot's dark Giphy GIFs, one per profession (programador has two), straight from its catalogue. */
const WORK_GIFS: Record<string, string[]> = {
	organizador: ["https://media.giphy.com/media/3w7ST7AbQ4jEtGOyV8/giphy.gif"],
	atendente: ["https://media.giphy.com/media/kzsUhK60FJ0FdjdLys/giphy.gif"],
	cozinheiro: ["https://media.giphy.com/media/fAQN9WLg46TtCQ0CFb/giphy.gif"],
	mecanico: ["https://media.giphy.com/media/Kd5uWrNKjhRGfopdHJ/giphy.gif"],
	programador: [
		"https://media.giphy.com/media/xT9IgzoKnwFNmISR8I/giphy.gif",
		"https://media.giphy.com/media/USV0ym3bVWQJJmNu3N/giphy.gif",
	],
	gerente: ["https://media.giphy.com/media/qhp1YSZRghaJhqQPoS/giphy.gif"],
	empresario: ["https://media.giphy.com/media/3TmNJPfiOsn06ftihE/giphy.gif"],
};

const lastGifByUser = new Map<string, string>();

/** The old pick: a GIF of the profession, never repeating the user's last one. */
export function pickWorkGif(professionId: string, userId?: string): string | null {
	const gifs = WORK_GIFS[professionId] ?? [];
	const last = userId === undefined ? undefined : lastGifByUser.get(userId);
	const candidates = gifs.length > 1 ? gifs.filter((gif) => gif !== last) : gifs;
	const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? null;
	if (picked !== null && userId !== undefined) lastGifByUser.set(userId, picked);
	return picked;
}

/** The old short cooldown wording: "1h 0min", "59min". */
export function tempoRestante(ms: number): string {
	const horas = Math.floor(ms / (60 * 60 * 1000));
	const minutos = Math.floor((ms % (60 * 60 * 1000)) / (60 * 1000));
	return horas > 0 ? `${horas}h ${minutos}min` : `${minutos}min`;
}

export interface WorkingPanelOptions {
	profession: Profession;
	userId: string;
	avatarUrl: string;
	gifUrl: string | null;
}

/** The old "está trabalhando..." container shown while the shift runs. */
export function workingPanel(options: WorkingPanelOptions): ContainerMessage {
	const { profession } = options;
	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${profession.icone} ${profession.nome}\n<@${options.userId}> está trabalhando...`,
			options.avatarUrl,
		),
	];
	if (options.gifUrl !== null) parts.push(divider(), gallery(options.gifUrl));
	parts.push(divider(), text(`-# O turno dura alguns segundos. Aguarde ${KV_EMOJIS.relogio}`));
	return containerMessage(container({ parts }));
}

export interface WorkResultPanelOptions {
	profession: Profession;
	userId: string;
	avatarUrl: string;
	gifUrl: string | null;
	cenario: string;
	recompensa: number;
	saldoAntes: number;
	saldoDepois: number;
	xpGanho: number;
	subiuNivel: boolean;
	nivel: number;
}

/** The old result container: what the shift paid, the wallet before and after, and when the next turn opens. */
export function workResultPanel(options: WorkResultPanelOptions): ContainerMessage {
	const { profession } = options;
	const agora = Math.floor(Date.now() / 1000);
	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${profession.icone} ${profession.nome}\n<@${options.userId}> ${options.cenario} e ganhou **${formatOldCoins(options.recompensa)} moedas**!`,
			options.avatarUrl,
		),
	];
	if (options.gifUrl !== null) parts.push(divider(), gallery(options.gifUrl));

	const linhas = [
		`**Recompensa:** ${formatOldCoins(options.recompensa)} moedas 🪙`,
		`**Saldo:** ${formatOldCoins(options.saldoAntes)} → **${formatOldCoins(options.saldoDepois)}** moedas`,
	];
	if (options.xpGanho > 0) linhas.push(`**XP:** +${options.xpGanho} ${KV_EMOJIS.estrela}`);
	linhas.push(`**Concluído às:** <t:${agora}:T>`);
	if (options.subiuNivel) linhas.push(`**Você subiu para o nível ${options.nivel}!** ${KV_EMOJIS.estrela}`);

	parts.push(
		divider(),
		text(linhas.join("\n")),
		divider(),
		text(
			`-# ${KV_EMOJIS.relogio} Próximo turno em ${tempoRestante(WORK_COOLDOWN_MS)} • Troque de profissão com /trabalhos`,
		),
		lembreteRow({
			comando: "trabalhar",
			ownerId: options.userId,
			liberaEmMs: Date.now() + WORK_COOLDOWN_MS,
		}),
	);
	return containerMessage(container({ parts }));
}

export interface JobsPanelOptions {
	level: number;
	currentId: string;
	ownerId: string;
	botAvatarUrl: string;
}

/** The old /trabalhos panel: every profession with its state, and the menu to choose one. */
export function jobsPanel(options: JobsPanelOptions): ContainerMessage {
	const linhas = WORK_PROFESSIONS.map((profession) => {
		const desbloqueada = options.level >= profession.nivelMin;
		const faltam = profession.nivelMin - options.level;
		const estado = desbloqueada
			? `${KV_EMOJIS.chave} Desbloqueada`
			: `${KV_EMOJIS.cadeado} Bloqueada — faltam ${faltam} ${faltam === 1 ? "nível" : "níveis"}`;
		const marca = profession.id === options.currentId ? ` ${KV_EMOJIS.estrela} **(sua profissão)**` : "";
		return `${profession.icone} **${profession.nome}**${marca}\n-# ${profession.descricao}\n-# Nível ${profession.nivelMin} • ${formatOldCoins(profession.recompensaMin)}–${formatOldCoins(profession.recompensaMax)} moedas • ${estado}`;
	});
	const atual = professionById(options.currentId);

	const parts: ContainerPart[] = [
		sectionWithThumbnail(
			`# ${KV_EMOJIS.trabalho} Profissões\nEscolha uma profissão para trabalhar. Profissões melhores pagam mais, mas exigem nível.`,
			options.botAvatarUrl,
		),
		divider(),
		text(linhas.join("\n\n")),
		divider(),
		text(
			`-# Seu nível: **${options.level}** • Profissão atual: **${atual.nome}** • Troque quando quiser no menu abaixo.`,
		),
		row(
			select({
				id: customId(ECONOMY_JOBS_ID, "pick", options.ownerId),
				placeholder: "Escolha sua profissão",
				options: WORK_PROFESSIONS.map((profession) => {
					const desbloqueada = options.level >= profession.nivelMin;
					const faltam = profession.nivelMin - options.level;
					return option({
						label: `${profession.nome}${profession.id === options.currentId ? " — Atual" : ""}`,
						value: profession.id,
						description: desbloqueada
							? `Nível ${profession.nivelMin} • ${formatOldCoins(profession.recompensaMin)}–${formatOldCoins(profession.recompensaMax)} moedas`
							: `Nível ${profession.nivelMin} • ${faltam === 1 ? "falta 1 nível" : `faltam ${faltam} níveis`}`,
						emoji: profession.icone,
						selected: profession.id === options.currentId,
					});
				}),
			}),
		),
	];
	return containerMessage(container({ parts }));
}
