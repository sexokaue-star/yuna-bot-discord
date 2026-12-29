import type { GuildRepository, ModuleToggles } from "../database/repositories/guildRepository.js";
import type { ModuleId } from "../structures/types.js";
import { UserError } from "../utils/errors.js";
import type { GuildConfigCache } from "./guildConfigCache.js";
import { isModuleId } from "./moduleRegistry.js";

export class GuildService {
  constructor(
    private readonly repo: GuildRepository,
    private readonly cache?: GuildConfigCache,
  ) {}

  /**
   * Registra o servidor com configurações padrão (idempotente).
   * Com cache, registros repetidos dentro do TTL não tocam o banco;
   * ao (re)registrar de verdade, as seções cacheadas são invalidadas
   * para reler o estado real uma única vez.
   */
  async registerGuild(guildId: string, name: string): Promise<void> {
    if (this.cache?.isRegistered(guildId)) return;
    await this.repo.ensureGuild(guildId, name);
    this.cache?.invalidate(guildId);
    this.cache?.markRegistered(guildId);
  }

  async getToggles(guildId: string): Promise<ModuleToggles> {
    if (!this.cache) return this.repo.getModuleToggles(guildId);
    return this.cache.getOrLoad(guildId, "toggles", () => this.repo.getModuleToggles(guildId));
  }

  /** Alterna um módulo do servidor e devolve o estado atualizado. */
  async toggleModule(guildId: string, module: string): Promise<ModuleToggles> {
    if (!isModuleId(module)) throw new UserError(`Módulo desconhecido: ${module}`);
    const current = await this.getToggles(guildId);
    const updated = await this.repo.setModuleEnabled(guildId, module as ModuleId, !current[module as ModuleId]);
    this.cache?.set(guildId, "toggles", updated);
    return updated;
  }
}
