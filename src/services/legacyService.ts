/** Lógica pura dos comandos migrados do live (valores conferidos no código atual). */
export type Rng = () => number;
export const int = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
export const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)]!;

export const CRIME = { cooldownMs: 3600_000, chance: 0.55, gainMin: 50, gainMax: 300, lossMin: 50, lossMax: 150 };
export const ROB = { cooldownMs: 7200_000, chance: 0.40, pctMin: 0.05, pctMax: 0.15, cap: 500, victimMin: 100, fine: 100 };
export const PRISON_MS = 900_000;
export const ROULETTE = { min: 10, max: 10_000, multipliers: { vermelho: 2, preto: 2, verde: 14 } as Record<string, number> };
const REDS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
export function rouletteColor(n: number): string { return n === 0 ? "verde" : REDS.has(n) ? "vermelho" : "preto"; }
export function spinRoulette(rng: Rng, bet: number, color: string) {
  const number = int(rng, 0, 36); const drawn = rouletteColor(number);
  const won = drawn === color; const payout = won ? bet * (ROULETTE.multipliers[color] ?? 0) : 0;
  return { number, drawn, won, payout, delta: payout - bet };
}
export function crimeOutcome(rng: Rng, wallet: number) {
  if (rng() < CRIME.chance) return { success: true, amount: int(rng, CRIME.gainMin, CRIME.gainMax), clamped: false };
  const rolled = int(rng, CRIME.lossMin, CRIME.lossMax); const amount = Math.min(rolled, wallet);
  return { success: false, amount, clamped: amount < rolled };
}
export function robOutcome(rng: Rng, wallet: number, victimWallet: number) {
  if (rng() < ROB.chance) {
    const pct = ROB.pctMin + rng() * (ROB.pctMax - ROB.pctMin);
    return { success: true, amount: Math.max(1, Math.min(ROB.cap, Math.floor(victimWallet * pct))), clamped: false };
  }
  const amount = Math.min(ROB.fine, wallet);
  return { success: false, amount, clamped: amount < ROB.fine };
}

export const RARITIES = [
  { key: "comum", label: "Comum", weight: 60, min: 10, max: 40 },
  { key: "incomum", label: "Incomum", weight: 25, min: 41, max: 120 },
  { key: "raro", label: "Raro", weight: 12, min: 121, max: 499 },
  { key: "lendario", label: "Lendário", weight: 3, min: 500, max: 1500 },
] as const;
export const COLLECTIONS: Record<string, { label: string; items: Record<string, string[]> }> = {
  pescar: { label: "Pesca", items: { comum: ["Sardinha","Lambari","Tilápia","Bagre"], incomum: ["Tucunaré","Dourado","Traíra"], raro: ["Pirarucu","Tambaqui gigante"], lendario: ["Peixe dourado lendário"] } },
  cacar: { label: "Caça", items: { comum: ["Coelho","Pato","Javali pequeno"], incomum: ["Veado","Capivara"], raro: ["Onça-parda"], lendario: ["Cervo dourado lendário"] } },
  minerar: { label: "Mineração", items: { comum: ["Pedra","Carvão","Ferro"], incomum: ["Ouro","Prata"], raro: ["Esmeralda","Rubi"], lendario: ["Diamante lendário"] } },
};
export function collectOutcome(rng: Rng, kind: string) {
  let roll = rng() * 100; let rarity = RARITIES[0] as typeof RARITIES[number];
  for (const r of RARITIES) { if (roll < r.weight) { rarity = r; break; } roll -= r.weight; }
  const item = pick(rng, COLLECTIONS[kind]!.items[rarity.key]!);
  return { item, rarity: rarity.label, value: int(rng, rarity.min, rarity.max) };
}

export const BOXES: Record<string, { label: string; price: number; xpMin: number; xpMax: number; prizes: { weight: number; min: number; max: number }[] }> = {
  comum: { label: "Caixa Comum", price: 250, xpMin: 5, xpMax: 15, prizes: [{weight:55,min:50,max:150},{weight:28,min:151,max:300},{weight:10,min:301,max:600},{weight:5,min:601,max:1200},{weight:2,min:1201,max:2000}] },
  rara: { label: "Caixa Rara", price: 1000, xpMin: 15, xpMax: 40, prizes: [{weight:55,min:300,max:600},{weight:27,min:601,max:1100},{weight:11,min:1101,max:2000},{weight:5,min:2001,max:4000},{weight:2,min:4001,max:8000}] },
  lendaria: { label: "Caixa Lendária", price: 5000, xpMin: 40, xpMax: 100, prizes: [{weight:55,min:1500,max:3000},{weight:27,min:3001,max:5500},{weight:11,min:5501,max:10000},{weight:5,min:10001,max:18000},{weight:2,min:18001,max:30000}] },
};
export function boxOutcome(rng: Rng, tier: string) {
  const box = BOXES[tier]!; let roll = rng() * 100; let band = box.prizes[0]!;
  for (const p of box.prizes) { if (roll < p.weight) { band = p; break; } roll -= p.weight; }
  return { prize: int(rng, band.min, band.max), xp: int(rng, box.xpMin, box.xpMax) };
}

export const PROFESSIONS = [
  { id: "organizador", name: "Organizador de Estoque", minLevel: 0, min: 50, max: 150 },
  { id: "atendente", name: "Atendente", minLevel: 5, min: 80, max: 200 },
  { id: "cozinheiro", name: "Cozinheiro", minLevel: 10, min: 120, max: 280 },
  { id: "mecanico", name: "Mecânico", minLevel: 15, min: 180, max: 380 },
  { id: "programador", name: "Programador", minLevel: 20, min: 250, max: 500 },
  { id: "gerente", name: "Gerente", minLevel: 30, min: 350, max: 700 },
  { id: "empresario", name: "Empresário", minLevel: 50, min: 500, max: 1000 },
] as const;

