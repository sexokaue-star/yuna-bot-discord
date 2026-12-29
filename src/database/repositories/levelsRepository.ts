import { getPrisma } from "../prisma.js";

export interface LevelsConfig {
  xpPerMessage: number;
  cooldownSeconds: number;
  announceChannelId: string | null;
}
export interface MemberXp { userId: string; xp: number; level: number; totalXp: number; messages: number; }
export interface LevelRoleRecord { level: number; roleId: string; }

export interface LevelsRepository {
  getConfig(guildId: string): Promise<LevelsConfig>;
  setConfig(guildId: string, patch: Partial<LevelsConfig>): Promise<LevelsConfig>;
  /** Soma XP atomicamente (upsert com increment) e devolve o registro. */
  addXp(guildId: string, userId: string, amount: number): Promise<MemberXp>;
  setLevel(guildId: string, userId: string, level: number, xpInLevel: number): Promise<void>;
  getMember(guildId: string, userId: string): Promise<MemberXp | null>;
  /** Posição 1-based: quantos têm totalXp maior, +1. */
  rankPosition(guildId: string, totalXp: number): Promise<number>;
  top(guildId: string, limit: number): Promise<MemberXp[]>;
  listLevelRoles(guildId: string): Promise<LevelRoleRecord[]>;
  setLevelRole(guildId: string, level: number, roleId: string): Promise<void>;
  removeLevelRole(guildId: string, level: number): Promise<boolean>;
}

const pick = (c: LevelsConfig): LevelsConfig => ({
  xpPerMessage: c.xpPerMessage, cooldownSeconds: c.cooldownSeconds, announceChannelId: c.announceChannelId,
});

export class PrismaLevelsRepository implements LevelsRepository {
  async getConfig(guildId: string) {
    return pick(await getPrisma().levelsConfig.upsert({ where: { guildId }, update: {}, create: { guildId } }));
  }
  async setConfig(guildId: string, patch: Partial<LevelsConfig>) {
    return pick(await getPrisma().levelsConfig.upsert({
      where: { guildId }, update: patch, create: { guildId, ...patch },
    }));
  }
  async addXp(guildId: string, userId: string, amount: number): Promise<MemberXp> {
    const m = await getPrisma().guildMember.upsert({
      where: { guildId_userId: { guildId, userId } },
      update: { totalXp: { increment: amount }, messages: { increment: 1 } },
      create: { guildId, userId, totalXp: amount, messages: 1 },
    });
    return { userId: m.userId, xp: m.xp, level: m.level, totalXp: m.totalXp, messages: m.messages };
  }
  async setLevel(guildId: string, userId: string, level: number, xpInLevel: number) {
    await getPrisma().guildMember.update({
      where: { guildId_userId: { guildId, userId } }, data: { level, xp: xpInLevel },
    });
  }
  async getMember(guildId: string, userId: string) {
    const m = await getPrisma().guildMember.findUnique({ where: { guildId_userId: { guildId, userId } } });
    return m ? { userId: m.userId, xp: m.xp, level: m.level, totalXp: m.totalXp, messages: m.messages } : null;
  }
  async rankPosition(guildId: string, totalXp: number) {
    return (await getPrisma().guildMember.count({ where: { guildId, totalXp: { gt: totalXp } } })) + 1;
  }
  async top(guildId: string, limit: number) {
    const rows = await getPrisma().guildMember.findMany({
      where: { guildId, totalXp: { gt: 0 } }, orderBy: [{ totalXp: "desc" }, { userId: "asc" }], take: limit,
    });
    return rows.map((m) => ({ userId: m.userId, xp: m.xp, level: m.level, totalXp: m.totalXp, messages: m.messages }));
  }
  async listLevelRoles(guildId: string) {
    return getPrisma().levelRole.findMany({
      where: { guildId }, orderBy: { level: "asc" }, select: { level: true, roleId: true },
    });
  }
  async setLevelRole(guildId: string, level: number, roleId: string) {
    await getPrisma().levelRole.upsert({
      where: { guildId_level: { guildId, level } }, update: { roleId }, create: { guildId, level, roleId },
    });
  }
  async removeLevelRole(guildId: string, level: number) {
    const r = await getPrisma().levelRole.deleteMany({ where: { guildId, level } });
    return r.count > 0;
  }
}
