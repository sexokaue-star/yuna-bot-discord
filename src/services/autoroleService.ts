import type { ModuleConfigRepository } from "../database/repositories/moduleConfigRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export interface AutoroleCheck { ok: boolean; reason?: string; }

/** Regras puras do autorole, testáveis sem Discord. */
export function checkAutorole(opts: {
  enabled: boolean; roleId: string | null; memberIsBot: boolean;
  botCanManageRoles: boolean; roleExists: boolean; roleManaged: boolean;
  botHighestRolePosition: number; rolePosition: number;
}): AutoroleCheck {
  if (!opts.enabled) return { ok: false, reason: "módulo desligado" };
  if (!opts.roleId) return { ok: false, reason: "nenhum cargo configurado" };
  if (opts.memberIsBot) return { ok: false, reason: "membro é bot" };
  if (!opts.botCanManageRoles) return { ok: false, reason: "bot sem permissão Gerenciar Cargos" };
  if (!opts.roleExists) return { ok: false, reason: "cargo configurado não existe mais" };
  if (opts.roleManaged) return { ok: false, reason: "cargo gerenciado por integração" };
  if (opts.botHighestRolePosition <= opts.rolePosition) return { ok: false, reason: "cargo acima ou igual ao cargo do bot na hierarquia" };
  return { ok: true };
}

export class AutoroleService {
  constructor(
    private readonly repo: ModuleConfigRepository,
    private readonly cache?: GuildConfigCache,
  ) {}
  getConfig(guildId: string) {
    const load = () => this.repo.getAutorole(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "autorole", load) : load();
  }
  async setRole(guildId: string, roleId: string | null) {
    const updated = await this.repo.setAutorole(guildId, roleId);
    this.cache?.set(guildId, "autorole", updated);
    return updated;
  }
}
