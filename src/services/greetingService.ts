import type { GreetingConfig, ModuleConfigRepository } from "../database/repositories/moduleConfigRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export const DEFAULT_WELCOME = "Bem-vindo(a), {user}! Você é o membro nº {memberCount} do {server}.";
export const DEFAULT_GOODBYE = "{user} saiu do {server}. Agora somos {memberCount} membros.";

export interface GreetingContext { userMention: string; userName: string; serverName: string; memberCount: number; }

export function renderTemplate(template: string, ctx: GreetingContext): string {
  return template
    .replaceAll("{user}", ctx.userMention)
    .replaceAll("{username}", ctx.userName)
    .replaceAll("{server}", ctx.serverName)
    .replaceAll("{memberCount}", String(ctx.memberCount));
}

export class GreetingService {
  constructor(
    private readonly repo: ModuleConfigRepository,
    private readonly cache?: GuildConfigCache,
  ) {}
  async getConfig(kind: "welcome" | "goodbye", guildId: string): Promise<GreetingConfig> {
    const load = () => (kind === "welcome" ? this.repo.getWelcome(guildId) : this.repo.getGoodbye(guildId));
    return this.cache ? this.cache.getOrLoad(guildId, kind, load) : load();
  }
  private async write(kind: "welcome" | "goodbye", guildId: string, patch: Partial<GreetingConfig>) {
    const updated = kind === "welcome"
      ? await this.repo.setWelcome(guildId, patch)
      : await this.repo.setGoodbye(guildId, patch);
    this.cache?.set(guildId, kind, updated);
    return updated;
  }
  async setChannel(kind: "welcome" | "goodbye", guildId: string, channelId: string | null) {
    return this.write(kind, guildId, { channelId });
  }
  async setMessage(kind: "welcome" | "goodbye", guildId: string, message: string) {
    return this.write(kind, guildId, { message: message.trim().slice(0, 1000) });
  }
  /** Devolve a mensagem pronta, ou null se módulo desligado/sem canal. */
  buildMessage(kind: "welcome" | "goodbye", enabled: boolean, config: GreetingConfig, ctx: GreetingContext): { channelId: string; content: string } | null {
    if (!enabled || !config.channelId) return null;
    const template = config.message?.trim() || (kind === "welcome" ? DEFAULT_WELCOME : DEFAULT_GOODBYE);
    return { channelId: config.channelId, content: renderTemplate(template, ctx) };
  }
}
