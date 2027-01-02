import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import {
	applyWalletDelta,
	claimActivity,
	debitWallet,
	getAccount,
	type ActivityCooldownField,
} from "@database/repositories/economyRepository";
import { addXp, getLevelSettings, getUserLevel } from "@database/repositories/levelRepository";
import { option, row, select } from "@lib/discord/components.util";
import { container, containerMessage, divider, text } from "@lib/discord/containers.util";
import type { ContainerMessage, ContainerPart } from "@lib/discord/discord.types";
import { formatOldCoins } from "@lib/economy/oldCanvas.util";
import { lembreteRow, oldWalletLine, tempoRestanteLongo } from "@lib/economy/oldPanel.util";
import { normaliseSettings } from "@lib/levelling/levelling.util";

/**
 * The old bot's economy activities (/caçar, /pescar, /minerar, /crime, /caixa, /roleta), ported with
 * their tables, texts and panels. Money is rescaled to the current economy: every old
 * value ×1000, box tiers included; the box XP is unchanged.
 */

const MIN_MS = 60 * 1000;

export const GATHER_COOLDOWN_MS = 30 * MIN_MS;
export const CRIME_COOLDOWN_MS = 60 * MIN_MS;
export const JAIL_MS = 15 * MIN_MS;
export const BOX_COOLDOWN_MS = 6 * 60 * MIN_MS;

export const ECONOMY_ACTIVITIES_ID = "economy-activities";

/** The old activity panel: a Components V2 container with no accent colour, title emoji per activity. */
export function activityPanel(options: {
	emoji: string;
	titulo: string;
	texto: string;
	linhas?: string[];
	rodape?: string;
	extra?: ContainerPart[];
}): ContainerMessage {
	const parts: ContainerPart[] = [text(`## ${options.emoji} ${options.titulo}`), text(options.texto)];
	if (options.linhas !== undefined && options.linhas.length > 0) {
		parts.push(divider(), text(options.linhas.join("\n")));
	}
	if (options.rodape !== undefined) {
		parts.push(divider(), text(`-# ${options.rodape}`));
	}
	if (options.extra !== undefined) parts.push(...options.extra);
	return containerMessage(container({ parts }));
}

function inteiro(min: number, max: number): number {
	return Math.floor(Math.random() * (max - min + 1)) + min;
}

function escolher<T>(lista: readonly T[]): T {
	return lista[Math.floor(Math.random() * lista.length)] as T;
}

/** Exact pt-BR number for prices and ranges, where the abbreviated form would hide the real value. */
function inteiroFormatado(valor: number): string {
	return valor.toLocaleString("pt-BR");
}

// ---------- /caçar, /pescar, /minerar ----------

const RARIDADES = [
	{ chave: "comum", rotulo: "Comum", peso: 60, min: 10_000, max: 40_000 },
	{ chave: "incomum", rotulo: "Incomum", peso: 25, min: 41_000, max: 120_000 },
	{ chave: "raro", rotulo: "Raro", peso: 12, min: 121_000, max: 499_000 },
	{ chave: "lendario", rotulo: "Lendário", peso: 3, min: 500_000, max: 1_500_000 },
] as const;

type RaridadeChave = (typeof RARIDADES)[number]["chave"];

export type GatherKind = "cacar" | "pescar" | "minerar";

interface GatherConfig {
	field: ActivityCooldownField;
	emoji: string;
	titulo: string;
	verbo: string;
	cooldownTexto: string;
	rodapeCooldown: string;
	rodapeSucesso: string;
	label: string;
	itens: Record<RaridadeChave, readonly string[]>;
}

