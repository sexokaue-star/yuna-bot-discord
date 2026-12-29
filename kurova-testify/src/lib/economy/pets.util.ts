import { HOUR_MS } from "@config/constants";
import { type Pet } from "@database/models/economy.schema";
import { type PetRarity, type PetSpecies } from "@lib/economy/economy.types";

export const PETS_BY_RARITY: Record<Lowercase<PetRarity>, readonly PetSpecies[]> = {
	common: [
		{
			id: "hamster",
			name: "Hamster",
			description: "Um roedor pequeno e peludo que adora correr na rodinha",
			price: 1000,
			emoji: "🐹",
			feedCost: 50,
			incomeBonus: 0,
			happinessBoost: 2,
			rarity: "Common",
		},
		{
			id: "goldfish",
			name: "Peixinho dourado",
			description: "Um peixe pequeno e colorido que vive num aquário",
			price: 1500,
			emoji: "🐠",
			feedCost: 40,
			incomeBonus: 0,
			happinessBoost: 1,
			rarity: "Common",
		},
		{
			id: "guinea_pig",
			name: "Porquinho-da-índia",
			description: "Um roedor fofo, conhecido pelo jeitinho manso",
			price: 2000,
			emoji: "🐹",
			feedCost: 60,
			incomeBonus: 0,
			happinessBoost: 3,
			rarity: "Common",
		},
		{
			id: "budgie",
			name: "Periquito",
			description: "Um passarinho pequeno e colorido, conhecido pelo canto",
			price: 3000,
			emoji: "🐦",
			feedCost: 55,
			incomeBonus: 5,
			happinessBoost: 2,
			rarity: "Common",
		},
		{
			id: "turtle",
			name: "Tartaruga",
			description: "Um réptil lento e tranquilo, com um casco protetor",
			price: 5000,
			emoji: "🐢",
			feedCost: 45,
			incomeBonus: 5,
			happinessBoost: 1,
			rarity: "Common",
		},
	],
	uncommon: [
		{
			id: "rabbit",
			name: "Coelho",
			description: "Um bichinho fofo que pula por aí, de orelhas compridas",
			price: 7500,
			emoji: "🐰",
			feedCost: 100,
			incomeBonus: 10,
			happinessBoost: 5,
			rarity: "Uncommon",
		},
		{
			id: "ferret",
			name: "Furão",
			description: "Um bichinho brincalhão e travesso, famoso pela curiosidade",
			price: 9000,
			emoji: "🦡",
			feedCost: 120,
			incomeBonus: 12,
			happinessBoost: 7,
			rarity: "Uncommon",
		},
		{
			id: "cockatiel",
			name: "Calopsita",
			description: "Um papagaio pequeno, com uma crista inconfundível",
			price: 10_000,
			emoji: "🦜",
			feedCost: 110,
			incomeBonus: 15,
			happinessBoost: 5,
			rarity: "Uncommon",
		},
		{
			id: "hedgehog",
			name: "Ouriço",
			description: "Um mamífero cheio de espinhos que vira uma bolinha quando se sente ameaçado",
			price: 12_000,
			emoji: "🦔",
			feedCost: 130,
			incomeBonus: 15,
			happinessBoost: 6,
			rarity: "Uncommon",
		},
		{
			id: "gecko",
			name: "Gecko",
			description: "Um lagartinho com dedinhos que grudam nas superfícies",
			price: 15_000,
			emoji: "🦎",
			feedCost: 90,
			incomeBonus: 10,
			happinessBoost: 4,
			rarity: "Uncommon",
		},
	],
	rare: [
		{
			id: "cat",
			name: "Gato",
			description: "Um companheiro felino bem independente",
			price: 20_000,
			emoji: "🐱",
			feedCost: 200,
			incomeBonus: 25,
			happinessBoost: 10,
			rarity: "Rare",
		},
		{
			id: "dog",
			name: "Cachorro",
			description: "O melhor amigo do homem, leal e brincalhão",
			price: 25_000,
			emoji: "🐶",
			feedCost: 250,
			incomeBonus: 30,
			happinessBoost: 15,
			rarity: "Rare",
		},
		{
			id: "parrot",
			name: "Papagaio",
			description: "Uma ave colorida, famosa por imitar a fala das pessoas",
			price: 30_000,
			emoji: "🦜",
			feedCost: 300,
			incomeBonus: 35,
			happinessBoost: 12,
			rarity: "Rare",
		},
		{
			id: "snake",
			name: "Cobra",
			description: "Um réptil que rasteja por aí, com a língua bifurcada",
			price: 40_000,
			emoji: "🐍",
			feedCost: 220,
			incomeBonus: 30,
			happinessBoost: 8,
			rarity: "Rare",
		},
		{
			id: "fox",
			name: "Raposa",
			description: "Um canídeo esperto, de cauda peluda e orelhas pontudas",
			price: 50_000,
			emoji: "🦊",
			feedCost: 275,
			incomeBonus: 40,
			happinessBoost: 12,
			rarity: "Rare",
		},
	],
	epic: [
		{
			id: "monkey",
			name: "Macaco",
			description: "Um primata inteligente, conhecido pelo jeitinho brincalhão",
			price: 75_000,
			emoji: "🐵",
			feedCost: 500,
			incomeBonus: 75,
			happinessBoost: 20,
			rarity: "Epic",
		},
		{
			id: "penguin",
			name: "Pinguim",
			description: "Uma ave que não voa e se dá muito bem no frio",
			price: 90_000,
			emoji: "🐧",
			feedCost: 450,
			incomeBonus: 80,
			happinessBoost: 18,
			rarity: "Epic",
		},
		{
			id: "panda",
			name: "Panda",
			description: "Um urso preto e branco, famoso por comer bambu",
			price: 100_000,
			emoji: "🐼",
			feedCost: 600,
			incomeBonus: 90,
			happinessBoost: 25,
			rarity: "Epic",
		},
		{
			id: "koala",
			name: "Koala",
			description: "Um marsupial australiano que vive nas árvores",
			price: 120_000,
			emoji: "🐨",
			feedCost: 550,
			incomeBonus: 100,
			happinessBoost: 20,
			rarity: "Epic",
		},
		{
			id: "wolf",
			name: "Lobo",
			description: "Um canino selvagem, conhecido por viver em matilha",
			price: 150_000,
			emoji: "🐺",
			feedCost: 700,
			incomeBonus: 110,
			happinessBoost: 22,
			rarity: "Epic",
		},
	],
	legendary: [
		{
			id: "lion",
			name: "Leão",
			description: "O rei da selva, com sua juba majestosa",
			price: 200_000,
			emoji: "🦁",
			feedCost: 1000,
			incomeBonus: 150,
			happinessBoost: 30,
			rarity: "Legendary",
		},
		{
			id: "tiger",
			name: "Tigre",
			description: "Um felino grande, com listras laranja e pretas inconfundíveis",
			price: 300_000,
			emoji: "🐯",
			feedCost: 1200,
			incomeBonus: 200,
			happinessBoost: 35,
			rarity: "Legendary",
		},
		{
			id: "dragon",
			name: "Dragão",
			description: "Uma criatura mítica que cospe fogo",
			price: 500_000,
			emoji: "🐉",
			feedCost: 2000,
			incomeBonus: 500,
			happinessBoost: 50,
			rarity: "Legendary",
		},
		{
			id: "unicorn",
			name: "Unicórnio",
			description: "Um cavalo mágico, com um único chifre",
			price: 750_000,
			emoji: "🦄",
			feedCost: 1500,
			incomeBonus: 400,
			happinessBoost: 45,
			rarity: "Legendary",
		},
		{
			id: "phoenix",
			name: "Fênix",
			description: "Uma ave mítica que renasce das próprias cinzas",
			price: 1_000_000,
			emoji: "🔥",
			feedCost: 3000,
			incomeBonus: 1000,
			happinessBoost: 100,
			rarity: "Legendary",
		},
	],
};

