import { ECONOMY, ECONOMY_COOLDOWNS } from "@config/constants";
import { BANK_UPGRADE_ID } from "@lib/economy/economy.constants";
import { formatDurationLong, formatNumber } from "@lib/format/format.util";

/** What using a tool brings in, each time its cooldown has run. */
interface Trip {
	cooldown: "fish" | "hunt";
	verb: string;
	min: number;
	max: number;
}

interface ShopItem {
	id: string;
	name: string;
	description: string;
	price: number;
	category: "tools" | "protection" | "upgrades";
	emoji: string;
	usable: boolean;
	trip?: Trip;
}

interface HouseItem {
	id: string;
	name: string;
	description: string;
	price: number;
	income: number;
	emoji: string;
}

interface BusinessItem {
	id: string;
	name: string;
	description: string;
	price: number;
	income: number;
	emoji: string;
}

interface JobItem {
	id: string;
	name: string;
	description: string;
	basePay: number;
	requirements: string[];
	emoji: string;
}

const FISHING: Trip = { cooldown: "fish", verb: "Você jogou a linha e fisgou uma boa pescaria", min: 100, max: 900 };
const HUNTING: Trip = {
	cooldown: "hunt",
	verb: "Você foi caçar e voltou com algo que vale uma grana",
	min: 250,
	max: 1_800,
};

function worth({ cooldown, min, max }: Trip): string {
	return `vale de ${formatNumber(min)} a ${formatNumber(max)}, uma vez a cada ${formatDurationLong(ECONOMY_COOLDOWNS[cooldown])}`;
}

const INTEREST = `${String(ECONOMY.bankInterestPerDay * 100)}% de juros por dia sobre mais ${formatNumber(ECONOMY.bankUpgradeCovers)} do seu saldo no banco`;

export const BANK_UPGRADE_FITTED = `Agora seu banco rende ${INTEREST}.`;

export const SHOP_ITEMS: readonly ShopItem[] = [
	{
		id: "fishing_rod",
		name: "Vara de pesca",
		description: `Pesque peixes que ${worth(FISHING)}`,
		price: 2500,
		category: "tools",
		emoji: "🎣",
		usable: true,
		trip: FISHING,
	},
	{
		id: "laptop",
		name: "Laptop",
		description: "Necessário para os empregos que pagam melhor",
		price: 5000,
		category: "tools",
		emoji: "💻",
		usable: false,
	},
	{
		id: "hunting_rifle",
		name: "Rifle de caça",
		description: `Cace animais que ${worth(HUNTING)}`,
		price: 7500,
		category: "tools",
		emoji: "🔫",
		usable: true,
		trip: HUNTING,
	},
	{
		id: "padlock",
		name: "Cadeado",
		description: "Protege sua carteira de roubos (uso único)",
		price: 1000,
		category: "protection",
		emoji: "🔒",
		usable: false,
	},
	{
		id: BANK_UPGRADE_ID,
		name: "Upgrade do banco",
		description: `Rende ${INTEREST}`,
		price: 10_000,
		category: "upgrades",
		emoji: "🏦",
		usable: true,
	},
];

export const HOUSES: readonly HouseItem[] = [
	{
		id: "small_apartment",
		name: "Apartamento pequeno",
		description: "Um lugar simples para chamar de lar",
		price: 25_000,
		income: 100,
		emoji: "🏢",
	},
	{
		id: "suburban_house",
		name: "Casa no subúrbio",
		description: "Uma casa confortável no subúrbio",
		price: 75_000,
		income: 250,
		emoji: "🏡",
	},
	{
		id: "beach_house",
		name: "Casa de praia",
		description: "Uma casa linda, com vista para o mar",
		price: 150_000,
		income: 500,
		emoji: "🏖️",
	},
	{
		id: "mansion",
		name: "Mansão",
		description: "Uma casa de luxo, com tudo que você imaginar",
		price: 500_000,
		income: 1500,
		emoji: "🏰",
	},
];

export const BUSINESSES: readonly BusinessItem[] = [
	{
		id: "coffee_shop",
		name: "Cafeteria",
		description: "Um cafezinho que gera renda passiva",
		price: 50_000,
		income: 200,
		emoji: "☕",
	},
	{
		id: "restaurant",
		name: "Restaurante",
		description: "Um restaurante popular que gera uma boa renda passiva",
		price: 150_000,
		income: 750,
		emoji: "🍽️",
	},
	{
		id: "supermarket",
		name: "Supermercado",
		description: "Uma loja grande, com renda passiva estável",
		price: 300_000,
		income: 1200,
		emoji: "🛒",
	},
	{
		id: "tech_company",
		name: "Empresa de tecnologia",
		description: "Um negócio de alto valor, com renda passiva considerável",
		price: 1_000_000,
		income: 5000,
		emoji: "📱",
	},
];

export const JOBS: readonly JobItem[] = [
	{
		id: "cashier",
		name: "Caixa",
		description: "Emprego de entrada, com poucos requisitos",
		basePay: 250,
		requirements: [],
		emoji: "💰",
	},
	{
		id: "delivery_driver",
		name: "Entregador",
		description: "Entregue encomendas pela cidade",
		basePay: 400,
		requirements: [],
		emoji: "🚚",
	},
	{
		id: "programmer",
		name: "Programador",
		description: "Escreva código para empresas",
		basePay: 800,
		requirements: ["laptop"],
		emoji: "💻",
	},
	{
		id: "doctor",
		name: "Médico",
		description: "Salve vidas e ganhe bem",
		basePay: 1500,
		requirements: ["laptop"],
		emoji: "👨‍⚕️",
	},
];

export function findShopItem(id: string): ShopItem | undefined {
	return SHOP_ITEMS.find((item) => item.id === id);
}

export function findHouse(id: string): HouseItem | undefined {
	return HOUSES.find((house) => house.id === id);
}

export function findBusiness(id: string): BusinessItem | undefined {
	return BUSINESSES.find((business) => business.id === id);
}

export function findJob(id: string): JobItem | undefined {
	return JOBS.find((job) => job.id === id);
}

/** An account keeps its job by name. */
export function findJobByName(name: string): JobItem | undefined {
	const legacy: Record<string, string> = {
		Cashier: "cashier",
		Entregador: "delivery_driver",
		Programmer: "programmer",
		Doctor: "doctor",
	};
	return JOBS.find((job) => job.name === name) ?? findJob(legacy[name] ?? name.toLowerCase().replace(/\s+/g, "_"));
}