export const GATHER: Record<GatherKind, GatherConfig> = {
	cacar: {
		field: "lastHuntAt",
		emoji: "🐾",
		titulo: "Caça - Kurova",
		verbo: "caçou",
		cooldownTexto: "A mata está quieta por enquanto. Cace de novo em",
		rodapeCooldown: "Enquanto isso, /pescar e /minerar têm cooldown próprio.",
		rodapeSucesso: "Próxima caçada em 30 minutos",
		label: "Venda da caça",
		itens: {
			comum: ["Coelho", "Pato", "Codorna"],
			incomum: ["Javali", "Veado"],
			raro: ["Javali gigante", "Veado-rei"],
			lendario: ["Fera lendária da mata"],
		},
	},
	pescar: {
		field: "lastFishAt",
		emoji: "🐟",
		titulo: "Pesca - Kurova",
		verbo: "pescou",
		cooldownTexto: "Os peixes ainda estão assustados. Pesque de novo em",
		rodapeCooldown: "Enquanto isso, /caçar e /minerar têm cooldown próprio.",
		rodapeSucesso: "Próxima pescaria em 30 minutos",
		label: "Venda da pesca",
		itens: {
			comum: ["Sardinha", "Lambari", "Tilápia", "Bagre"],
			incomum: ["Tucunaré", "Dourado", "Traíra"],
			raro: ["Pirarucu", "Tambaqui gigante"],
			lendario: ["Peixe dourado lendário"],
		},
	},
	minerar: {
		field: "lastMineAt",
		emoji: "⛏️",
		titulo: "Mineração - Kurova",
		verbo: "minerou",
		cooldownTexto: "A picareta ainda está esfriando. Minere de novo em",
		rodapeCooldown: "Enquanto isso, /pescar e /caçar têm cooldown próprio.",
		rodapeSucesso: "Próxima mineração em 30 minutos",
		label: "Venda da mineração",
		itens: {
			comum: ["Pedra", "Carvão", "Cobre"],
			incomum: ["Ferro", "Prata", "Quartzo"],
			raro: ["Ouro", "Esmeralda"],
			lendario: ["Diamante", "Rubi perfeito"],
		},
	},
};

function sortearRaridade(): (typeof RARIDADES)[number] {
	let sorteio = Math.random() * 100;
	for (const raridade of RARIDADES) {
		sorteio -= raridade.peso;
		if (sorteio < 0) return raridade;
	}
	return RARIDADES[0];
}

export type GatherResult =
	| { ok: false; faltaMs: number }
	| { ok: true; item: string; raridadeRotulo: string; valor: number; antes: number; depois: number };

export async function coletar(kind: GatherKind, userId: string): Promise<GatherResult> {
	const cfg = GATHER[kind];
	const antes = (await getAccount(userId)).wallet;
	const raridade = sortearRaridade();
	const item = escolher(cfg.itens[raridade.chave]);
	const valor = inteiro(raridade.min, raridade.max);
	const account = await claimActivity(userId, {
		field: cfg.field,
		cooldownMs: GATHER_COOLDOWN_MS,
		delta: valor,
		label: `${cfg.label}: ${item}`,
	});
	if (account === null) {
		const last = (await getAccount(userId))[cfg.field];
		const faltaMs = Math.max(0, GATHER_COOLDOWN_MS - (Date.now() - (last?.getTime() ?? Date.now())));
		return { ok: false, faltaMs };
	}
	return { ok: true, item, raridadeRotulo: raridade.rotulo, valor, antes, depois: account.wallet };
}

export function gatherPanel(kind: GatherKind, userId: string, result: GatherResult): ContainerMessage {
	const cfg = GATHER[kind];
	if (!result.ok) {
		return activityPanel({
			emoji: cfg.emoji,
			titulo: cfg.titulo,
			texto: `${cfg.cooldownTexto} **${tempoRestanteLongo(result.faltaMs)}**.`,
			rodape: cfg.rodapeCooldown,
			extra: [lembreteRow({ comando: kind, ownerId: userId, liberaEmMs: Date.now() + result.faltaMs })],
		});
	}
	return activityPanel({
		emoji: cfg.emoji,
		titulo: cfg.titulo,
		texto: `<@${userId}> ${cfg.verbo} **${result.item}** e vendeu na hora!`,
		linhas: [
			`${KV_EMOJIS.estrela} **Raridade:** ${result.raridadeRotulo}`,
			`➕ **+${formatOldCoins(result.valor)}** 🪙 moedas`,
			oldWalletLine(result.antes, result.depois),
		],
		rodape: cfg.rodapeSucesso,
		extra: [lembreteRow({ comando: kind, ownerId: userId, liberaEmMs: Date.now() + GATHER_COOLDOWN_MS })],
	});
}

