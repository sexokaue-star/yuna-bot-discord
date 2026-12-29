import { describe, expect, it, vi } from "vitest";
import type { GuildRepository, ModuleToggles } from "../src/database/repositories/guildRepository.js";
import type { ModuleConfigRepository } from "../src/database/repositories/moduleConfigRepository.js";
import { AutoroleService } from "../src/services/autoroleService.js";
import { GreetingService } from "../src/services/greetingService.js";
import { GuildConfigCache } from "../src/services/guildConfigCache.js";
import { GuildService } from "../src/services/guildService.js";
import { LogService } from "../src/services/logService.js";
import { MODULE_IDS } from "../src/services/moduleRegistry.js";

describe("GuildConfigCache", () => {
  it("miss carrega uma vez, hit não chama o loader de novo", async () => {
    const cache = new GuildConfigCache(60_000);
    const loader = vi.fn(async () => ({ channelId: "c1" }));
    expect(await cache.getOrLoad("g1", "welcome", loader)).toEqual({ channelId: "c1" });
    expect(await cache.getOrLoad("g1", "welcome", loader)).toEqual({ channelId: "c1" });
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("misses concorrentes carregam uma única vez", async () => {
    const cache = new GuildConfigCache(60_000);
    let calls = 0;
    const loader = async () => { calls++; await new Promise((r) => setTimeout(r, 10)); return { v: calls }; };
    const [a, b, c] = await Promise.all([
      cache.getOrLoad("g1", "logs", loader),
      cache.getOrLoad("g1", "logs", loader),
      cache.getOrLoad("g1", "logs", loader),
    ]);
    expect(calls).toBe(1);
    expect(a).toEqual(b);
    expect(b).toEqual(c);
  });

  it("expira pelo TTL e recarrega na próxima leitura (sem polling)", async () => {
    let now = 1_000;
    const cache = new GuildConfigCache(5_000, () => now);
    const loader = vi.fn(async () => ({ at: now }));
    expect((await cache.getOrLoad("g1", "toggles", loader)).at).toBe(1_000);
    now = 5_999;
    expect((await cache.getOrLoad("g1", "toggles", loader)).at).toBe(1_000);
    now = 6_001;
    expect((await cache.getOrLoad("g1", "toggles", loader)).at).toBe(6_001);
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("invalidação por seção e por guild inteiro", async () => {
    const cache = new GuildConfigCache(60_000);
    const loader = vi.fn(async () => ({}));
    await cache.getOrLoad("g1", "welcome", loader);
    await cache.getOrLoad("g1", "logs", loader);
    await cache.getOrLoad("g2", "welcome", loader);
    cache.invalidate("g1", "welcome");
    await cache.getOrLoad("g1", "welcome", loader);
    await cache.getOrLoad("g1", "logs", loader); // hit
    expect(loader).toHaveBeenCalledTimes(4);
    cache.invalidate("g1");
    await cache.getOrLoad("g1", "logs", loader);
    await cache.getOrLoad("g2", "welcome", loader); // outro guild intacto
    expect(loader).toHaveBeenCalledTimes(5);
  });

  it("isolamento entre guilds: mesmo módulo, valores separados", async () => {
    const cache = new GuildConfigCache(60_000);
    cache.set("g1", "welcome", { channelId: "canal-g1" });
    cache.set("g2", "welcome", { channelId: "canal-g2" });
    const never = async (): Promise<{ channelId: string }> => { throw new Error("não deveria carregar"); };
    expect((await cache.getOrLoad("g1", "welcome", never)).channelId).toBe("canal-g1");
    expect((await cache.getOrLoad("g2", "welcome", never)).channelId).toBe("canal-g2");
  });

  it("erro do loader não fica em cache", async () => {
    const cache = new GuildConfigCache(60_000);
    const loader = vi.fn()
      .mockRejectedValueOnce(new Error("banco fora"))
      .mockResolvedValueOnce({ ok: true });
    await expect(cache.getOrLoad("g1", "logs", loader)).rejects.toThrow("banco fora");
    expect(await cache.getOrLoad("g1", "logs", loader)).toEqual({ ok: true });
    expect(loader).toHaveBeenCalledTimes(2);
  });

  it("mutação do valor lido não altera o cache", async () => {
    const cache = new GuildConfigCache(60_000);
    cache.set("g1", "logs", { channelId: "c", events: ["memberJoin"] });
    const read = await cache.getOrLoad("g1", "logs", async () => ({ channelId: null, events: [] as string[] }));
    read.events.push("messageDelete");
    const again = await cache.getOrLoad("g1", "logs", async () => ({ channelId: null, events: [] as string[] }));
    expect(again.events).toEqual(["memberJoin"]);
  });
});

/** Repositórios contadores: provam quantas vezes o "banco" foi tocado. */
function countingGuildRepo() {
  const toggles = Object.fromEntries(MODULE_IDS.map((id) => [id, false])) as ModuleToggles;
  const counts = { ensure: 0, getToggles: 0, setEnabled: 0 };
  const repo: GuildRepository = {
    async ensureGuild() { counts.ensure++; },
    async getModuleToggles() { counts.getToggles++; return { ...toggles }; },
    async setModuleEnabled(_g, module, enabled) {
      counts.setEnabled++; toggles[module] = enabled; return { ...toggles };
    },
  };
  return { repo, counts, toggles };
}

function countingModuleRepo() {
  const counts = { getWelcome: 0, getGoodbye: 0, getAutorole: 0, getLogs: 0 };
  const store = new Map<string, never>();
  const get = (k: string, fb: unknown) => (store.get(k) ?? fb) as never;
  const set = (k: string, v: unknown) => { store.set(k, v as never); return v as never; };
  const repo: ModuleConfigRepository = {
    getWelcome: async (g) => { counts.getWelcome++; return get(`w:${g}`, { channelId: null, message: null }); },
    setWelcome: async (g, p) => set(`w:${g}`, { ...(get(`w:${g}`, { channelId: null, message: null }) as object), ...p }),
    getGoodbye: async (g) => { counts.getGoodbye++; return get(`gb:${g}`, { channelId: null, message: null }); },
    setGoodbye: async (g, p) => set(`gb:${g}`, { ...(get(`gb:${g}`, { channelId: null, message: null }) as object), ...p }),
    getAutorole: async (g) => { counts.getAutorole++; return get(`a:${g}`, { roleId: null }); },
    setAutorole: async (g, roleId) => set(`a:${g}`, { roleId }),
    getLogs: async (g) => { counts.getLogs++; return get(`l:${g}`, { channelId: null, events: [] }); },
    setLogs: async (g, p) => set(`l:${g}`, { ...(get(`l:${g}`, { channelId: null, events: [] }) as object), ...p }),
  };
  return { repo, counts };
}

describe("serviços com cache", () => {
  it("getToggles repetido toca o banco uma vez; toggle escreve e atualiza o cache", async () => {
    const { repo, counts } = countingGuildRepo();
    const svc = new GuildService(repo, new GuildConfigCache(60_000));
    await svc.getToggles("g1");
    await svc.getToggles("g1");
    expect(counts.getToggles).toBe(1);
    const updated = await svc.toggleModule("g1", "welcome");
    expect(updated.welcome).toBe(true);
    expect(counts.setEnabled).toBe(1);
    // leitura após escrita vem do cache atualizado, sem nova consulta
    expect((await svc.getToggles("g1")).welcome).toBe(true);
    expect(counts.getToggles).toBe(1);
    // segundo toggle usa o estado cacheado e volta a desligar
    expect((await svc.toggleModule("g1", "welcome")).welcome).toBe(false);
    expect(counts.getToggles).toBe(1);
  });

  it("registerGuild repetido dentro do TTL não faz upsert de novo", async () => {
    const { repo, counts } = countingGuildRepo();
    const svc = new GuildService(repo, new GuildConfigCache(60_000));
    await svc.registerGuild("g1", "Servidor");
    await svc.registerGuild("g1", "Servidor");
    await svc.registerGuild("g2", "Outro");
    expect(counts.ensure).toBe(2);
  });

  it("welcome/goodbye: leitura cacheada, escrita reflete sem reler o banco, guilds isolados", async () => {
    const { repo, counts } = countingModuleRepo();
    const svc = new GreetingService(repo, new GuildConfigCache(60_000));
    await svc.getConfig("welcome", "g1");
    await svc.getConfig("welcome", "g1");
    expect(counts.getWelcome).toBe(1);
    await svc.setChannel("welcome", "g1", "canal1");
    expect((await svc.getConfig("welcome", "g1")).channelId).toBe("canal1");
    expect(counts.getWelcome).toBe(1);
    await svc.setMessage("goodbye", "g1", "tchau {user}");
    expect((await svc.getConfig("goodbye", "g1")).message).toBe("tchau {user}");
    expect(counts.getGoodbye).toBe(0);
    expect((await svc.getConfig("welcome", "g2")).channelId).toBeNull();
    expect(counts.getWelcome).toBe(2);
  });

  it("autorole e logs: escrita atualiza cache; toggleEvent lê do cache", async () => {
    const { repo, counts } = countingModuleRepo();
    const cache = new GuildConfigCache(60_000);
    const autorole = new AutoroleService(repo, cache);
    const logs = new LogService(repo, cache);
    await autorole.setRole("g1", "cargo1");
    expect((await autorole.getConfig("g1")).roleId).toBe("cargo1");
    expect(counts.getAutorole).toBe(0);
    await logs.setChannel("g1", "canal-log");
    const cfg = await logs.toggleEvent("g1", "memberJoin");
    expect(cfg).toEqual({ channelId: "canal-log", events: ["memberJoin"] });
    expect(counts.getLogs).toBe(0);
    expect((await logs.getConfig("g1")).events).toEqual(["memberJoin"]);
    expect((await logs.getConfig("g2")).channelId).toBeNull();
    expect(counts.getLogs).toBe(1);
  });

  it("sem cache, comportamento antigo preservado (consulta sempre)", async () => {
    const { repo, counts } = countingGuildRepo();
    const svc = new GuildService(repo);
    await svc.getToggles("g1");
    await svc.getToggles("g1");
    await svc.registerGuild("g1", "S");
    await svc.registerGuild("g1", "S");
    expect(counts.getToggles).toBe(2);
    expect(counts.ensure).toBe(2);
  });
});