export const SHOP_ITEMS = [
  { id: "ondas-neon", name: "Banner Ondas Neon", price: 400 }, { id: "grade-noturna", name: "Banner Grade Noturna", price: 450 },
  { id: "eclipse", name: "Banner Eclipse", price: 500 }, { id: "lua-carmesim", name: "Banner Lua Carmesim", price: 550 },
  { id: "aurora-verde", name: "Banner Aurora Verde", price: 600 }, { id: "oceano-profundo", name: "Banner Oceano Profundo", price: 650 },
  { id: "brasas", name: "Banner Brasas", price: 700 }, { id: "cristais", name: "Banner Cristais", price: 800 },
  { id: "nebulosa", name: "Banner Nebulosa", price: 900 }, { id: "ouro-rachado", name: "Banner Ouro Rachado", price: 1000 },
  { id: "tempestade", name: "Banner Tempestade", price: 1100 }, { id: "coroa-negra", name: "Banner Coroa Negra", price: 1200 },
  { id: "anel-duplo", name: "Decoração Anel Duplo", price: 500 }, { id: "estrelas", name: "Decoração Estrelas", price: 600 },
  { id: "coracoes", name: "Decoração Corações", price: 700 }, { id: "raios", name: "Decoração Raios", price: 800 },
  { id: "chamas", name: "Decoração Chamas", price: 900 }, { id: "asas", name: "Decoração Asas", price: 1100 },
  { id: "diamantes", name: "Decoração Diamantes", price: 1300 }, { id: "coroa", name: "Decoração Coroa", price: 1500 },
  { id: "racao-pet", name: "Ração do pet", price: 50 },
] as const;

export const MISSIONS = [
  { id: "trabalhar", command: "trabalhar", label: "Trabalhar 2 vezes", goal: 2, coins: 300, xp: 30 },
  { id: "pescar", command: "pescar", label: "Pescar 1 vez", goal: 1, coins: 180, xp: 20 },
  { id: "cacar", command: "caçar", label: "Caçar 1 vez", goal: 1, coins: 180, xp: 20 },
  { id: "minerar", command: "minerar", label: "Minerar 1 vez", goal: 1, coins: 180, xp: 20 },
  { id: "apostar", command: "apostar", label: "Apostar 1 vez", goal: 1, coins: 250, xp: 25 },
  { id: "transferir", command: "transferir", label: "Transferir moedas 1 vez", goal: 1, coins: 250, xp: 25 },
  { id: "alimentar_pet", command: null, label: "Alimentar seu pet 1 vez", goal: 1, coins: 200, xp: 20 },
  { id: "daily", command: "daily", label: "Resgatar o daily 1 vez", goal: 1, coins: 150, xp: 15 },
  { id: "crime", command: "crime", label: "Cometer um crime 1 vez", goal: 1, coins: 300, xp: 30 },
  { id: "caixa", command: "caixa", label: "Abrir uma caixa 1 vez", goal: 1, coins: 350, xp: 35 },
  { id: "rep", command: "rep", label: "Dar reputação 1 vez", goal: 1, coins: 200, xp: 20 },
  { id: "investir", command: "investir", label: "Investir 1 vez", goal: 1, coins: 400, xp: 40 },
] as const;

export function dayRecife(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Recife" }).format(new Date(now));
}
function hashString(s: string): number { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619); } return h >>> 0; }
export function dailyMissions(userId: string, day: string) {
  const pool = [...MISSIONS]; const out: typeof MISSIONS[number][] = [];
  let seed = hashString(`${userId}:${day}`);
  while (out.length < 3 && pool.length) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; out.push(pool.splice(seed % pool.length, 1)[0]!); }
  return out;
}

/** Preço da cota: passeio determinístico por hora, reversão a 100, clamp 5–2000 (como no live). */
export function sharePrice(now = Date.now()): number {
  const hour = Math.floor(now / 3600_000); const anchor = Math.floor(Date.UTC(2020, 0, 1) / 3600_000);
  let x = Math.log(100);
  for (let h = anchor; h < hour; h++) {
    let hh = (h ^ 0x9e3779b9) >>> 0; hh = Math.imul(hh ^ (hh >>> 16), 0x45d9f3b); hh = Math.imul(hh ^ (hh >>> 16), 0x45d9f3b); hh = (hh ^ (hh >>> 16)) >>> 0;
    const shock = ((hh / 4294967296) * 2 - 1) * 0.05;
    x += 0.015 * (Math.log(100) - x) + shock;
  }
  return Math.min(2000, Math.max(5, Math.round(Math.exp(x))));
}

export const PET_SPECIES: Record<string, string> = { cachorro: "Cachorro", peixe: "Peixe", dragao: "Dragão", robo: "Robô", estrelinha: "Estrelinha", fenix: "Fênix" };
export function petDecay(hunger: number, happiness: number, hours: number) {
  return { hunger: Math.max(0, Math.min(100, hunger - 2 * hours)), happiness: Math.max(0, Math.min(100, happiness - 1.5 * hours)) };
}
export function cooldownRemaining(last: Date | null, cooldownMs: number, now = Date.now()): number {
  return last ? Math.max(0, cooldownMs - (now - last.getTime())) : 0;
}
export const MARRIAGE_COST = 1000;
export const CLAN_COST = 5000;
export const CLAN_LIMIT = 20;