// ---------- /crime ----------

const CRIME = { chanceSucesso: 0.55, ganhoMin: 50_000, ganhoMax: 300_000, perdaMin: 50_000, perdaMax: 150_000 };

const TEXTOS_CRIME_SUCESSO = [
	"O cofre fictício do banco do jogo estava aberto e você saiu com o lote antes do alarme.",
	"A entrega misteriosa chegou ao destino e o pagamento caiu na sua carteira.",
	"O plano saiu como o roteiro: ninguém viu, ninguém ouviu, moedas no bolso.",
	"Você venceu a rodada do submundo do jogo e coletou a recompensa.",
] as const;

const TEXTOS_CRIME_FALHA = [
	"A patrulha do jogo estava esperando na esquina. Multa aplicada e 15 minutos de prisão.",
	"O alarme disparou na hora errada. A guarda cobrou a multa e você foi preso por 15 minutos.",
	"Um informante entregou o plano. Multa paga e 15 minutos atrás das grades do jogo.",
] as const;

export type CrimeResult =
	| { ok: false; motivo: "preso" | "cooldown"; faltaMs: number }
	| {
			ok: true;
			sucesso: boolean;
			texto: string;
			valor: number;
			clamp: boolean;
			antes: number;
			depois: number;
	  };

export async function cometerCrime(userId: string): Promise<CrimeResult> {
	const antes = (await getAccount(userId)).wallet;
	const sucesso = Math.random() < CRIME.chanceSucesso;
	const ganho = inteiro(CRIME.ganhoMin, CRIME.ganhoMax);
	const account = await claimActivity(userId, {
		field: "lastCrimeAt",
		cooldownMs: CRIME_COOLDOWN_MS,
		delta: sucesso ? ganho : 0,
		label: "Crime bem-sucedido",
		requireNotJailed: true,
		...(sucesso ? {} : { jailUntil: new Date(Date.now() + JAIL_MS) }),
	});
	if (account === null) {
		const current = await getAccount(userId);
		const jailMs = (current.jailUntil?.getTime() ?? 0) - Date.now();
		if (jailMs > 0) return { ok: false, motivo: "preso", faltaMs: jailMs };
		const last = current.lastCrimeAt?.getTime() ?? Date.now();
		return { ok: false, motivo: "cooldown", faltaMs: Math.max(0, CRIME_COOLDOWN_MS - (Date.now() - last)) };
	}
	if (sucesso) {
		return {
			ok: true,
			sucesso: true,
			texto: escolher(TEXTOS_CRIME_SUCESSO),
			valor: ganho,
			clamp: false,
			antes,
			depois: account.wallet,
		};
	}
	const sorteada = inteiro(CRIME.perdaMin, CRIME.perdaMax);
	let multa = Math.min(sorteada, account.wallet);
	let depois = account.wallet;
	if (multa > 0) {
		const debited = await debitWallet(userId, multa, "Multa por crime");
		if (debited === null) {
			const wallet = (await getAccount(userId)).wallet;
			multa = Math.min(sorteada, wallet);
			depois = multa > 0 ? ((await debitWallet(userId, multa, "Multa por crime"))?.wallet ?? wallet) : wallet;
		} else {
			depois = debited.wallet;
		}
	}
	return {
		ok: true,
		sucesso: false,
		texto: escolher(TEXTOS_CRIME_FALHA),
		valor: multa,
		clamp: multa < sorteada,
		antes,
		depois,
	};
}

