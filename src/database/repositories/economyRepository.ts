import { getPrisma } from "../prisma.js";
import { UserError } from "../../utils/errors.js";

export interface Wallet {
  id: string; coins: number; bank: number;
  lastDailyAt: Date | null; lastWeeklyAt: Date | null;
  lastMonthlyAt: Date | null; lastWorkAt: Date | null;
}
export type ClaimField = "lastDailyAt" | "lastWeeklyAt" | "lastMonthlyAt" | "lastWorkAt";

export interface EconomyRepository {
  getWallet(userId: string): Promise<Wallet>;
  /**
   * Recompensa com cooldown, atômica: só credita se o último resgate
   * for nulo ou anterior ao corte. Devolve null se ainda em cooldown.
   */
  claim(userId: string, field: ClaimField, amount: number, cutoff: Date, now: Date): Promise<Wallet | null>;
  /** Move moedas carteira -> banco. Lança UserError se faltar saldo. */
  deposit(userId: string, amount: number): Promise<Wallet>;
  withdraw(userId: string, amount: number): Promise<Wallet>;
  /** Transferência atômica entre carteiras. Lança UserError se faltar saldo. */
  transfer(fromId: string, toId: string, amount: number): Promise<{ from: Wallet; to: Wallet }>;
  getDailyAmount(guildId: string): Promise<number>;
}

export class PrismaEconomyRepository implements EconomyRepository {
  async getWallet(userId: string): Promise<Wallet> {
    return getPrisma().user.upsert({ where: { id: userId }, update: {}, create: { id: userId } });
  }
  async claim(userId: string, field: ClaimField, amount: number, cutoff: Date, now: Date) {
    const db = getPrisma();
    await this.getWallet(userId);
    const updated = await db.user.updateMany({
      where: { id: userId, OR: [{ [field]: null }, { [field]: { lte: cutoff } }] },
      data: { coins: { increment: amount }, [field]: now },
    });
    if (updated.count === 0) return null;
    return this.getWallet(userId);
  }
  async deposit(userId: string, amount: number) {
    const db = getPrisma();
    await this.getWallet(userId);
    const updated = await db.user.updateMany({
      where: { id: userId, coins: { gte: amount } },
      data: { coins: { decrement: amount }, bank: { increment: amount } },
    });
    if (updated.count === 0) throw new UserError("Você não tem moedas suficientes na carteira.");
    return this.getWallet(userId);
  }
  async withdraw(userId: string, amount: number) {
    const db = getPrisma();
    await this.getWallet(userId);
    const updated = await db.user.updateMany({
      where: { id: userId, bank: { gte: amount } },
      data: { bank: { decrement: amount }, coins: { increment: amount } },
    });
    if (updated.count === 0) throw new UserError("Você não tem moedas suficientes no banco.");
    return this.getWallet(userId);
  }
  async transfer(fromId: string, toId: string, amount: number) {
    const db = getPrisma();
    return db.$transaction(async (tx) => {
      await tx.user.upsert({ where: { id: fromId }, update: {}, create: { id: fromId } });
      await tx.user.upsert({ where: { id: toId }, update: {}, create: { id: toId } });
      const debited = await tx.user.updateMany({
        where: { id: fromId, coins: { gte: amount } },
        data: { coins: { decrement: amount } },
      });
      if (debited.count === 0) throw new UserError("Você não tem moedas suficientes na carteira.");
      const to = await tx.user.update({
        where: { id: toId }, data: { coins: { increment: amount } },
      });
      const from = await tx.user.findUniqueOrThrow({ where: { id: fromId } });
      return { from, to };
    });
  }
  async getDailyAmount(guildId: string) {
    const c = await getPrisma().economyConfig.upsert({
      where: { guildId }, update: {}, create: { guildId },
    });
    return c.dailyAmount;
  }
}
