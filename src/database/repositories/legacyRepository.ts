import { getPrisma } from "../prisma.js";
import { UserError } from "../../utils/errors.js";

export const db = () => getPrisma();
export async function ensureUser(id: string) {
  return db().user.upsert({ where: { id }, update: {}, create: { id } });
}
export async function recordTx(guildId: string | null, fromId: string, toId: string, amount: number, description: string, origin: string) {
  if (!guildId || amount <= 0) return;
  await db().guild.upsert({ where: { id: guildId }, update: {}, create: { id: guildId, name: guildId } }).catch(() => undefined);
  await db().transaction.create({ data: { guildId, fromId, toId, amount, description, origin } }).catch(() => undefined);
}
/** Credita/debita carteira com clamp em zero para débitos; devolve saldo novo. */
export async function adjustCoins(userId: string, delta: number): Promise<number> {
  const user = await ensureUser(userId);
  const applied = delta < 0 ? -Math.min(-delta, user.coins) : delta;
  if (applied === 0) return user.coins;
  const updated = await db().user.update({ where: { id: userId }, data: { coins: { increment: applied } } });
  return updated.coins;
}
/** Débito condicional atômico: falha se faltar saldo. */
export async function debitCoins(userId: string, amount: number): Promise<void> {
  await ensureUser(userId);
  const r = await db().user.updateMany({ where: { id: userId, coins: { gte: amount } }, data: { coins: { decrement: amount } } });
  if (r.count === 0) throw new UserError("Você não tem moedas suficientes na carteira.");
}
export async function transferCoins(fromId: string, toId: string, amount: number) {
  return db().$transaction(async (tx) => {
    await tx.user.upsert({ where: { id: fromId }, update: {}, create: { id: fromId } });
    await tx.user.upsert({ where: { id: toId }, update: {}, create: { id: toId } });
    const debited = await tx.user.updateMany({ where: { id: fromId, coins: { gte: amount } }, data: { coins: { decrement: amount } } });
    if (debited.count === 0) throw new UserError("Você não tem moedas suficientes na carteira.");
    await tx.user.update({ where: { id: toId }, data: { coins: { increment: amount } } });
  });
}
type CooldownField = "lastCrimeAt" | "lastRobAt" | "lastFishAt" | "lastHuntAt" | "lastMineAt" | "lastBoxAt" | "lastRepAt";
/** Marca cooldown atomicamente; false se ainda em cooldown. */
export async function claimCooldown(userId: string, field: CooldownField, cooldownMs: number, now = Date.now()): Promise<boolean> {
  await ensureUser(userId);
  const cutoff = new Date(now - cooldownMs);
  const r = await db().user.updateMany({
    where: { id: userId, OR: [{ [field]: null }, { [field]: { lte: cutoff } }] },
    data: { [field]: new Date(now) },
  });
  return r.count > 0;
}
export async function spouseOf(userId: string): Promise<string | null> {
  const m = await db().marriage.findFirst({ where: { OR: [{ userAId: userId }, { userBId: userId }] } });
  return m ? (m.userAId === userId ? m.userBId : m.userAId) : null;
}
