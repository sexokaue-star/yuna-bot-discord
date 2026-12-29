import type { ModerationRepository } from "../database/repositories/moderationRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export interface PunishmentCheck { ok: boolean; reason?: string; }

/**
 * Regras puras de punição, testáveis sem Discord.
 * Hierarquia: quem pune precisa estar acima do alvo (dono do servidor
 * ignora a própria hierarquia) e o bot precisa estar acima do alvo.
 */
export function checkPunishment(opts: {
  actorId: string; targetId: string; botId: string; ownerId: string;
  actorHasPermission: boolean; botHasPermission: boolean;
  actorHighestRolePosition: number; targetHighestRolePosition: number;
  botHighestRolePosition: number;
  /** Alvo não é membro (ex.: unban): hierarquia não se aplica. */
  targetIsMember?: boolean;
}): PunishmentCheck {
  if (!opts.actorHasPermission) return { ok: false, reason: "Você não tem permissão para isso." };
  if (!opts.botHasPermission) return { ok: false, reason: "Eu não tenho permissão para isso neste servidor." };
  if (opts.targetId === opts.actorId) return { ok: false, reason: "Você não pode punir a si mesmo." };
  if (opts.targetId === opts.botId) return { ok: false, reason: "Não vou me punir." };
  if (opts.targetId === opts.ownerId) return { ok: false, reason: "O dono do servidor não pode ser punido." };
  if (opts.targetIsMember !== false) {
    if (opts.actorId !== opts.ownerId && opts.actorHighestRolePosition <= opts.targetHighestRolePosition) {
      return { ok: false, reason: "Seu cargo mais alto precisa estar acima do cargo dessa pessoa." };
    }
    if (opts.botHighestRolePosition <= opts.targetHighestRolePosition) {
      return { ok: false, reason: "Meu cargo precisa estar acima do cargo dessa pessoa. Suba meu cargo na hierarquia." };
    }
  }
  return { ok: true };
}

export const MAX_CLEAR = 100;
export const CLEAR_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

/** Separa mensagens apagáveis em massa (< 14 dias) das antigas demais. */
export function splitClearable<T extends { createdTimestamp: number }>(
  messages: T[], now: number,
): { clearable: T[]; tooOld: T[] } {
  const clearable: T[] = [];
  const tooOld: T[] = [];
  for (const m of messages) {
    (now - m.createdTimestamp < CLEAR_MAX_AGE_MS ? clearable : tooOld).push(m);
  }
  return { clearable, tooOld };
}

export const MAX_TIMEOUT_MINUTES = 28 * 24 * 60; // limite do Discord: 28 dias

export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) {
    const h = Math.floor(minutes / 60); const m = minutes % 60;
    return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
  }
  const d = Math.floor(minutes / (24 * 60)); const h = Math.floor((minutes % (24 * 60)) / 60);
  return h ? `${d}d ${h}h` : `${d}d`;
}

export class ModerationService {
  constructor(
    private readonly repo: ModerationRepository,
    private readonly cache?: GuildConfigCache,
  ) {}
  getConfig(guildId: string) {
    const load = () => this.repo.getConfig(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "moderation", load) : load();
  }
  async setModRole(guildId: string, modRoleId: string | null) {
    const updated = await this.repo.setModRole(guildId, modRoleId);
    this.cache?.set(guildId, "moderation", updated);
    return updated;
  }
  addWarn(guildId: string, userId: string, moderatorId: string, reason: string | null) {
    return this.repo.addWarn(guildId, userId, moderatorId, reason);
  }
  listWarns(guildId: string, userId: string, limit = 10) {
    return this.repo.listWarns(guildId, userId, limit);
  }
  countWarns(guildId: string, userId: string) {
    return this.repo.countWarns(guildId, userId);
  }
}