export function crimePanel(userId: string, result: CrimeResult): ContainerMessage {
	if (!result.ok) {
		return activityPanel({
			emoji: KV_EMOJIS.cadeado,
			titulo: "Crime - Kurova",
			texto:
				result.motivo === "preso"
					? `Você está preso! Saia da prisão em **${tempoRestanteLongo(result.faltaMs)}** para tentar outro golpe.`
					: `A poeira ainda não baixou. Tente outro golpe em **${tempoRestanteLongo(result.faltaMs)}**.`,
			rodape: "O banco guarda suas moedas a salvo de multas e roubos: use /depositar.",
			extra: [lembreteRow({ comando: "crime", ownerId: userId, liberaEmMs: Date.now() + result.faltaMs })],
		});
	}
	if (result.sucesso) {
		return activityPanel({
			emoji: KV_EMOJIS.chave,
			titulo: "Crime - Kurova",
			texto: `<@${userId}> ${result.texto}`,
			linhas: [`➕ **+${formatOldCoins(result.valor)}** 🪙 moedas`, oldWalletLine(result.antes, result.depois)],
			rodape: "Próximo golpe em 1h • Guarde no banco para proteger do /roubar: use /depositar",
			extra: [lembreteRow({ comando: "crime", ownerId: userId, liberaEmMs: Date.now() + CRIME_COOLDOWN_MS })],
		});
	}
	return activityPanel({
		emoji: KV_EMOJIS.cadeado,
		titulo: "Crime - Kurova",
		texto: `<@${userId}> ${result.texto}`,
		linhas: [
			`💸 **Multa:** -${formatOldCoins(result.valor)} moedas${result.clamp ? " (tudo que havia na carteira)" : ""}`,
			oldWalletLine(result.antes, result.depois),
		],
		rodape: "Preso por 15 minutos: sem /crime e sem /roubar até sair.",
		extra: [lembreteRow({ comando: "crime", ownerId: userId, liberaEmMs: Date.now() + CRIME_COOLDOWN_MS })],
	});
}

// ---------- /roleta ----------

export const ROLETA = {
	apostaMin: 10_000,
	apostaMax: 10_000_000,
	multiplicadores: { vermelho: 2, preto: 2, verde: 14 },
} as const;

export type RoletaCor = keyof typeof ROLETA.multiplicadores;

const NUMEROS_VERMELHOS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

function corDoNumero(numero: number): RoletaCor {
	if (numero === 0) return "verde";
	return NUMEROS_VERMELHOS.has(numero) ? "vermelho" : "preto";
}

export type RoletaResult =
	| { ok: false; motivo: "valor-invalido" | "saldo-insuficiente"; antes: number }
	| {
			ok: true;
			numero: number;
			corSorteada: RoletaCor;
			corApostada: RoletaCor;
			ganhou: boolean;
			aposta: number;
			pagamento: number;
			delta: number;
			antes: number;
			depois: number;
	  };

export async function girarRoleta(userId: string, valor: number, cor: RoletaCor): Promise<RoletaResult> {
	const antes = (await getAccount(userId)).wallet;
	if (!Number.isInteger(valor) || valor < ROLETA.apostaMin || valor > ROLETA.apostaMax) {
		return { ok: false, motivo: "valor-invalido", antes };
	}
	const numero = Math.floor(Math.random() * 37);
	const corSorteada = corDoNumero(numero);
	const ganhou = corSorteada === cor;
	const pagamento = ganhou ? valor * ROLETA.multiplicadores[cor] : 0;
	const delta = pagamento - valor;
	const account = await applyWalletDelta(userId, valor, delta, `Roleta: aposta no ${cor}`);
	if (account === null) return { ok: false, motivo: "saldo-insuficiente", antes };
	return {
		ok: true,
		numero,
		corSorteada,
		corApostada: cor,
		ganhou,
		aposta: valor,
		pagamento,
		delta,
		antes: account.wallet - delta,
		depois: account.wallet,
	};
}

