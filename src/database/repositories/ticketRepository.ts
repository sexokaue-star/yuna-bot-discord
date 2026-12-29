import { getPrisma } from "../prisma.js";

export interface TicketsConfig {
  categoryId: string | null;
  staffRoleId: string | null;
  panelChannelId: string | null;
  panelMessage: string | null;
  perUserLimit: number;
}
export interface TicketRecord {
  id: string; guildId: string; userId: string; channelId: string;
  status: string; claimedById: string | null; createdAt: Date;
}

export interface TicketRepository {
  getConfig(guildId: string): Promise<TicketsConfig>;
  setConfig(guildId: string, patch: Partial<TicketsConfig>): Promise<TicketsConfig>;
  findOpenByUser(guildId: string, userId: string): Promise<TicketRecord | null>;
  findByChannel(channelId: string): Promise<TicketRecord | null>;
  create(guildId: string, userId: string, channelId: string): Promise<TicketRecord>;
  claim(id: string, staffId: string): Promise<TicketRecord>;
  close(id: string, closedById: string): Promise<void>;
}

const pick = (c: TicketsConfig): TicketsConfig => ({
  categoryId: c.categoryId, staffRoleId: c.staffRoleId, panelChannelId: c.panelChannelId,
  panelMessage: c.panelMessage, perUserLimit: c.perUserLimit,
});

export class PrismaTicketRepository implements TicketRepository {
  async getConfig(guildId: string) {
    return pick(await getPrisma().ticketsConfig.upsert({ where: { guildId }, update: {}, create: { guildId } }));
  }
  async setConfig(guildId: string, patch: Partial<TicketsConfig>) {
    return pick(await getPrisma().ticketsConfig.upsert({
      where: { guildId }, update: patch, create: { guildId, ...patch },
    }));
  }
  async findOpenByUser(guildId: string, userId: string) {
    return getPrisma().ticket.findFirst({ where: { guildId, userId, status: "open" } });
  }
  async findByChannel(channelId: string) {
    return getPrisma().ticket.findUnique({ where: { channelId } });
  }
  async create(guildId: string, userId: string, channelId: string) {
    return getPrisma().ticket.create({ data: { guildId, userId, channelId } });
  }
  async claim(id: string, staffId: string) {
    return getPrisma().ticket.update({ where: { id }, data: { claimedById: staffId } });
  }
  async close(id: string, closedById: string) {
    await getPrisma().ticket.update({
      where: { id }, data: { status: "closed", closedById, closedAt: new Date() },
    });
  }
}
