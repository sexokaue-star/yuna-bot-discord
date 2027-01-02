import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import type { EconomyAccount } from "@database/models/economy.schema";
import { button, row } from "@lib/discord/components.util";
import { container, containerMessage, divider, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { ECONOMY_BANK_ID } from "@lib/economy/extrato.util";

/**
 * The old bolsa, at the current scale: every old coin figure × 1.000 (preço base
 * 100 → 100.000, clamp 5–2.000 → 5.000–2.000.000, compra mínima 10 → 10.000).
 * The price itself is the old model unchanged: deterministic per hour, a
 * log-price random walk with the shock hashed from the hour and mean reversion
 * around the base, anchored at 2020-01-01 UTC — history comes from the same
 * function, nothing is stored.
 */
const HORA_MS = 60 * 60 * 1000;
export const INVEST_PRECO_BASE = 100_000;
const PRECO_MIN = 5_000;
const PRECO_MAX = 2_000_000;
const VOLATILIDADE = 0.05;
const REVERSAO = 0.015;
const HORA_ANCORA = Math.floor(Date.UTC(2020, 0, 1) / HORA_MS);
const LOG_BASE = Math.log(INVEST_PRECO_BASE);
export const INVEST_COMPRA_MINIMA = 10_000;
export const INVEST_COMPRAS_RAPIDAS = [100_000, 500_000, 1_000_000] as const;
export const INVEST_VENDAS_RAPIDAS = [100_000, 500_000] as const;

const cache = new Map<number, number>([[HORA_ANCORA, LOG_BASE]]);
let ultimaHoraCache = HORA_ANCORA;

function hashHora(hora: number): number {
	let h = (hora ^ 0x9e3779b9) >>> 0;
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
	h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
	h = (h ^ (h >>> 16)) >>> 0;
	return h / 4294967296;
}

function horaDe(agora: number): number {
	return Math.floor(agora / HORA_MS);
}

function logPrecoNaHora(hora: number): number {
	if (hora <= HORA_ANCORA) return LOG_BASE;
	const emCache = cache.get(hora);
	if (emCache !== undefined) return emCache;
	let x = cache.get(ultimaHoraCache) ?? LOG_BASE;
	for (let h = ultimaHoraCache; h < hora; h += 1) {
		const choque = (hashHora(h) * 2 - 1) * VOLATILIDADE;
		x += REVERSAO * (LOG_BASE - x) + choque;
		cache.set(h + 1, x);
	}
	ultimaHoraCache = hora;
	return x;
}

export function investPrecoEm(agora = Date.now()): number {
	const bruto = Math.exp(logPrecoNaHora(horaDe(agora)));
	return Math.round(Math.min(PRECO_MAX, Math.max(PRECO_MIN, bruto)) * 100) / 100;
}

function historico(agora: number, horas = 24): number[] {
	const horaAtual = horaDe(agora);
	const precos: number[] = [];
	for (let h = horaAtual - horas + 1; h <= horaAtual; h += 1) precos.push(investPrecoEm(h * HORA_MS));
	return precos;
}

function variacao24h(agora: number): number {
	const atual = investPrecoEm(agora);
	const ontem = investPrecoEm((horaDe(agora) - 24) * HORA_MS);
	return ontem === 0 ? 0 : (atual / ontem - 1) * 100;
}

const BLOCOS_SPARKLINE = "▁▂▃▄▅▆▇█";

function sparkline(agora: number): string {
	const precos = historico(agora, 24);
	const min = Math.min(...precos);
	const max = Math.max(...precos);
	if (max === min) return (BLOCOS_SPARKLINE[3] ?? "▄").repeat(precos.length);
	return precos
		.map((p) => BLOCOS_SPARKLINE[Math.round(((p - min) / (max - min)) * (BLOCOS_SPARKLINE.length - 1))] ?? "▄")
		.join("");
}

export function fmtMoedas(valor: number): string {
	return Math.round(valor).toLocaleString("pt-BR");
}

export function fmtPreco(valor: number): string {
	return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtCotas(valor: number): string {
	return valor.toLocaleString("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function fmtPct(valor: number): string {
	const sinal = valor > 0 ? "+" : valor < 0 ? "-" : "";
	return `${sinal}${Math.abs(valor).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

export interface InvestPosicao {
	cotas: number;
	precoMedio: number;
	precoAtual: number;
	valorAtual: number;
	lucro: number;
	lucroPct: number;
}

export function investPosicao(account: EconomyAccount, agora = Date.now()): InvestPosicao {
	const cotas = Math.max(0, account.investShares);
	const precoMedio = cotas > 0 ? Math.max(0, account.investAvgPrice) : 0;
	const precoAtual = investPrecoEm(agora);
	const valorAtual = cotas * precoAtual;
	const custoTotal = cotas * precoMedio;
	const lucro = valorAtual - custoTotal;
	return {
		cotas,
		precoMedio,
		precoAtual,
		valorAtual,
		lucro,
		lucroPct: custoTotal > 0 ? (lucro / custoTotal) * 100 : 0,
	};
}

/** Accepts "1000", "1.000" and "1 000"; anything else is NaN, as the old modal parsed it. */
export function parseInvestValor(texto: string): number {
	const limpo = texto.trim().replace(/\s+/g, "");
	if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) return Number(limpo.replace(/\./g, ""));
	if (/^\d+$/.test(limpo)) return Number(limpo);
	return Number.NaN;
}

function textoPainel(account: EconomyAccount, agora: number): string {
	const preco = investPrecoEm(agora);
	const variacao = variacao24h(agora);
	const seta = variacao > 0 ? "▲" : variacao < 0 ? "▼" : "•";
	const pos = investPosicao(account, agora);
	const linhas = [
		"• **Cotas da Kurova**",
		`  ◦ **Preço atual:** \`${fmtPreco(preco)} moedas\``,
		`  ◦ **Variação (24h):** \`${seta} ${fmtPct(variacao)}\``,
		`  ◦ **Últimas 24h:** \`${sparkline(agora)}\``,
		"",
		"• **Sua posição**",
	];
	if (pos.cotas > 0) {
		const sinalLucro = pos.lucro >= 0 ? "+" : "-";
		linhas.push(
			`  ◦ **Cotas:** \`${fmtCotas(pos.cotas)}\``,
			`  ◦ **Preço médio:** \`${fmtPreco(pos.precoMedio)} moedas\``,
			`  ◦ **Valor atual:** \`${fmtMoedas(pos.valorAtual)} moedas\``,
			`  ◦ **Lucro/prejuízo:** \`${sinalLucro}${fmtMoedas(Math.abs(pos.lucro))} moedas (${fmtPct(pos.lucroPct)})\``,
		);
	} else {
		linhas.push("  ◦ Você ainda não tem cotas. Compre com os botões abaixo para começar.");
	}
	linhas.push(
		`  ◦ **Carteira:** \`${fmtMoedas(account.wallet)} moedas\``,
		`-# O preço muda a cada hora. Compra mínima de ${fmtMoedas(INVEST_COMPRA_MINIMA)} moedas, sem taxa. O preço pode cair: nunca invista o que não pode perder.`,
	);
	return linhas.join("\n");
}

/** The old public bolsa panel; only who opened it buys or sells (owner last in every custom ID). */
export function buildInvestirMessage(
	account: EconomyAccount,
	options: { ownerId: string; avatarUrl: string | null; agora?: number },
): ContainerMessage {
	const { ownerId } = options;
	const agora = options.agora ?? Date.now();
	const titulo = `## ${KV_EMOJIS.grafico} Bolsa da Kurova`;
	const cabecalho: ContainerPart =
		options.avatarUrl === null ? text(titulo) : sectionWithThumbnail(titulo, options.avatarUrl);
	const comprar = (valor: number) =>
		button({
			id: customId(ECONOMY_BANK_ID, "investir-comprar", valor, ownerId),
			label: `Comprar ${fmtMoedas(valor)}`,
		});
	const vender = (valor: number) =>
		button({
			id: customId(ECONOMY_BANK_ID, "investir-vender", valor, ownerId),
			label: `Vender ${fmtMoedas(valor)}`,
		});
	return containerMessage(
		container({
			parts: [
				cabecalho,
				divider(),
				text(textoPainel(account, agora)),
				divider(),
				row(
					...INVEST_COMPRAS_RAPIDAS.map(comprar),
					button({
						id: customId(ECONOMY_BANK_ID, "investir-comprar-valor", ownerId),
						label: "Comprar valor…",
						emoji: KV_EMOJIS.estrela,
					}),
				),
				row(
					...INVEST_VENDAS_RAPIDAS.map(vender),
					button({
						id: customId(ECONOMY_BANK_ID, "investir-vender-tudo", ownerId),
						label: "Vender tudo",
					}),
					button({
						id: customId(ECONOMY_BANK_ID, "investir-vender-valor", ownerId),
						label: "Vender valor…",
						emoji: KV_EMOJIS.estrela,
					}),
				),
				row(
					button({
						id: customId(ECONOMY_BANK_ID, "investir-atualizar", ownerId),
						label: "Atualizar",
						emoji: "🔄",
					}),
				),
			],
		}),
	);
}