export function roletaPanel(userId: string, valor: number, result: RoletaResult): ContainerMessage {
	if (!result.ok) {
		return activityPanel({
			emoji: KV_EMOJIS.missao,
			titulo: "Roleta - Kurova",
			texto:
				result.motivo === "saldo-insuficiente"
					? `Saldo insuficiente: você tem **${formatOldCoins(result.antes)}** moedas na carteira e tentou apostar **${formatOldCoins(valor)}**.`
					: `A aposta precisa ser de **${formatOldCoins(ROLETA.apostaMin)}** a **${formatOldCoins(ROLETA.apostaMax)}** moedas.`,
			rodape: "A aposta sai da carteira. Saque do banco com /sacar se precisar.",
		});
	}
	const ponto = { vermelho: "🔴", preto: KV_EMOJIS.missao, verde: "🟢" }[result.corSorteada];
	return activityPanel({
		emoji: KV_EMOJIS.missao,
		titulo: "Roleta - Kurova",
		texto: result.ganhou
			? `<@${userId}> apostou **${formatOldCoins(result.aposta)}** moedas no **${result.corApostada}** e ganhou!`
			: `<@${userId}> apostou **${formatOldCoins(result.aposta)}** moedas no **${result.corApostada}** e perdeu.`,
		linhas: [
			`${ponto} **Saiu:** ${result.numero} (${result.corSorteada})`,
			result.ganhou
				? `➕ **Pagamento:** +${formatOldCoins(result.pagamento)} moedas (lucro de ${formatOldCoins(result.delta)})`
				: `💸 **Perda:** -${formatOldCoins(result.aposta)} moedas`,
			oldWalletLine(result.antes, result.depois),
		],
		rodape: "Vermelho e preto pagam 2× • Verde (o zero) paga 14×",
	});
}

// ---------- /caixa ----------

interface CaixaConfig {
	chave: string;
	rotulo: string;
	emoji: string;
	emojiOpcao: string;
	preco: number;
	xpMin: number;
	xpMax: number;
	premios: readonly { peso: number; min: number; max: number }[];
}

export const CAIXAS: Record<string, CaixaConfig> = {
	comum: {
		chave: "comum",
		rotulo: "Caixa Comum",
		emoji: "📦",
		emojiOpcao: "📦",
		preco: 250_000,
		xpMin: 5,
		xpMax: 15,
		premios: [
			{ peso: 55, min: 50_000, max: 150_000 },
			{ peso: 28, min: 151_000, max: 300_000 },
			{ peso: 10, min: 301_000, max: 600_000 },
			{ peso: 5, min: 601_000, max: 1_200_000 },
			{ peso: 2, min: 1_201_000, max: 2_000_000 },
		],
	},
	rara: {
		chave: "rara",
		rotulo: "Caixa Rara",
		emoji: KV_EMOJIS.presente,
		emojiOpcao: "🎁",
		preco: 1_000_000,
		xpMin: 15,
		xpMax: 40,
		premios: [
			{ peso: 55, min: 300_000, max: 600_000 },
			{ peso: 27, min: 601_000, max: 1_100_000 },
			{ peso: 11, min: 1_101_000, max: 2_000_000 },
			{ peso: 5, min: 2_001_000, max: 4_000_000 },
			{ peso: 2, min: 4_001_000, max: 8_000_000 },
		],
	},
	lendaria: {
		chave: "lendaria",
		rotulo: "Caixa Lendária",
		emoji: KV_EMOJIS.coroa,
		emojiOpcao: "👑",
		preco: 5_000_000,
		xpMin: 40,
		xpMax: 100,
		premios: [
			{ peso: 55, min: 1_500_000, max: 3_000_000 },
			{ peso: 27, min: 3_001_000, max: 5_500_000 },
			{ peso: 11, min: 5_501_000, max: 10_000_000 },
			{ peso: 5, min: 10_001_000, max: 18_000_000 },
			{ peso: 2, min: 18_001_000, max: 30_000_000 },
		],
	},
};

