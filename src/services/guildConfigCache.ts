/**
 * Cache em memória das configurações por servidor.
 *
 * Objetivo: o bot quase nunca consultar o PostgreSQL em eventos do dia a
 * dia (entrada/saída de membro, logs, painel). Sem isso, o compute do
 * Neon nunca dorme e estoura o limite mensal de CU-hours do plano grátis.
 *
 * Regras:
 * - Chave isolada por guildId + seção: um servidor nunca lê o cache do outro.
 * - TTL longo (padrão 15 min): expiração é preguiçosa, na leitura.
 *   Nenhum polling/cron consulta o banco para "atualizar" o cache.
 * - Miss carrega uma única vez, mesmo com leituras concorrentes
 *   (dedupe de promessas em andamento).
 * - Erro de carregamento não fica em cache: a próxima leitura tenta de novo.
 * - Escrita pela camada de serviço atualiza/invalida a seção na hora,
 *   então o painel e os eventos veem o valor novo sem nova consulta.
 * - Valores são clonados ao entrar e ao sair: quem lê não altera o cache.
 */

export type ConfigSection = "toggles" | "welcome" | "goodbye" | "autorole" | "logs" | "moderation" | "suggestions" | "levels" | "tickets";

export const DEFAULT_CACHE_TTL_MS = 15 * 60_000;

interface Entry {
  value: unknown;
  expiresAt: number;
}

export class GuildConfigCache {
  private readonly entries = new Map<string, Entry>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly registered = new Map<string, number>();

  constructor(
    private readonly ttlMs: number = DEFAULT_CACHE_TTL_MS,
    private readonly now: () => number = Date.now,
  ) {}

  private key(guildId: string, section: ConfigSection): string {
    return `${guildId}:${section}`;
  }

  /** Lê do cache; em miss (ou expirado) carrega uma vez via `loader`. */
  async getOrLoad<T>(guildId: string, section: ConfigSection, loader: () => Promise<T>): Promise<T> {
    const key = this.key(guildId, section);
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      return structuredClone(hit.value) as T;
    }
    if (hit) this.entries.delete(key);

    const pending = this.inFlight.get(key);
    if (pending) return structuredClone(await pending) as T;

    const load = (async () => {
      const value = await loader();
      this.entries.set(key, { value: structuredClone(value), expiresAt: this.now() + this.ttlMs });
      return value;
    })();
    this.inFlight.set(key, load);
    try {
      return structuredClone(await load) as T;
    } finally {
      this.inFlight.delete(key);
    }
  }

  /** Grava valor já conhecido (write-through após escrita no banco). */
  set<T>(guildId: string, section: ConfigSection, value: T): void {
    this.entries.set(this.key(guildId, section), {
      value: structuredClone(value),
      expiresAt: this.now() + this.ttlMs,
    });
  }

  /** Invalida uma seção do servidor, ou todas se `section` for omitida. */
  invalidate(guildId: string, section?: ConfigSection): void {
    if (section) {
      this.entries.delete(this.key(guildId, section));
      return;
    }
    const prefix = `${guildId}:`;
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) this.entries.delete(key);
    }
  }

  clear(): void {
    this.entries.clear();
    this.registered.clear();
  }

  /**
   * Registro do servidor (ensureGuild) também é cacheado: sem isso cada
   * evento faria um upsert no banco. Dentro do TTL, registrar de novo é
   * no-op; ao expirar, o próximo registro revalida no banco.
   */
  isRegistered(guildId: string): boolean {
    const expiresAt = this.registered.get(guildId);
    if (expiresAt === undefined) return false;
    if (expiresAt <= this.now()) {
      this.registered.delete(guildId);
      return false;
    }
    return true;
  }

  markRegistered(guildId: string): void {
    this.registered.set(guildId, this.now() + this.ttlMs);
  }

  /** Quantidade de entradas vivas (testes/diagnóstico). */
  get size(): number {
    return this.entries.size;
  }
}

/** Instância única do processo, compartilhada por todos os serviços. */
export const guildConfigCache = new GuildConfigCache();
