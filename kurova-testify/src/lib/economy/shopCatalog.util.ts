import type { EconomyAccount, EconomyPreset, EconomyPresetVisual } from "@database/models/economy.schema";

/** The old /loja catalogue, prices scaled ×1000 to the current economy. */
export interface ShopItem {
	id: string;
	nome: string;
	descricao: string;
	preco: number;
	emoji: string;
}

export interface ShopTheme extends ShopItem {
	fundo: string;
	brilho1: string;
	brilho2: string;
	borda: string;
	acento: string;
	acento2: string;
	banner: string[];
	nuvens: boolean;
	nuvemCor: string;
	veios?: boolean;
	mono?: boolean;
}

export type ShopCategory = "temas" | "banners" | "decoracoes";
export type ShopFilter = "todos" | "possuidos" | "disponiveis";

export const BIO_MAX = 100;
export const BIO_PADRAO = "Use /bio definir para alterar esta frase.";
export const PRECO_BANNER_PROPRIO = 150_000;
export const COOLDOWN_BANNER_MS = 60 * 60 * 1000;
export const COOLDOWN_COR_MS = 5 * 60 * 1000;
export const CONFIRMAR_TTL_MS = 5 * 60 * 1000;
export const PRESETS_GRATIS = 2;
export const PRECO_SLOT_PRESET = 1_000_000;
export const MAX_PRESETS = 8;
export const FRAMES_FUNDO_ANIMADO = 14;
export const DELAY_FUNDO_ANIMADO_MS = 90;

