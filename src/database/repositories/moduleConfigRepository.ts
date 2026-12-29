import { getPrisma } from "../prisma.js";

export interface GreetingConfig { channelId: string | null; message: string | null; }
export interface AutoroleConfig { roleId: string | null; }
export interface LogsConfig { channelId: string | null; events: string[]; }

export interface ModuleConfigRepository {
  getWelcome(guildId: string): Promise<GreetingConfig>;
  setWelcome(guildId: string, patch: Partial<GreetingConfig>): Promise<GreetingConfig>;
  getGoodbye(guildId: string): Promise<GreetingConfig>;
  setGoodbye(guildId: string, patch: Partial<GreetingConfig>): Promise<GreetingConfig>;
  getAutorole(guildId: string): Promise<AutoroleConfig>;
  setAutorole(guildId: string, roleId: string | null): Promise<AutoroleConfig>;
  getLogs(guildId: string): Promise<LogsConfig>;
  setLogs(guildId: string, patch: Partial<LogsConfig>): Promise<LogsConfig>;
}

export class PrismaModuleConfigRepository implements ModuleConfigRepository {
  async getWelcome(guildId: string) {
    const c = await getPrisma().welcomeConfig.upsert({ where: { guildId }, update: {}, create: { guildId } });
    return { channelId: c.channelId, message: c.message };
  }
  async setWelcome(guildId: string, patch: Partial<GreetingConfig>) {
    const c = await getPrisma().welcomeConfig.upsert({ where: { guildId }, update: patch, create: { guildId, ...patch } });
    return { channelId: c.channelId, message: c.message };
  }
  async getGoodbye(guildId: string) {
    const c = await getPrisma().goodbyeConfig.upsert({ where: { guildId }, update: {}, create: { guildId } });
    return { channelId: c.channelId, message: c.message };
  }
  async setGoodbye(guildId: string, patch: Partial<GreetingConfig>) {
    const c = await getPrisma().goodbyeConfig.upsert({ where: { guildId }, update: patch, create: { guildId, ...patch } });
    return { channelId: c.channelId, message: c.message };
  }
  async getAutorole(guildId: string) {
    const c = await getPrisma().autoroleConfig.upsert({ where: { guildId }, update: {}, create: { guildId } });
    return { roleId: c.roleId };
  }
  async setAutorole(guildId: string, roleId: string | null) {
    const c = await getPrisma().autoroleConfig.upsert({ where: { guildId }, update: { roleId }, create: { guildId, roleId } });
    return { roleId: c.roleId };
  }
  async getLogs(guildId: string) {
    const c = await getPrisma().logsConfig.upsert({ where: { guildId }, update: {}, create: { guildId } });
    return { channelId: c.channelId, events: c.events };
  }
  async setLogs(guildId: string, patch: Partial<LogsConfig>) {
    const c = await getPrisma().logsConfig.upsert({ where: { guildId }, update: patch, create: { guildId, ...patch } });
    return { channelId: c.channelId, events: c.events };
  }
}
