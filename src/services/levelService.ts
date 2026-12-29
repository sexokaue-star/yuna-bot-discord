import type {
  LevelsConfig, LevelsRepository, MemberXp,
} from "../database/repositories/levelsRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

/**
 * Curva de nível: XP total para atingir o nível L é 100 * L².
 * Nível 1 = 100, 2 = 400, 3 = 900, 5 = 2.500, 10 = 10.000.
 * Com o padrão (15–25 XP por mensagem, cooldown de 60s), o nível 5
 * leva umas 2h de conversa ativa; o 10, umas 8h.
 */
export const xpForLevel = (level: number): number => 100 * level * level;
export const levelFromTotalXp = (totalXp: number): number =>
  Math.floor(Math.sqrt(Math.max(0, totalXp) / 100));

export interface RankInfo {
  level: number; totalXp: number; xpInLevel: number;
  xpForNextLevel: number; position: number; messages: number;
}
export interface AwardResult {
  granted: boolean; amount: number; totalXp: number;
  previousLevel: number; level: number; leveledUp: boolean;
}

/** Checagem pura antes de entregar cargo de nível (hierarquia do bot). */
export function checkLevelRole(input: {
  roleExists: boolean; roleManaged: boolean; botCanManageRoles: boolean;
  botHighestRolePosition: number; rolePosition: number; memberHasRole: boolean;
}): { ok: boolean; reason?: string } {
  if (!input.roleExists) return { ok: false, reason: "cargo não existe mais" };
  if (input.roleManaged) return { ok: false, reason: "cargo gerenciado por integração" };
  if (!input.botCanManageRoles) return { ok: false, reason: "bot sem permissão de gerenciar cargos" };
  if (input.botHighestRolePosition <= input.rolePosition) {
    return { ok: false, reason: "cargo acima ou igual ao cargo do bot" };
  }
  if (input.memberHasRole) return { ok: false, reason: "membro já tem o cargo" };
  return { ok: true };
}

export class LevelService {
  /** Cooldown em memória: mensagem em cooldown não toca o banco. */
  private readonly lastAwardAt = new Map<string, number>();

  constructor(
    private readonly repo: LevelsRepository,
    private readonly cache?: GuildConfigCache,
    private readonly now: () => number = Date.now,
    private readonly random: () => number = Math.random,
  ) {}

  getConfig(guildId: string): Promise<LevelsConfig> {
    const load = () => this.repo.getConfig(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "levels", load) : load();
  }
  async setConfig(guildId: string, patch: Partial<LevelsConfig>): Promise<LevelsConfig> {
    const updated = await this.repo.setConfig(guildId, patch);
    this.cache?.set(guildId, "levels", updated);
    return updated;
  }

  /**
   * Concede XP por mensagem. Ganho = xpPerMessage + 0..10 aleatório
   * (padrão 15–25). Dentro do cooldown devolve granted=false sem
   * nenhuma escrita no banco.
   */
  async awardMessageXp(guildId: string, userId: string, config: LevelsConfig): Promise<AwardResult> {
    const key = `${guildId}:${userId}`;
    const now = this.now();
    const last = this.lastAwardAt.get(key);
    if (last !== undefined && now - last < config.cooldownSeconds * 1000) {
      return { granted: false, amount: 0, totalXp: 0, previousLevel: 0, level: 0, leveledUp: false };
    }
    this.lastAwardAt.set(key, now);
    const amount = config.xpPerMessage + Math.floor(this.random() * 11);
    const member = await this.repo.addXp(guildId, userId, amount);
    const previousLevel = member.level;
    const level = levelFromTotalXp(member.totalXp);
    const xpInLevel = member.totalXp - xpForLevel(level);
    if (level !== previousLevel || member.xp !== xpInLevel) {
      await this.repo.setLevel(guildId, userId, level, xpInLevel);
    }
    return {
      granted: true, amount, totalXp: member.totalXp,
      previousLevel, level, leveledUp: level > previousLevel,
    };
  }

  async rank(guildId: string, userId: string): Promise<RankInfo> {
    const member: MemberXp = (await this.repo.getMember(guildId, userId))
      ?? { userId, xp: 0, level: 0, totalXp: 0, messages: 0 };
    const level = levelFromTotalXp(member.totalXp);
    return {
      level,
      totalXp: member.totalXp,
      xpInLevel: member.totalXp - xpForLevel(level),
      xpForNextLevel: xpForLevel(level + 1) - xpForLevel(level),
      position: await this.repo.rankPosition(guildId, member.totalXp),
      messages: member.messages,
    };
  }

  top(guildId: string, limit = 10): Promise<MemberXp[]> {
    return this.repo.top(guildId, Math.min(Math.max(limit, 1), 25));
  }
  listLevelRoles(guildId: string) { return this.repo.listLevelRoles(guildId); }
  setLevelRole(guildId: string, level: number, roleId: string) {
    return this.repo.setLevelRole(guildId, level, roleId);
  }
  removeLevelRole(guildId: string, level: number) { return this.repo.removeLevelRole(guildId, level); }

  /** Cargos de nível que o membro já deveria ter (nível atual ou abaixo). */
  async rolesEarned(guildId: string, level: number): Promise<{ level: number; roleId: string }[]> {
    const roles = await this.repo.listLevelRoles(guildId);
    return roles.filter((r) => r.level <= level);
  }
}
