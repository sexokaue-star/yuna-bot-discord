import type { SuggestionRepository, VoteCounts } from "../database/repositories/suggestionRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export type VoteAction = "added" | "switched" | "removed";

/**
 * Regra pura do voto: um voto por usuário.
 * Votar de novo no mesmo lado remove o voto; votar no outro lado troca.
 */
export function decideVote(current: number | null, next: number): { action: VoteAction; value: number | null } {
  if (next !== 1 && next !== -1) throw new Error(`Voto inválido: ${next}`);
  if (current === next) return { action: "removed", value: null };
  if (current === null) return { action: "added", value: next };
  return { action: "switched", value: next };
}

export class SuggestionService {
  constructor(
    private readonly repo: SuggestionRepository,
    private readonly cache?: GuildConfigCache,
  ) {}
  getConfig(guildId: string) {
    const load = () => this.repo.getConfig(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "suggestions", load) : load();
  }
  async setChannel(guildId: string, channelId: string | null) {
    const updated = await this.repo.setChannel(guildId, channelId);
    this.cache?.set(guildId, "suggestions", updated);
    return updated;
  }
  create(guildId: string, authorId: string, content: string, channelId: string) {
    return this.repo.create(guildId, authorId, content.trim().slice(0, 1000), channelId);
  }
  setMessageId(id: string, messageId: string) { return this.repo.setMessageId(id, messageId); }
  getById(id: string) { return this.repo.getById(id); }
  counts(id: string): Promise<VoteCounts> { return this.repo.counts(id); }

  /** Aplica o voto e devolve ação + contagem atualizada. */
  async vote(suggestionId: string, userId: string, next: number): Promise<{ action: VoteAction; counts: VoteCounts }> {
    const current = await this.repo.getVote(suggestionId, userId);
    const { action, value } = decideVote(current, next);
    if (value === null) await this.repo.removeVote(suggestionId, userId);
    else await this.repo.setVote(suggestionId, userId, value);
    return { action, counts: await this.repo.counts(suggestionId) };
  }
}
