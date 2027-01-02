import { ButtonStyle, MessageFlags } from "discord.js";
import { arrowEmoji, KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import type { EconomyAccount, EconomyTransaction } from "@database/models/economy.schema";
import { button, row } from "@lib/discord/components.util";
import { container, divider, sectionWithButton, sectionWithThumbnail, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { fmt } from "@lib/economy/economy.util";

/** One button handler (`src/buttons/economyBank.ts`) serves extrato, solicitar and investir; the authorised user is always the last custom-ID argument. */
export const ECONOMY_BANK_ID = "economy-bank";

export type ExtratoTipo = "todas" | "enviadas" | "recebidas";
export type ExtratoPeriodo = "hoje" | "7dias" | "30dias" | "tudo";

const POR_PAGINA = 5;
const DIA_MS = 24 * 60 * 60 * 1000;

const PERIODOS: Record<ExtratoPeriodo, { rotulo: string; ms: number | null }> = {
	hoje: { rotulo: "Hoje", ms: null },
	"7dias": { rotulo: "Últimos 7 dias", ms: 7 * DIA_MS },
	"30dias": { rotulo: "Últimos 30 dias", ms: 30 * DIA_MS },
	tudo: { rotulo: "Tudo", ms: null },
};
const TIPOS: Record<ExtratoTipo, string> = { todas: "Todas", enviadas: "Enviadas", recebidas: "Recebidas" };

export function parseExtratoTipo(value: string | null | undefined): ExtratoTipo {
	return value === "enviadas" || value === "recebidas" ? value : "todas";
}

export function parseExtratoPeriodo(value: string | null | undefined): ExtratoPeriodo {
	return value === "hoje" || value === "7dias" || value === "30dias" ? value : "tudo";
}

/** Start of today in Recife (UTC-3 all year): midnight there is 03:00 UTC. */
function inicioDoDiaRecife(agora: number): number {
	const partes = new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Recife",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).formatToParts(new Date(agora));
	const get = (type: string) => Number(partes.find((p) => p.type === type)?.value ?? "0");
	return Date.UTC(get("year"), get("month") - 1, get("day"), 3, 0, 0);
}

/**
 * The old extrato listed transfers only; the current account keeps one signed
 * transaction list, so enviadas/recebidas split by sign and the label says where
 * the money moved. Newest first, as the old store listed them.
 */
export function filtrarExtrato(
	account: EconomyAccount,
	tipo: ExtratoTipo,
	periodo: ExtratoPeriodo,
	agora = Date.now(),
): EconomyTransaction[] {
	const ms = PERIODOS[periodo].ms;
	const desde = periodo === "hoje" ? inicioDoDiaRecife(agora) : ms === null ? 0 : agora - ms;
	return [...account.transactions]
		.filter((t) => new Date(t.at).getTime() >= desde)
		.filter((t) => tipo === "todas" || (tipo === "enviadas" ? t.amount < 0 : t.amount > 0))
		.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

/** A stable code for one transaction, which carries no ID of its own in the account. */
export function extratoTxCode(t: EconomyTransaction): string {
	const base = `${new Date(t.at).getTime().toString(36)}-${Math.abs(t.amount).toString(36)}-${t.label}`;
	let hash = 0;
	for (const char of base) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
	return `KV-${new Date(t.at).getTime().toString(36).toUpperCase()}-${hash.toString(36).toUpperCase().padStart(4, "0")}`;
}

function cartao(icone: string, valor: string, rotulo: string): string {
	return `${icone} **${valor}** ${rotulo}`;
}

function celulaEsq(icone: string, valor: string, rotulo: string): string {
	const vis = 2 + 1 + valor.length + 1 + rotulo.length;
	return cartao(icone, valor, rotulo) + " ".repeat(Math.max(2, 24 - vis));
}

function cabecalho(avatarUrl: string | null, subtitulo: string): ContainerPart {
	const titulo = `# ${KV_EMOJIS.grafico} EXTRATO\n${subtitulo}`;
	return avatarUrl === null ? text(titulo) : sectionWithThumbnail(titulo, avatarUrl);
}

function botoesFiltroTipo(tipo: ExtratoTipo, periodo: ExtratoPeriodo, ownerId: string) {
	const botao = (valor: ExtratoTipo, rotulo: string, emoji: string) =>
		button({
			id: customId(ECONOMY_BANK_ID, "extrato-tipo", valor, periodo, ownerId),
			label: rotulo,
			emoji,
			style: valor === tipo ? ButtonStyle.Primary : ButtonStyle.Secondary,
		});
	return row(
		botao("todas", "Todas", KV_EMOJIS.log),
		botao("enviadas", "Enviadas", arrowEmoji("next")),
		botao("recebidas", "Recebidas", arrowEmoji("previous")),
	);
}

function botoesFiltroPeriodo(tipo: ExtratoTipo, periodo: ExtratoPeriodo, ownerId: string) {
	const botao = (valor: ExtratoPeriodo, rotulo: string, emoji: string) =>
		button({
			id: customId(ECONOMY_BANK_ID, "extrato-periodo", tipo, valor, ownerId),
			label: rotulo,
			emoji,
			style: valor === periodo ? ButtonStyle.Primary : ButtonStyle.Secondary,
		});
	return row(
		botao("hoje", "Hoje", KV_EMOJIS.calendario),
		botao("7dias", "7 dias", KV_EMOJIS.calendario),
		botao("30dias", "30 dias", KV_EMOJIS.calendario),
		botao("tudo", "Tudo", KV_EMOJIS.log),
	);
}

function secaoTransacao(
	t: EconomyTransaction,
	state: { tipo: ExtratoTipo; periodo: ExtratoPeriodo; pagina: number; ownerId: string },
): ContainerPart {
	const enviou = t.amount < 0;
	const icone = enviou ? KV_EMOJIS.erro : KV_EMOJIS.sucesso;
	const sinal = enviou ? "-" : "+";
	const data = `<t:${String(Math.floor(new Date(t.at).getTime() / 1000))}:f>`;
	const linha = `${icone} **${sinal}${fmt(Math.abs(t.amount))} moedas** — ${t.label}\n-# ${data} • Concluída`;
	return sectionWithButton(
		linha,
		button({
			id: customId(
				ECONOMY_BANK_ID,
				"extrato-detalhe",
				state.tipo,
				state.periodo,
				state.pagina,
				new Date(t.at).getTime(),
				t.amount,
				state.ownerId,
			),
			label: "Detalhes",
			emoji: KV_EMOJIS.info,
		}),
	);
}

/** The old two-card extrato: header + resumo + filtros, then the histórico with pagination. */
export function buildExtratoMessage(
	account: EconomyAccount,
	options: { tipo: ExtratoTipo; periodo: ExtratoPeriodo; pagina: number; ownerId: string; avatarUrl: string | null },
): ContainerMessage {
	const { tipo, periodo, ownerId } = options;
	const entradas = filtrarExtrato(account, tipo, periodo);
	const total = entradas.length;
	const totalPaginas = Math.max(1, Math.ceil(total / POR_PAGINA));
	const pagina = Math.min(Math.max(1, options.pagina), totalPaginas);
	const itens = entradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
	const enviado = entradas.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0);
	const recebido = entradas.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
	const saldoAtual = account.wallet + account.bank;

	const resumo =
		`## ${KV_EMOJIS.grafico} Resumo\n` +
		`${celulaEsq(KV_EMOJIS.erro, `${fmt(enviado)} moedas`, "Enviado")}${cartao(KV_EMOJIS.sucesso, `${fmt(recebido)} moedas`, "Recebido")}\n` +
		`${celulaEsq(KV_EMOJIS.log, String(total), "Transações")}${cartao(KV_EMOJIS.trabalho, `${fmt(saldoAtual)} moedas`, "Saldo total")}`;
	const cartao1 = container({
		parts: [
			cabecalho(options.avatarUrl, `Extrato financeiro\n-# ${TIPOS[tipo]} • ${PERIODOS[periodo].rotulo}`),
			divider(),
			text(resumo),
			divider(),
			botoesFiltroTipo(tipo, periodo, ownerId),
			botoesFiltroPeriodo(tipo, periodo, ownerId),
		],
	});

	const partesLista: ContainerPart[] =
		itens.length === 0
			? [text(`## ${KV_EMOJIS.log} Histórico\nNenhuma transação nesse período. Use o /diario para começar.`)]
			: itens.map((t) => secaoTransacao(t, { tipo, periodo, pagina, ownerId }));
	partesLista.push(
		divider(),
		text(
			`-# Página ${String(pagina)} de ${String(totalPaginas)} • ${String(total)} ${total === 1 ? "transação" : "transações"}`,
		),
	);
	if (total > 0) {
		partesLista.push(
			row(
				button({
					id: customId(ECONOMY_BANK_ID, "extrato-pag", pagina - 1, tipo, periodo, ownerId),
					label: "Anterior",
					emoji: arrowEmoji("previous"),
					disabled: pagina <= 1,
				}),
				button({
					id: customId(ECONOMY_BANK_ID, "extrato-pag", pagina, tipo, periodo, ownerId),
					label: "Atualizar",
					emoji: "🔄",
				}),
				button({
					id: customId(ECONOMY_BANK_ID, "extrato-pag", pagina + 1, tipo, periodo, ownerId),
					label: "Próximo",
					emoji: arrowEmoji("next"),
					disabled: pagina >= totalPaginas,
				}),
			),
		);
	}
	return { components: [cartao1, container({ parts: partesLista })], flags: MessageFlags.IsComponentsV2 };
}

/** The old detalhes screen: value, where it moved, date, status, the code, Copiar ID and Voltar. */
export function buildExtratoDetalhesMessage(
	t: EconomyTransaction,
	options: { tipo: ExtratoTipo; periodo: ExtratoPeriodo; pagina: number; ownerId: string; avatarUrl: string | null },
): ContainerMessage {
	const enviou = t.amount < 0;
	const icone = enviou ? KV_EMOJIS.erro : KV_EMOJIS.sucesso;
	const sinal = enviou ? "-" : "+";
	const verbo = enviou ? "Saída" : "Entrada";
	const linhas = [
		`**Data:** <t:${String(Math.floor(new Date(t.at).getTime() / 1000))}:f>`,
		"**Status:** Concluída",
		`**ID:** \`${extratoTxCode(t)}\``,
	];
	const cartaoDetalhes = container({
		parts: [
			cabecalho(options.avatarUrl, "Detalhes da transação"),
			divider(),
			text(`## ${icone} ${sinal}${fmt(Math.abs(t.amount))} moedas\n${verbo} — ${t.label}`),
			text(linhas.join("\n")),
			divider(),
			row(
				button({
					id: customId(ECONOMY_BANK_ID, "extrato-copiar", new Date(t.at).getTime(), t.amount, options.ownerId),
					label: "Copiar ID",
					emoji: KV_EMOJIS.info,
				}),
				button({
					id: customId(
						ECONOMY_BANK_ID,
						"extrato-voltar",
						options.tipo,
						options.periodo,
						options.pagina,
						options.ownerId,
					),
					label: "Voltar ao extrato",
					emoji: arrowEmoji("previous"),
				}),
			),
		],
	});
	return { components: [cartaoDetalhes], flags: MessageFlags.IsComponentsV2 };
}
