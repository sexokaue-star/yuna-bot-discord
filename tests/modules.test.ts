import { describe, expect, it } from "vitest";
import type { ModuleConfigRepository } from "../src/database/repositories/moduleConfigRepository.js";
import { AutoroleService, checkAutorole } from "../src/services/autoroleService.js";
import { GreetingService, renderTemplate } from "../src/services/greetingService.js";
import { LogService } from "../src/services/logService.js";

/** Repositório em memória que imita a persistência por guildId. */
function fakeRepo(): ModuleConfigRepository & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  const get = (k: string, fallback: unknown) => (store.get(k) ?? fallback) as never;
  const set = (k: string, v: unknown) => { store.set(k, v); return v as never; };
  return {
    store,
    getWelcome: async (g) => get(`w:${g}`, { channelId: null, message: null }),
    setWelcome: async (g, p) => set(`w:${g}`, { ...(await get(`w:${g}`, { channelId: null, message: null }) as object), ...p }),
    getGoodbye: async (g) => get(`gb:${g}`, { channelId: null, message: null }),
    setGoodbye: async (g, p) => set(`gb:${g}`, { ...(await get(`gb:${g}`, { channelId: null, message: null }) as object), ...p }),
    getAutorole: async (g) => get(`a:${g}`, { roleId: null }),
    setAutorole: async (g, roleId) => set(`a:${g}`, { roleId }),
    getLogs: async (g) => get(`l:${g}`, { channelId: null, events: [] }),
    setLogs: async (g, p) => set(`l:${g}`, { ...(await get(`l:${g}`, { channelId: null, events: [] }) as object), ...p }),
  };
}

describe("boas-vindas/despedidas", () => {
  it("renderiza placeholders", () => {
    expect(renderTemplate("Oi {user}, bem-vindo ao {server}! Somos {memberCount}.",
      { userMention: "<@1>", userName: "vitor", serverName: "Kurova", memberCount: 42 }))
      .toBe("Oi <@1>, bem-vindo ao Kurova! Somos 42.");
  });
  it("respeita módulo desligado e canal ausente", () => {
    const svc = new GreetingService(fakeRepo());
    const ctx = { userMention: "<@1>", userName: "v", serverName: "S", memberCount: 1 };
    expect(svc.buildMessage("welcome", false, { channelId: "c", message: null }, ctx)).toBeNull();
    expect(svc.buildMessage("welcome", true, { channelId: null, message: null }, ctx)).toBeNull();
    expect(svc.buildMessage("goodbye", true, { channelId: "c", message: null }, ctx)?.channelId).toBe("c");
  });
  it("persiste canal/mensagem isolado por servidor", async () => {
    const svc = new GreetingService(fakeRepo());
    await svc.setChannel("welcome", "g1", "canal1");
    await svc.setMessage("welcome", "g1", "  Olá {user}  ");
    expect(await svc.getConfig("welcome", "g1")).toEqual({ channelId: "canal1", message: "Olá {user}" });
    expect(await svc.getConfig("welcome", "g2")).toEqual({ channelId: null, message: null });
  });
});

describe("autorole", () => {
  const base = { enabled: true, roleId: "r", memberIsBot: false, botCanManageRoles: true,
    roleExists: true, roleManaged: false, botHighestRolePosition: 10, rolePosition: 2 };
  it("aceita quando tudo certo", () => expect(checkAutorole(base).ok).toBe(true));
  it("bloqueia hierarquia, permissão, bot e módulo desligado", () => {
    expect(checkAutorole({ ...base, rolePosition: 10 }).ok).toBe(false);
    expect(checkAutorole({ ...base, botCanManageRoles: false }).ok).toBe(false);
    expect(checkAutorole({ ...base, memberIsBot: true }).ok).toBe(false);
    expect(checkAutorole({ ...base, enabled: false }).ok).toBe(false);
    expect(checkAutorole({ ...base, roleManaged: true }).ok).toBe(false);
  });
  it("persiste cargo por servidor", async () => {
    const svc = new AutoroleService(fakeRepo());
    await svc.setRole("g1", "cargo1");
    expect((await svc.getConfig("g1")).roleId).toBe("cargo1");
    expect((await svc.getConfig("g2")).roleId).toBeNull();
  });
});

describe("logs", () => {
  it("alterna eventos e persiste", async () => {
    const svc = new LogService(fakeRepo());
    await svc.setChannel("g1", "canal-log");
    let cfg = await svc.toggleEvent("g1", "memberJoin");
    expect(cfg.events).toEqual(["memberJoin"]);
    cfg = await svc.toggleEvent("g1", "memberJoin");
    expect(cfg.events).toEqual([]);
    await expect(svc.toggleEvent("g1", "eventoInventado")).rejects.toThrow();
  });
  it("destino só com módulo ligado, canal e evento ativo", () => {
    const svc = new LogService(fakeRepo());
    const cfg = { channelId: "c", events: ["messageDelete"] };
    expect(svc.destination(true, cfg, "messageDelete")).toBe("c");
    expect(svc.destination(false, cfg, "messageDelete")).toBeNull();
    expect(svc.destination(true, cfg, "messageEdit")).toBeNull();
    expect(svc.destination(true, { channelId: null, events: ["messageDelete"] }, "messageDelete")).toBeNull();
  });
});