export const ALL_PETS: readonly PetSpecies[] = Object.values(PETS_BY_RARITY).flat();

export function findPet(id: string): PetSpecies | undefined {
	return ALL_PETS.find((pet) => pet.id === id);
}

interface PetStatus {
	mood: string;
	emoji: string;
	needsFood: boolean;
	needsWalk: boolean;
}

/** Happiness and hunger both decay one point an hour since the last interaction. */
export function decayValue(current: number, since: Date | null, now: number = Date.now()): number {
	if (!since) return current;
	const hours = Math.floor((now - since.getTime()) / HOUR_MS);
	return Math.max(0, Math.min(100, current - hours));
}

export function petStatus(happiness: number, hunger: number): PetStatus {
	if (hunger <= 20) return { mood: "Morrendo de fome", emoji: "\u{1f628}", needsFood: true, needsWalk: false };
	if (happiness <= 20) return { mood: "Tristinho", emoji: "\u{1f622}", needsFood: false, needsWalk: true };
	if (hunger <= 50) return { mood: "Com fome", emoji: "\u{1f37d}\ufe0f", needsFood: true, needsWalk: false };
	if (happiness <= 50) return { mood: "Entediado", emoji: "\u{1f610}", needsFood: false, needsWalk: true };
	return { mood: "Feliz", emoji: "\u{1f60a}", needsFood: false, needsWalk: false };
}

/** How a pet is now, counted from its adoption until it is first fed or walked. */
export function petCondition(pet: Pet, now = Date.now()): PetStatus & { happiness: number; hunger: number } {
	const happiness = decayValue(pet.happiness, pet.lastWalked ?? pet.purchasedAt, now);
	const hunger = decayValue(pet.hunger, pet.lastFed ?? pet.purchasedAt, now);
	return { happiness, hunger, ...petStatus(happiness, hunger) };
}