export const TEMAS: ShopTheme[] = [
	{
		id: "padrao",
		nome: "Padrão",
		descricao: "Preto total, visual limpo e premium.",
		preco: 0,
		emoji: "config",
		fundo: "#000000",
		brilho1: "rgba(255, 255, 255, 0)",
		brilho2: "rgba(255, 255, 255, 0)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#d4d4d4",
		acento2: "#a3a3a3",
		banner: ["#0d0d0d", "#1c1c1c"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
		mono: true,
	},
	{
		id: "ceu-roxo",
		nome: "Céu Roxo",
		descricao: "Céu roxo e rosa com nuvens, igual ao perfil do Zany.",
		preco: 800000,
		emoji: "config",
		fundo: "#221040",
		brilho1: "rgba(240, 171, 252, 0.28)",
		brilho2: "rgba(167, 139, 250, 0.25)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#c084fc",
		acento2: "#f472b6",
		banner: ["#8b5cf6", "#e879f9", "#f9a8d4"],
		nuvens: true,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "noturno",
		nome: "Noturno",
		descricao: "Noite azul escura com brilho frio.",
		preco: 500000,
		emoji: "config",
		fundo: "#050510",
		brilho1: "rgba(59, 130, 246, 0.28)",
		brilho2: "rgba(30, 64, 175, 0.25)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#3b82f6",
		acento2: "#1d4ed8",
		banner: ["#1e3a8a", "#3b82f6"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "dourado",
		nome: "Dourado",
		descricao: "Ouro e âmbar, brilho de riqueza.",
		preco: 1200000,
		emoji: "config",
		fundo: "#141005",
		brilho1: "rgba(251, 191, 36, 0.30)",
		brilho2: "rgba(180, 83, 9, 0.25)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#f59e0b",
		acento2: "#b45309",
		banner: ["#92400e", "#fbbf24"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "oceano",
		nome: "Oceano",
		descricao: "Azul profundo do mar.",
		preco: 1500000,
		emoji: "config",
		fundo: "#04141f",
		brilho1: "rgba(34, 211, 238, 0.26)",
		brilho2: "rgba(14, 116, 144, 0.25)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#06b6d4",
		acento2: "#0e7490",
		banner: ["#155e75", "#22d3ee"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "obsidiana",
		nome: "Obsidiana",
		descricao: "Preto com veios e brilho discreto, moldura cinza.",
		preco: 2000000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(255, 255, 255, 0.10)",
		brilho2: "rgba(255, 255, 255, 0.06)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#e5e5e5",
		acento2: "#737373",
		banner: ["#171717", "#050505"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
		veios: true,
		mono: true,
	},
	{
		id: "vermelho",
		nome: "Vermelho",
		descricao: "Vermelho escuro em todo o cartão.",
		preco: 600000,
		emoji: "config",
		fundo: "#1c0505",
		brilho1: "rgba(239, 68, 68, 0.28)",
		brilho2: "rgba(239, 68, 68, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#ef4444",
		acento2: "#b91c1c",
		banner: ["#450a0a", "#991b1b"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "azul",
		nome: "Azul",
		descricao: "Azul escuro em todo o cartão.",
		preco: 600000,
		emoji: "config",
		fundo: "#050d1f",
		brilho1: "rgba(59, 130, 246, 0.28)",
		brilho2: "rgba(59, 130, 246, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#3b82f6",
		acento2: "#1d4ed8",
		banner: ["#172554", "#1e40af"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "ciano",
		nome: "Ciano",
		descricao: "Ciano escuro em todo o cartão.",
		preco: 650000,
		emoji: "config",
		fundo: "#04161c",
		brilho1: "rgba(34, 211, 238, 0.28)",
		brilho2: "rgba(34, 211, 238, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#22d3ee",
		acento2: "#0e7490",
		banner: ["#083344", "#155e75"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "rosa",
		nome: "Rosa",
		descricao: "Rosa escuro em todo o cartão.",
		preco: 700000,
		emoji: "config",
		fundo: "#1f0514",
		brilho1: "rgba(236, 72, 153, 0.28)",
		brilho2: "rgba(236, 72, 153, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#ec4899",
		acento2: "#be185d",
		banner: ["#500724", "#9d174d"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "verde",
		nome: "Verde",
		descricao: "Verde escuro em todo o cartão.",
		preco: 700000,
		emoji: "config",
		fundo: "#04170b",
		brilho1: "rgba(34, 197, 94, 0.28)",
		brilho2: "rgba(34, 197, 94, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#22c55e",
		acento2: "#15803d",
		banner: ["#052e16", "#166534"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "roxo",
		nome: "Roxo",
		descricao: "Roxo escuro em todo o cartão.",
		preco: 800000,
		emoji: "config",
		fundo: "#150826",
		brilho1: "rgba(168, 85, 247, 0.28)",
		brilho2: "rgba(168, 85, 247, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#a855f7",
		acento2: "#7e22ce",
		banner: ["#2e1065", "#6d28d9"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "amarelo",
		nome: "Amarelo",
		descricao: "Amarelo escuro em todo o cartão.",
		preco: 900000,
		emoji: "config",
		fundo: "#1a1202",
		brilho1: "rgba(234, 179, 8, 0.28)",
		brilho2: "rgba(234, 179, 8, 0.20)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#eab308",
		acento2: "#a16207",
		banner: ["#422006", "#854d0e"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "vermelho-e-preto",
		nome: "Vermelho e Preto",
		descricao: "Vermelho sobre o preto absoluto.",
		preco: 1000000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(239, 68, 68, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#ef4444",
		acento2: "#991b1b",
		banner: ["#991b1b", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "azul-e-preto",
		nome: "Azul e Preto",
		descricao: "Azul sobre o preto absoluto.",
		preco: 1000000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(59, 130, 246, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#3b82f6",
		acento2: "#1e40af",
		banner: ["#1e40af", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "ciano-e-preto",
		nome: "Ciano e Preto",
		descricao: "Ciano sobre o preto absoluto.",
		preco: 1100000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(34, 211, 238, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#22d3ee",
		acento2: "#155e75",
		banner: ["#155e75", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "rosa-e-preto",
		nome: "Rosa e Preto",
		descricao: "Rosa sobre o preto absoluto.",
		preco: 1200000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(236, 72, 153, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#ec4899",
		acento2: "#9d174d",
		banner: ["#9d174d", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "roxo-e-preto",
		nome: "Roxo e Preto",
		descricao: "Roxo sobre o preto absoluto.",
		preco: 1300000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(168, 85, 247, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#a855f7",
		acento2: "#6d28d9",
		banner: ["#6d28d9", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "verde-e-preto",
		nome: "Verde e Preto",
		descricao: "Verde sobre o preto absoluto.",
		preco: 1400000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(34, 197, 94, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#22c55e",
		acento2: "#166534",
		banner: ["#166534", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
	{
		id: "dourado-e-preto",
		nome: "Dourado e Preto",
		descricao: "Dourado sobre o preto absoluto.",
		preco: 1600000,
		emoji: "config",
		fundo: "#050505",
		brilho1: "rgba(245, 158, 11, 0.26)",
		brilho2: "rgba(255, 255, 255, 0.05)",
		borda: "rgba(255, 255, 255, 0.10)",
		acento: "#f59e0b",
		acento2: "#92400e",
		banner: ["#92400e", "#000000"],
		nuvens: false,
		nuvemCor: "rgba(255, 255, 255, 0.16)",
	},
];

export const BANNERS_PRONTOS: ShopItem[] = [
	{
		id: "tema",
		nome: "Banner do tema",
		descricao: "Usa o banner do tema equipado.",
		preco: 0,
		emoji: "camera",
	},
	{
		id: "ondas-neon",
		nome: "Ondas Neon",
		descricao: "Ondas roxas e ciano sobre o preto.",
		preco: 400000,
		emoji: "diamante",
	},
	{
		id: "grade-noturna",
		nome: "Grade Noturna",
		descricao: "Grade azul com horizonte brilhante.",
		preco: 450000,
		emoji: "config",
	},
	{
		id: "eclipse",
		nome: "Eclipse",
		descricao: "Anel de luz ao redor de um disco escuro.",
		preco: 500000,
		emoji: "estrela",
	},
	{
		id: "lua-carmesim",
		nome: "Lua Carmesim",
		descricao: "Lua vermelha e nuvens escuras.",
		preco: 550000,
		emoji: "coracao",
	},
	{
		id: "aurora-verde",
		nome: "Aurora Verde",
		descricao: "Faixas verdes de aurora no céu preto.",
		preco: 600000,
		emoji: "diamante",
	},
	{
		id: "oceano-profundo",
		nome: "Oceano Profundo",
		descricao: "Bolhas e luz descendo na água escura.",
		preco: 650000,
		emoji: "camera",
	},
	{
		id: "brasas",
		nome: "Brasas",
		descricao: "Brasas laranjas subindo do escuro.",
		preco: 700000,
		emoji: "fogo",
	},
	{
		id: "cristais",
		nome: "Cristais",
		descricao: "Cristais ciano e roxos facetados.",
		preco: 800000,
		emoji: "diamante",
	},
	{
		id: "nebulosa",
		nome: "Nebulosa",
		descricao: "Nuvens de gás roxas e rosas com estrelas.",
		preco: 900000,
		emoji: "estrela",
	},
	{
		id: "ouro-rachado",
		nome: "Ouro Rachado",
		descricao: "Veios dourados rachando o preto.",
		preco: 1000000,
		emoji: "coroa",
	},
	{
		id: "tempestade",
		nome: "Tempestade",
		descricao: "Raios cortando nuvens de chuva.",
		preco: 1100000,
		emoji: "escudo",
	},
	{
		id: "coroa-negra",
		nome: "Coroa Negra",
		descricao: "Coroa dourada sobre o preto absoluto.",
		preco: 1200000,
		emoji: "coroa",
	},
];

export const DECORACOES: ShopItem[] = [
	{
		id: "nenhuma",
		nome: "Sem decoração",
		descricao: "Avatar só com o anel do cartão.",
		preco: 0,
		emoji: "config",
	},
	{
		id: "anel-duplo",
		nome: "Anel Duplo",
		descricao: "Dois anéis na cor do tema ao redor do avatar.",
		preco: 500000,
		emoji: "config",
	},
	{
		id: "estrelas",
		nome: "Estrelas",
		descricao: "Estrelinhas douradas orbitando o avatar.",
		preco: 600000,
		emoji: "estrela",
	},
	{
		id: "coracoes",
		nome: "Corações",
		descricao: "Corações rosas ao redor do avatar.",
		preco: 700000,
		emoji: "coracao",
	},
	{
		id: "raios",
		nome: "Raios",
		descricao: "Raios amarelos dos dois lados do avatar.",
		preco: 800000,
		emoji: "diamante",
	},
	{
		id: "chamas",
		nome: "Chamas",
		descricao: "Chamas subindo pela base do avatar.",
		preco: 900000,
		emoji: "fogo",
	},
	{
		id: "asas",
		nome: "Asas",
		descricao: "Asas abertas dos dois lados do avatar.",
		preco: 1100000,
		emoji: "escudo",
	},
	{
		id: "diamantes",
		nome: "Diamantes",
		descricao: "Diamantes ciano nos cantos do avatar.",
		preco: 1300000,
		emoji: "presente",
	},
	{
		id: "coroa",
		nome: "Coroa",
		descricao: "Coroa dourada sobre o avatar.",
		preco: 1500000,
		emoji: "coroa",
	},
];

export const FUNDOS_ANIMADOS: ShopItem[] = [
	{
		id: "estrelas",
		nome: "Estrelas",
		descricao: "Estrelas piscando e descendo devagar atrás do cartão.",
		preco: 1500000,
		emoji: "estrela",
	},
	{
		id: "chuva-pontos",
		nome: "Chuva de pontos",
		descricao: "Pontos caindo com rastro suave atrás do cartão.",
		preco: 1500000,
		emoji: "diamante",
	},
	{
		id: "veios-pulsando",
		nome: "Veios pulsando",
		descricao: "Veios finos pulsando sobre o preto, no estilo Obsidiana.",
		preco: 1500000,
		emoji: "camera",
	},
	{
		id: "neve",
		nome: "Neve caindo",
		descricao: "Flocos de neve descendo devagar atrás do cartão.",
		preco: 1200000,
		emoji: "config",
	},
	{
		id: "bolhas",
		nome: "Bolhas subindo",
		descricao: "Bolhas subindo e balançando atrás do cartão.",
		preco: 1300000,
		emoji: "servidor",
	},
	{
		id: "ondas",
		nome: "Ondas",
		descricao: "Linhas ondulando em camadas atrás do cartão.",
		preco: 1400000,
		emoji: "grafico",
	},
	{
		id: "brasas",
		nome: "Brasas subindo",
		descricao: "Brasas laranja subindo e apagando atrás do cartão.",
		preco: 1600000,
		emoji: "fogo",
	},
	{
		id: "grade-neon",
		nome: "Grade neon",
		descricao: "Grade neon pulsando em onda atrás do cartão.",
		preco: 1700000,
		emoji: "camera",
	},
	{
		id: "chuva-codigo",
		nome: "Chuva de código",
		descricao: "Colunas de código caindo atrás do cartão.",
		preco: 1800000,
		emoji: "servidor",
	},
	{
		id: "aurora",
		nome: "Aurora",
		descricao: "Faixas de aurora ondulando atrás do cartão.",
		preco: 2000000,
		emoji: "diamante",
	},
	{
		id: "tempestade",
		nome: "Tempestade",
		descricao: "Chuva forte com relâmpagos atrás do cartão.",
		preco: 2500000,
		emoji: "aviso",
	},
];

export const CORES_FUNDO = [
	{
		id: "preto",
		nome: "Preto",
		hex: "#0a0a0f",
		descricao: "Preto quase absoluto",
	},
	{
		id: "roxo-escuro",
		nome: "Roxo escuro",
		hex: "#1a0b2e",
		descricao: "Roxo profundo",
	},
	{
		id: "azul-escuro",
		nome: "Azul escuro",
		hex: "#0a1a33",
		descricao: "Azul marinho escuro",
	},
	{
		id: "verde-escuro",
		nome: "Verde escuro",
		hex: "#0a2418",
		descricao: "Verde floresta escuro",
	},
	{
		id: "vermelho-escuro",
		nome: "Vermelho escuro",
		hex: "#2b0a0f",
		descricao: "Vinho escuro",
	},
	{
		id: "rosa-escuro",
		nome: "Rosa escuro",
		hex: "#2b0a24",
		descricao: "Magenta escuro",
	},
	{
		id: "dourado-escuro",
		nome: "Dourado escuro",
		hex: "#241a05",
		descricao: "Âmbar escuro",
	},
	{
		id: "cinza-escuro",
		nome: "Cinza escuro",
		hex: "#1c1c22",
		descricao: "Cinza chumbo",
	},
] as const;

export const CORES_PERFIL = [
	{
		id: "roxo",
		nome: "Roxo",
		hex: "#a855f7",
		descricao: "Roxo vivo",
	},
	{
		id: "rosa",
		nome: "Rosa",
		hex: "#ec4899",
		descricao: "Rosa vivo",
	},
	{
		id: "azul",
		nome: "Azul",
		hex: "#3b82f6",
		descricao: "Azul vivo",
	},
	{
		id: "ciano",
		nome: "Ciano",
		hex: "#22d3ee",
		descricao: "Ciano claro",
	},
	{
		id: "verde",
		nome: "Verde",
		hex: "#22c55e",
		descricao: "Verde vivo",
	},
	{
		id: "amarelo",
		nome: "Amarelo",
		hex: "#eab308",
		descricao: "Amarelo vivo",
	},
	{
		id: "laranja",
		nome: "Laranja",
		hex: "#f97316",
		descricao: "Laranja vivo",
	},
	{
		id: "vermelho",
		nome: "Vermelho",
		hex: "#ef4444",
		descricao: "Vermelho vivo",
	},
] as const;

export const PACOTES_RACAO = [
	{
		id: "racao-1",
		quantidade: 1,
		preco: 30000,
	},
	{
		id: "racao-5",
		quantidade: 5,
		preco: 120000,
	},
	{
		id: "racao-10",
		quantidade: 10,
		preco: 200000,
	},
] as const;

export function getTema(id: string | null | undefined): ShopTheme {
	return TEMAS.find((tema) => tema.id === id) ?? (TEMAS[0]!);
}

export function temaExiste(id: string): boolean {
	return TEMAS.some((tema) => tema.id === id);
}

export function getBannerPronto(id: string | null | undefined): ShopItem | null {
	return BANNERS_PRONTOS.find((item) => item.id === id) ?? null;
}

export function getDecoracao(id: string | null | undefined): ShopItem | null {
	return DECORACOES.find((item) => item.id === id) ?? null;
}

export function getFundoAnimado(id: string | null | undefined): ShopItem | null {
	return FUNDOS_ANIMADOS.find((item) => item.id === id) ?? null;
}

export function itensDaCategoria(categoria: ShopCategory): ShopItem[] {
	if (categoria === "banners") return BANNERS_PRONTOS;
	if (categoria === "decoracoes") return DECORACOES;
	return TEMAS;
}

export function itemDaCategoria(categoria: ShopCategory, id: string): ShopItem | null {
	return itensDaCategoria(categoria).find((item) => item.id === id) ?? null;
}

export function getCorFundo(id: string): (typeof CORES_FUNDO)[number] | null {
	return CORES_FUNDO.find((cor) => cor.id === id) ?? null;
}

export function getCorPerfil(id: string): (typeof CORES_PERFIL)[number] | null {
	return CORES_PERFIL.find((cor) => cor.id === id) ?? null;
}

export function corFundoValida(hex: unknown): hex is string {
	return typeof hex === "string" && CORES_FUNDO.some((cor) => cor.hex.toLowerCase() === hex.toLowerCase());
}

export function corPerfilValida(hex: unknown): hex is string {
	return typeof hex === "string" && CORES_PERFIL.some((cor) => cor.hex.toLowerCase() === hex.toLowerCase());
}

export function nomeCorFundo(hex: string | null | undefined): string {
	if (!hex) return "Padrão do tema";
	const cor = CORES_FUNDO.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
	return cor ? `${cor.nome} (${cor.hex})` : "Padrão do tema";
}

export function nomeCorPerfil(hex: string | null | undefined): string {
	if (!hex) return "Padrão do tema";
	const cor = CORES_PERFIL.find((c) => c.hex.toLowerCase() === hex.toLowerCase());
	return cor ? `${cor.nome} (${cor.hex})` : "Padrão do tema";
}

const BIO_PROIBIDO = ["@everyone", "@here", "http://", "https://", "discord.gg", "www."];

export type BioResult = { ok: true; bio: string } | { ok: false; motivo: "bio_vazia" | "bio_longa" | "bio_proibida" };

export function validarBio(texto: unknown): BioResult {
	if (typeof texto !== "string") return { ok: false, motivo: "bio_vazia" };
	const bio = texto.replace(/\s+/g, " ").trim();
	if (!bio) return { ok: false, motivo: "bio_vazia" };
	if (bio.length > BIO_MAX) return { ok: false, motivo: "bio_longa" };
	const baixo = bio.toLowerCase();
	if (BIO_PROIBIDO.some((proibido) => baixo.includes(proibido))) return { ok: false, motivo: "bio_proibida" };
	return { ok: true, bio };
}

export function validarNomePreset(nome: unknown): string | null {
	if (typeof nome !== "string") return null;
	const limpo = nome.replace(/\s+/g, " ").trim();
	if (limpo.length < 2 || limpo.length > 24) return null;
	const baixo = limpo.toLowerCase();
	if (limpo.includes("@") || limpo.includes("<") || limpo.includes(">")) return null;
	if (BIO_PROIBIDO.some((proibido) => baixo.includes(proibido))) return null;
	return limpo;
}

/** The visual an account actually wears, sanitised on read: an equipped item it does not own never counts. */
export interface ShopVisual {
	tema: ShopTheme;
	equippedTheme: string;
	ownedThemes: string[];
	ownedBanners: string[];
	bannerEquipado: string | null;
	bannerUrl: string | null;
	bannerAtivo: boolean;
	ownedDecoracoes: string[];
	decoracaoEquipada: string | null;
	ownedFundos: string[];
	fundoAnimadoEquipado: string | null;
	corFundo: string | null;
	corBarra: string | null;
	corCirculo: string | null;
	mostrarKurova: boolean;
	bio: string | null;
	presets: EconomyPreset[];
	slotsPresetComprados: number;
	limitePresets: number;
}

function ownedIds(value: unknown, valid: (id: string) => boolean): string[] {
	if (!Array.isArray(value)) return [];
	return [...new Set(value.filter((id): id is string => typeof id === "string" && valid(id)))];
}

export function limitePresets(slotsComprados: number): number {
	return Math.min(MAX_PRESETS, PRESETS_GRATIS + Math.max(0, Math.floor(slotsComprados || 0)));
}

export function visualOf(account: EconomyAccount): ShopVisual {
	const ownedThemes = ownedIds(account.ownedThemes, (id) => id !== "padrao" && temaExiste(id));
	const equippedTheme =
		account.equippedTheme === "padrao" || ownedThemes.includes(account.equippedTheme)
			? account.equippedTheme
			: "padrao";
	const ownedBanners = ownedIds(account.ownedBanners, (id) => id !== "tema" && getBannerPronto(id) !== null);
	const ownedDecoracoes = ownedIds(account.ownedDecoracoes, (id) => id !== "nenhuma" && getDecoracao(id) !== null);
	const ownedFundos = ownedIds(account.ownedFundos, (id) => getFundoAnimado(id) !== null);
	const bannerUrl = typeof account.bannerUrl === "string" && account.bannerUrl ? account.bannerUrl : null;
	const bannerAtivo = bannerUrl !== null && account.bannerAtivo !== false;
	let bannerEquipado: string | null;
	if (!account.bannerEquipado) {
		bannerEquipado = bannerAtivo ? "personalizado" : null;
	} else if (account.bannerEquipado === "tema") {
		bannerEquipado = "tema";
	} else if (account.bannerEquipado === "personalizado") {
		bannerEquipado = bannerAtivo ? "personalizado" : "tema";
	} else if (ownedBanners.includes(account.bannerEquipado)) {
		bannerEquipado = account.bannerEquipado;
	} else {
		bannerEquipado = bannerAtivo ? "personalizado" : "tema";
	}
	const slots = Number.isFinite(account.slotsPresetComprados)
		? Math.min(MAX_PRESETS - PRESETS_GRATIS, Math.max(0, Math.floor(account.slotsPresetComprados)))
		: 0;
	return {
		tema: getTema(equippedTheme),
		equippedTheme,
		ownedThemes,
		ownedBanners,
		bannerEquipado,
		bannerUrl,
		bannerAtivo,
		ownedDecoracoes,
		decoracaoEquipada:
			account.decoracaoEquipada !== null && ownedDecoracoes.includes(account.decoracaoEquipada)
				? account.decoracaoEquipada
				: null,
		ownedFundos,
		fundoAnimadoEquipado:
			account.fundoAnimadoEquipado !== null && ownedFundos.includes(account.fundoAnimadoEquipado)
				? account.fundoAnimadoEquipado
				: null,
		corFundo: corFundoValida(account.corFundo) ? account.corFundo.toLowerCase() : null,
		corBarra: corPerfilValida(account.corBarra) ? account.corBarra.toLowerCase() : null,
		corCirculo: corPerfilValida(account.corCirculo) ? account.corCirculo.toLowerCase() : null,
		mostrarKurova: account.mostrarKurova !== false,
		bio: typeof account.bio === "string" && account.bio ? account.bio : null,
		presets: Array.isArray(account.presets) ? account.presets.slice(0, MAX_PRESETS) : [],
		slotsPresetComprados: slots,
		limitePresets: limitePresets(slots),
	};
}

export function estadoItem(
	visual: ShopVisual,
	categoria: ShopCategory,
	item: ShopItem,
): { possui: boolean; emUso: boolean } {
	if (categoria === "banners") {
		const possui = item.id === "tema" || item.preco === 0 || visual.ownedBanners.includes(item.id);
		const emUso =
			visual.bannerEquipado === item.id ||
			((visual.bannerEquipado === null || visual.bannerEquipado === "tema") &&
				item.id === "tema" &&
				!visual.bannerAtivo);
		return { possui, emUso };
	}
	if (categoria === "decoracoes") {
		const possui = item.id === "nenhuma" || item.preco === 0 || visual.ownedDecoracoes.includes(item.id);
		const emUso = visual.decoracaoEquipada === item.id || (visual.decoracaoEquipada === null && item.id === "nenhuma");
		return { possui, emUso };
	}
	const possui = item.id === "padrao" || item.preco === 0 || visual.ownedThemes.includes(item.id);
	return { possui, emUso: visual.equippedTheme === item.id };
}

export function filtrarItens(visual: ShopVisual, categoria: ShopCategory, filtro: ShopFilter): ShopItem[] {
	const itens = itensDaCategoria(categoria);
	if (filtro === "possuidos") return itens.filter((item) => estadoItem(visual, categoria, item).possui);
	if (filtro === "disponiveis") return itens.filter((item) => !estadoItem(visual, categoria, item).possui);
	return itens;
}

export function statusBannerPersonalizado(visual: ShopVisual): string {
	if (!visual.bannerUrl) return "nenhum (o /perfil usa o banner do tema)";
	return visual.bannerAtivo ? "ativo no seu /perfil" : "salvo, mas desativado (dá pra usar de novo de graça)";
}

export function rotuloBannerEquipado(visual: ShopVisual): string {
	if (visual.bannerEquipado === "personalizado") {
		return `Personalizado (${statusBannerPersonalizado(visual)})`;
	}
	if (visual.bannerEquipado && visual.bannerEquipado !== "tema") {
		return getBannerPronto(visual.bannerEquipado)?.nome ?? visual.bannerEquipado;
	}
	if (visual.bannerAtivo) return "Personalizado (ativo no seu /perfil)";
	return "Do tema equipado";
}

export function rotuloDecoracaoEquipada(visual: ShopVisual): string {
	if (!visual.decoracaoEquipada) return "Nenhuma";
	return getDecoracao(visual.decoracaoEquipada)?.nome ?? visual.decoracaoEquipada;
}

export function resumoVisualPreset(visual: EconomyPresetVisual): string {
	const partes: string[] = [];
	partes.push(`tema ${getTema(visual.equippedTheme).nome}`);
	if (visual.bannerEquipado === "personalizado") partes.push("banner personalizado");
	else if (visual.bannerEquipado && visual.bannerEquipado !== "tema") {
		partes.push(`banner ${getBannerPronto(visual.bannerEquipado)?.nome ?? visual.bannerEquipado}`);
	}
	if (visual.decoracaoEquipada) {
		partes.push(`decoração ${getDecoracao(visual.decoracaoEquipada)?.nome ?? visual.decoracaoEquipada}`);
	}
	if (visual.fundoAnimadoEquipado) {
		partes.push(`fundo ${getFundoAnimado(visual.fundoAnimadoEquipado)?.nome ?? visual.fundoAnimadoEquipado}`);
	}
	if (visual.corFundo) partes.push(`fundo ${nomeCorFundo(visual.corFundo)}`);
	if (visual.mostrarKurova === false) partes.push("sem o corvo");
	return partes.length > 0 ? partes.join(" • ") : "visual padrão";
}

export function snapshotVisual(visual: ShopVisual): EconomyPresetVisual {
	return {
		equippedTheme: visual.equippedTheme,
		bannerEquipado: visual.bannerEquipado,
		bannerUrl: visual.bannerUrl,
		bannerAtivo: visual.bannerAtivo,
		decoracaoEquipada: visual.decoracaoEquipada,
		corFundo: visual.corFundo,
		corBarra: visual.corBarra,
		corCirculo: visual.corCirculo,
		fundoAnimadoEquipado: visual.fundoAnimadoEquipado,
		mostrarKurova: visual.mostrarKurova,
	};
}
