import type { ModuleId } from "../../structures/types.js";
import { getPrisma } from "../prisma.js";

export type ModuleToggles = Record<ModuleId, boolean>;

export interface GuildRepository {
  /** Cria o servidor e todas as configurações padrão, se ainda não existirem. */
  ensureGuild(guildId: string, name: string): Promise<void>;
  getModuleToggles(guildId: string): Promise<ModuleToggles>;
  setModuleEnabled(guildId: string, module: ModuleId, enabled: boolean): Promise<ModuleToggles>;
}

export class PrismaGuildRepository implements GuildRepository {
  async ensureGuild(guildId: string, name: string): Promise<void> {
    const db = getPrisma();
    await db.guild.upsert({
      where: { id: guildId },
      update: { name },
      create: {
        id: guildId,
        name,
        config: { create: {} },
        welcome: { create: {} },
        goodbye: { create: {} },
        logs: { create: {} },
        tickets: { create: {} },
        autorole: { create: {} },
        levels: { create: {} },
        economy: { create: {} },
        suggestions: { create: {} },
        moderation: { create: {} },
      },
    });
  }

  async getModuleToggles(guildId: string): Promise<ModuleToggles> {
    const config = await getPrisma().guildConfig.findUniqueOrThrow({ where: { guildId } });
    const { guildId: _ignored, ...toggles } = config;
    return toggles;
  }

  async setModuleEnabled(guildId: string, module: ModuleId, enabled: boolean): Promise<ModuleToggles> {
    await getPrisma().guildConfig.update({
      where: { guildId },
      data: { [module]: enabled },
    });
    return this.getModuleToggles(guildId);
  }
}
