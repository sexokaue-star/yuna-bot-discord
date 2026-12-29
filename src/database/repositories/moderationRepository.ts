import { getPrisma } from "../prisma.js";

export interface ModerationConfig { modRoleId: string | null; }
export interface WarnRecord {
  id: string; userId: string; moderatorId: string; reason: string | null; createdAt: Date;
}

export interface ModerationRepository {
  getConfig(guildId: string): Promise<ModerationConfig>;
  setModRole(guildId: string, modRoleId: string | null): Promise<ModerationConfig>;
  addWarn(guildId: string, userId: string, moderatorId: string, reason: string | null): Promise<WarnRecord>;
  listWarns(guildId: string, userId: string, limit: number): Promise<WarnRecord[]>;
  countWarns(guildId: string, userId: string): Promise<number>;
}

export class PrismaModerationRepository implements ModerationRepository {
  async getConfig(guildId: string) {
    const c = await getPrisma().moderationConfig.upsert({
      where: { guildId }, update: {}, create: { guildId },
    });
    return { modRoleId: c.modRoleId };
  }
  async setModRole(guildId: string, modRoleId: string | null) {
    const c = await getPrisma().moderationConfig.upsert({
      where: { guildId }, update: { modRoleId }, create: { guildId, modRoleId },
    });
    return { modRoleId: c.modRoleId };
  }
  async addWarn(guildId: string, userId: string, moderatorId: string, reason: string | null) {
    return getPrisma().warn.create({ data: { guildId, userId, moderatorId, reason } });
  }
  async listWarns(guildId: string, userId: string, limit: number) {
    return getPrisma().warn.findMany({
      where: { guildId, userId }, orderBy: { createdAt: "desc" }, take: limit,
    });
  }
  async countWarns(guildId: string, userId: string) {
    return getPrisma().warn.count({ where: { guildId, userId } });
  }
}