function faixaPremioCaixa(cfg: CaixaConfig): [number, number] {
	const primeira = cfg.premios[0] as { min: number };
	const ultima = cfg.premios[cfg.premios.length - 1] as { max: number };
	return [primeira.min, ultima.max];
}

function sortearPremioCaixa(cfg: CaixaConfig): number {
	let sorteio = Math.random() * 100;
	for (const faixa of cfg.premios) {
		sorteio -= faixa.peso;
		if (sorteio < 0) return inteiro(faixa.min, faixa.max);
	}
	const ultima = cfg.premios[cfg.premios.length - 1] as { min: number; max: number };
	return inteiro(ultima.min, ultima.max);
}

/** Remaining shared box cooldown in ms, or 0 when a box can be bought. */
export async function faltaCaixa(userId: string): Promise<number> {
	const last = (await getAccount(userId)).lastBoxAt?.getTime();
	if (last === undefined) return 0;
	return Math.max(0, BOX_COOLDOWN_MS - (Date.now() - last));
}

export type CaixaResult =
	| {
			ok: false;
			motivo: "nivel-invalido" | "cooldown" | "saldo-insuficiente";
			faltaMs: number;
			antes: number;
			cfg: CaixaConfig | null;
	  }
	| {
			ok: true;
			cfg: CaixaConfig;
			premio: number;
			antes: number;
			depois: number;
			xpGanho: number;
			subiu: boolean;
			nivelPerfil: number;
	  };

export async function abrirCaixa(userId: string, nivel: string, guildId: string | null): Promise<CaixaResult> {
	const cfg = CAIXAS[nivel] ?? null;
	const antes = (await getAccount(userId)).wallet;
	if (cfg === null) return { ok: false, motivo: "nivel-invalido", faltaMs: 0, antes, cfg };
	const faltaMs = await faltaCaixa(userId);
	if (faltaMs > 0) return { ok: false, motivo: "cooldown", faltaMs, antes, cfg };
	if (antes < cfg.preco) return { ok: false, motivo: "saldo-insuficiente", faltaMs: 0, antes, cfg };
	const premio = sortearPremioCaixa(cfg);
	const account = await claimActivity(userId, {
		field: "lastBoxAt",
		cooldownMs: BOX_COOLDOWN_MS,
		delta: premio - cfg.preco,
		label: `Caixa (${cfg.rotulo.toLowerCase()}): prêmio ${formatOldCoins(premio)}`,
		minWallet: cfg.preco,
	});
	if (account === null) {
		const falta = await faltaCaixa(userId);
		const wallet = (await getAccount(userId)).wallet;
		return falta > 0
			? { ok: false, motivo: "cooldown", faltaMs: falta, antes: wallet, cfg }
			: { ok: false, motivo: "saldo-insuficiente", faltaMs: 0, antes: wallet, cfg };
	}
	let xpGanho = 0;
	let subiu = false;
	let nivelPerfil = 0;
	if (guildId !== null && normaliseSettings(await getLevelSettings(guildId)).enabled) {
		xpGanho = inteiro(cfg.xpMin, cfg.xpMax);
		const before = await getUserLevel(guildId, userId);
		const updated = await addXp(guildId, userId, xpGanho);
		nivelPerfil = updated.level;
		subiu = updated.level > (before?.level ?? 0);
	}
	return { ok: true, cfg, premio, antes, depois: account.wallet, xpGanho, subiu, nivelPerfil };
}

