import type { LogsConfig, ModuleConfigRepository } from "../database/repositories/moduleConfigRepository.js";
import type { GuildConfigCache } from "./guildConfigCache.js";

export const LOG_EVENTS = [
  { id: "memberJoin", name: "Entrada de membro" },
  { id: "memberLeave", name: "Saída de membro" },
  { id: "messageDelete", name: "Mensagem apagada" },
  { id: "messageEdit", name: "Mensagem editada" },
  { id: "roleChange", name: "Cargos alterados" },
] as const;
export type LogEventId = (typeof LOG_EVENTS)[number]["id"];
export const LOG_EVENT_IDS = LOG_EVENTS.map((e) => e.id) as string[];
export function isLogEventId(v: string): v is LogEventId { return LOG_EVENT_IDS.includes(v); }

export class LogService {
  constructor(
    private readonly repo: ModuleConfigRepository,
    private readonly cache?: GuildConfigCache,
  ) {}
  getConfig(guildId: string) {
    const load = () => this.repo.getLogs(guildId);
    return this.cache ? this.cache.getOrLoad(guildId, "logs", load) : load();
  }
  private async write(guildId: string, patch: Partial<LogsConfig>): Promise<LogsConfig> {
    const updated = await this.repo.setLogs(guildId, patch);
    this.cache?.set(guildId, "logs", updated);
    return updated;
  }
  setChannel(guildId: string, channelId: string | null) { return this.write(guildId, { channelId }); }
  async toggleEvent(guildId: string, event: string): Promise<LogsConfig> {
    if (!isLogEventId(event)) throw new Error(`Evento de log desconhecido: ${event}`);
    const current = await this.getConfig(guildId);
    const events = current.events.includes(event)
      ? current.events.filter((e) => e !== event)
      : [...current.events, event];
    return this.write(guildId, { events });
  }
  /** Canal de destino se módulo ligado, canal definido e evento ativo; senão null. */
  destination(enabled: boolean, config: LogsConfig, event: LogEventId): string | null {
    if (!enabled || !config.channelId || !config.events.includes(event)) return null;
    return config.channelId;
  }
  format(title: string, lines: string[]): string {
    const body = lines.filter(Boolean).join("\n").slice(0, 1800);
    return `**${title}**\n${body}\n-# ${new Date().toISOString()}`;
  }
}
