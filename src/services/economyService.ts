import type {
  ClaimField, EconomyRepository, Wallet,
} from "../database/repositories/economyRepository.js";
import { UserError } from "../utils/errors.js";

/**
 * Valores da economia (globais por usuário, como na Kurova atual):
 * diário 200 (configurável por servidor), semanal 700, mensal 3.000,
 * trabalhar 80–200 com cooldown de 1h.
 */
export const ECONOMY = {
  dailyDefault: 200,
  weeklyAmount: 700,
  monthlyAmount: 3000,
  workMin: 80,
  workMax: 200,
  cooldownsMs: {
    daily: 24 * 60 * 60_000,
    weekly: 7 * 24 * 60 * 60_000,
    monthly: 30 * 24 * 60 * 60_000,
    work: 60 * 60_000,
  },
} as const;

export type ClaimKind = "daily" | "weekly" | "monthly" | "work";
const FIELD: Record<ClaimKind, ClaimField> = {
  daily: "lastDailyAt", weekly: "lastWeeklyAt", monthly: "lastMonthlyAt", work: "lastWorkAt",
};
const LAST: Record<ClaimKind, (w: Wallet) => Date | null> = {
  daily: (w) => w.lastDailyAt, weekly: (w) => w.lastWeeklyAt,
  monthly: (w) => w.lastMonthlyAt, work: (w) => w.lastWorkAt,
};

/** Tempo restante formatado: "3d 4h", "5h 12min", "42min", "30s". */
export function formatRemaining(ms: number): string {
  const totalMinutes = Math.ceil(ms / 60_000);
  if (ms < 60_000) return `${Math.ceil(ms / 1000)}s`;
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
  return `${minutes}min`;
}

export function assertValidAmount(amount: number): void {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new UserError("Informe um valor inteiro maior que zero.");
  }
}

export class EconomyService {
  constructor(
    private readonly repo: EconomyRepository,
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {}

  wallet(userId: string): Promise<Wallet> { return this.repo.getWallet(userId); }
  dailyAmount(guildId: string | null): Promise<number> {
    return guildId ? this.repo.getDailyAmount(guildId) : Promise.resolve(ECONOMY.dailyDefault);
  }

  /** Resgate com cooldown persistido; erro amigável com tempo restante. */
  async claim(kind: ClaimKind, userId: string, amount: number): Promise<{ wallet: Wallet; amount: number }> {
    assertValidAmount(amount);
    const now = this.now();
    const cutoff = new Date(now - ECONOMY.cooldownsMs[kind]);
    const wallet = await this.repo.claim(userId, FIELD[kind], amount, cutoff, new Date(now));
    if (wallet) return { wallet, amount };
    const current = await this.repo.getWallet(userId);
    const last = LAST[kind](current)?.getTime() ?? now;
    const remaining = last + ECONOMY.cooldownsMs[kind] - now;
    throw new UserError(`Ainda não dá. Tenta de novo em ${formatRemaining(Math.max(remaining, 0))}.`);
  }

  work(userId: string) {
    const amount = ECONOMY.workMin
      + Math.floor(this.random() * (ECONOMY.workMax - ECONOMY.workMin + 1));
    return this.claim("work", userId, amount);
  }

  /** valor 0 = tudo que está na carteira. */
  async deposit(userId: string, amount: number): Promise<{ wallet: Wallet; amount: number }> {
    const value = amount === 0 ? (await this.repo.getWallet(userId)).coins : amount;
    assertValidAmount(value);
    return { wallet: await this.repo.deposit(userId, value), amount: value };
  }
  /** valor 0 = tudo que está no banco. */
  async withdraw(userId: string, amount: number): Promise<{ wallet: Wallet; amount: number }> {
    const value = amount === 0 ? (await this.repo.getWallet(userId)).bank : amount;
    assertValidAmount(value);
    return { wallet: await this.repo.withdraw(userId, value), amount: value };
  }

  async transfer(fromId: string, toId: string, amount: number) {
    assertValidAmount(amount);
    if (fromId === toId) throw new UserError("Você não pode pagar a si mesmo.");
    return this.repo.transfer(fromId, toId, amount);
  }
}