export async function caixaEscolhaPanel(userId: string): Promise<ContainerMessage> {
	const saldo = (await getAccount(userId)).wallet;
	const linhas = Object.values(CAIXAS).map((cfg) => {
		const [min, max] = faixaPremioCaixa(cfg);
		return (
			`${cfg.emoji} **${cfg.rotulo}:** ${inteiroFormatado(cfg.preco)} moedas ` +
			`-# prêmio de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} moedas + ${cfg.xpMin}–${cfg.xpMax} XP`
		);
	});
	linhas.push(`🪙 **Carteira:** **${formatOldCoins(saldo)}** moedas`);
	const menu = row(
		select({
			id: customId(ECONOMY_ACTIVITIES_ID, "caixa", userId),
			placeholder: "Escolha uma caixa para comprar e abrir",
			options: Object.values(CAIXAS).map((cfg) => {
				const [min, max] = faixaPremioCaixa(cfg);
				return option({
					label: `${cfg.rotulo} — ${inteiroFormatado(cfg.preco)} moedas`,
					value: cfg.chave,
					description: `Prêmio de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} moedas + ${cfg.xpMin}–${cfg.xpMax} XP`,
					emoji: cfg.emojiOpcao,
				});
			}),
		}),
	);
	return activityPanel({
		emoji: KV_EMOJIS.presente,
		titulo: "Caixa - Kurova",
		texto: "Escolha uma caixa para comprar e abrir na hora. O prêmio é sorteado e pode vir abaixo do preço.",
		linhas,
		rodape: `Uma caixa a cada ${tempoRestanteLongo(BOX_COOLDOWN_MS)}, qualquer nível • O prêmio cai na carteira`,
		extra: [menu],
	});
}

export function caixaCooldownPanel(faltaMs: number, ownerId?: string): ContainerMessage {
	return activityPanel({
		emoji: KV_EMOJIS.presente,
		titulo: "Caixa - Kurova",
		texto: `Você já comprou uma caixa! A próxima libera em **${tempoRestanteLongo(faltaMs)}**.`,
		rodape: "O limite vale para qualquer nível de caixa.",
		...(ownerId === undefined
			? {}
			: {
					extra: [lembreteRow({ comando: "caixa", ownerId, liberaEmMs: Date.now() + faltaMs })],
				}),
	});
}

export function caixaResultPanel(userId: string, result: CaixaResult): ContainerMessage {
	if (!result.ok) {
		if (result.motivo === "cooldown") return caixaCooldownPanel(result.faltaMs, userId);
		const cfg = result.cfg;
		return activityPanel({
			emoji: KV_EMOJIS.presente,
			titulo: "Caixa - Kurova",
			texto:
				cfg === null
					? "Essa caixa não existe. Use /caixa de novo para escolher."
					: `Saldo insuficiente: a ${cfg.rotulo.toLowerCase()} custa **${formatOldCoins(cfg.preco)}** moedas e você tem **${formatOldCoins(result.antes)}** na carteira.`,
			rodape:
				"Junte moedas com /daily, /trabalhar, /pescar, /caçar e /minerar — ou saque do banco com /sacar. O limite de 6h não foi consumido.",
		});
	}
	const { cfg } = result;
	const [min, max] = faixaPremioCaixa(cfg);
	const linhas = [
		`💸 **Custo:** -${formatOldCoins(cfg.preco)} moedas`,
		`➕ **Prêmio:** +${formatOldCoins(result.premio)} 🪙 moedas`,
	];
	if (result.xpGanho > 0) {
		linhas.push(
			`${KV_EMOJIS.estrela} **XP:** +${result.xpGanho}${result.subiu ? ` — você subiu para o **nível ${result.nivelPerfil}**!` : ""}`,
		);
	}
	linhas.push(oldWalletLine(result.antes, result.depois));
	return activityPanel({
		emoji: cfg.emoji,
		titulo: "Caixa - Kurova",
		texto: `<@${userId}> abriu uma **${cfg.rotulo.toLowerCase()}** e ganhou **${formatOldCoins(result.premio)}** moedas!`,
		linhas,
		rodape: `A ${cfg.rotulo.toLowerCase()} custa ${inteiroFormatado(cfg.preco)} moedas e o prêmio vai de ${inteiroFormatado(min)} a ${inteiroFormatado(max)} • Próxima caixa em ${tempoRestanteLongo(BOX_COOLDOWN_MS)}`,
		extra: [lembreteRow({ comando: "caixa", ownerId: userId, liberaEmMs: Date.now() + BOX_COOLDOWN_MS })],
	});
}
