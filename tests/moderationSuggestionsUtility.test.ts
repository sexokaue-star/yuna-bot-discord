import { describe, expect, it } from "vitest";
import type { ModerationRepository, WarnRecord } from "../src/database/repositories/moderationRepository.js";
import type { SuggestionRepository, SuggestionRecord } from "../src/database/repositories/suggestionRepository.js";
import { loadCommands } from "../src/handlers/commandLoader.js";
import { buildHelpText, COMMAND_CATALOG } from "../src/services/helpCatalog.js";
import {
  checkPunishment, formatDuration, splitClearable, ModerationService, CLEAR_MAX_AGE_MS,
} from "../src/services/moderationService.js";
import { decideVote, SuggestionService } from "../src/services/suggestionService.js";
import { formatServerInfo, formatUserInfo } from "../src/services/utilityService.js";
import type { ModuleToggles } from "../src/database/repositories/guildRepository.js";

describe("moderação: checagens de punição", () => {
  const base = {
    actorId: "mod", targetId: "alvo", botId: "bot", ownerId: "dono",
    actorHasPermission: true, botHasPermission: true,
    actorHighestRolePosition: 10, targetHighestRolePosition: 5, botHighestRolePosition: 20,
  };
  it("aceita quando permissão e hierarquia estão certas", () => {
    expect(checkPunishment(base).ok).toBe(true);
  });
  it("bloqueia sem permissão do usuário ou do bot", () => {
    expect(checkPunishment({ ...base, actorHasPermission: false }).ok).toBe(false);
    expect(checkPunishment({ ...base, botHasPermission: false }).ok).toBe(false);
  });
  it("bloqueia punir a si mesmo, o bot e o dono", () => {
    expect(checkPunishment({ ...base, targetId: "mod" }).ok).toBe(false);
    expect(checkPunishment({ ...base, targetId: "bot" }).ok).toBe(false);
    expect(checkPunishment({ ...base, targetId: "dono" }).ok).toBe(false);
  });
  it("bloqueia hierarquia do moderador e do bot", () => {
    expect(checkPunishment({ ...base, actorHighestRolePosition: 5 }).ok).toBe(false);
    expect(checkPunishment({ ...base, botHighestRolePosition: 5 }).ok).toBe(false);
  });
  it("dono ignora a própria hierarquia, mas não a do bot", () => {
    expect(checkPunishment({ ...base, actorId: "dono", actorHighestRolePosition: 0 }).ok).toBe(true);
    expect(checkPunishment({ ...base, actorId: "dono", actorHighestRolePosition: 0, botHighestRolePosition: 5 }).ok).toBe(false);
  });
  it("unban (não-membro) ignora hierarquia", () => {
    expect(checkPunishment({ ...base, targetIsMember: false, actorHighestRolePosition: 0, botHighestRolePosition: 0 }).ok).toBe(true);
  });
});

describe("moderação: clear e duração", () => {
  it("separa mensagens com 14+ dias", () => {
    const now = 1_000_000_000_000;
    const msgs = [
      { createdTimestamp: now - 1000 },
      { createdTimestamp: now - CLEAR_MAX_AGE_MS - 1 },
      { createdTimestamp: now - CLEAR_MAX_AGE_MS + 1000 },
    ];
    const { clearable, tooOld } = splitClearable(msgs, now);
    expect(clearable).toHaveLength(2);
    expect(tooOld).toHaveLength(1);
  });
  it("formata duração", () => {
    expect(formatDuration(30)).toBe("30 min");
    expect(formatDuration(90)).toBe("1h30");
    expect(formatDuration(120)).toBe("2h");
    expect(formatDuration(60 * 24 * 2)).toBe("2d");
    expect(formatDuration(60 * 26)).toBe("1d 2h");
  });
});

function fakeModerationRepo(): ModerationRepository {
  const warns: (WarnRecord & { guildId: string })[] = [];
  const configs = new Map<string, { modRoleId: string | null }>();
  return {
    getConfig: async (g) => configs.get(g) ?? { modRoleId: null },
    setModRole: async (g, modRoleId) => { configs.set(g, { modRoleId }); return { modRoleId }; },
    addWarn: async (guildId, userId, moderatorId, reason) => {
      const w = { id: `w${warns.length}`, guildId, userId, moderatorId, reason, createdAt: new Date() };
      warns.push(w); return w;
    },
    listWarns: async (g, u, limit) => warns.filter((w) => w.guildId === g && w.userId === u).slice(-limit).reverse(),
    countWarns: async (g, u) => warns.filter((w) => w.guildId === g && w.userId === u).length,
  };
}

describe("moderação: avisos isolados por servidor", () => {
  it("histórico e contagem não vazam entre servidores", async () => {
    const svc = new ModerationService(fakeModerationRepo());
    await svc.addWarn("g1", "u1", "mod", "spam");
    await svc.addWarn("g1", "u1", "mod", "flood");
    await svc.addWarn("g2", "u1", "mod", "outro servidor");
    expect(await svc.countWarns("g1", "u1")).toBe(2);
    expect(await svc.countWarns("g2", "u1")).toBe(1);
    expect((await svc.listWarns("g1", "u1")).map((w) => w.reason)).toEqual(["flood", "spam"]);
    await svc.setModRole("g1", "cargo-mod");
    expect((await svc.getConfig("g1")).modRoleId).toBe("cargo-mod");
    expect((await svc.getConfig("g2")).modRoleId).toBeNull();
  });
});

describe("sugestões: regra do voto", () => {
  it("adiciona, troca e remove", () => {
    expect(decideVote(null, 1)).toEqual({ action: "added", value: 1 });
    expect(decideVote(1, -1)).toEqual({ action: "switched", value: -1 });
    expect(decideVote(-1, -1)).toEqual({ action: "removed", value: null });
    expect(() => decideVote(null, 2)).toThrow();
  });
});

function fakeSuggestionRepo(): SuggestionRepository {
  const suggestions = new Map<string, SuggestionRecord>();
  const votes = new Map<string, number>();
  const configs = new Map<string, { channelId: string | null }>();
  let seq = 0;
  return {
    getConfig: async (g) => configs.get(g) ?? { channelId: null },
    setChannel: async (g, channelId) => { configs.set(g, { channelId }); return { channelId }; },
    create: async (guildId, authorId, content, channelId) => {
      const s = { id: `s${++seq}`, guildId, authorId, content, channelId, messageId: null, createdAt: new Date() };
      suggestions.set(s.id, s); return s;
    },
    setMessageId: async (id, messageId) => { suggestions.get(id)!.messageId = messageId; },
    getById: async (id) => suggestions.get(id) ?? null,
    getVote: async (sid, uid) => votes.get(`${sid}:${uid}`) ?? null,
    setVote: async (sid, uid, value) => { votes.set(`${sid}:${uid}`, value); },
    removeVote: async (sid, uid) => { votes.delete(`${sid}:${uid}`); },
    counts: async (sid) => {
      let up = 0, down = 0;
      for (const [k, v] of votes) if (k.startsWith(`${sid}:`)) v === 1 ? up++ : down++;
      return { up, down };
    },
  };
}

describe("sugestões: voto único por usuário", () => {
  it("um voto por pessoa, troca não duplica, repetir remove", async () => {
    const svc = new SuggestionService(fakeSuggestionRepo());
    const s = await svc.create("g1", "autor", "  canal de memes  ", "canal");
    expect(s.content).toBe("canal de memes");
    expect((await svc.vote(s.id, "u1", 1)).counts).toEqual({ up: 1, down: 0 });
    expect((await svc.vote(s.id, "u2", 1)).counts).toEqual({ up: 2, down: 0 });
    const switched = await svc.vote(s.id, "u1", -1);
    expect(switched.action).toBe("switched");
    expect(switched.counts).toEqual({ up: 1, down: 1 });
    const removed = await svc.vote(s.id, "u1", -1);
    expect(removed.action).toBe("removed");
    expect(removed.counts).toEqual({ up: 1, down: 0 });
  });
});

describe("utilidades: formatação sem inventar dados", () => {
  it("userinfo sem entrada/cargos quando não é membro", () => {
    const text = formatUserInfo({
      username: "vitor", id: "123", isBot: false, createdAt: new Date(1700000000000),
    });
    expect(text).toContain("vitor");
    expect(text).not.toContain("Entrou no servidor");
    expect(text).not.toContain("Cargos");
  });
  it("userinfo completo de membro", () => {
    const text = formatUserInfo({
      username: "vitor", id: "123", isBot: false, createdAt: new Date(1700000000000),
      joinedAt: new Date(1710000000000), nickname: "Vitinho",
      highestRoleName: "Membro", roleNames: ["Membro", "Ativo"],
    });
    expect(text).toContain("Entrou no servidor");
    expect(text).toContain("Vitinho");
    expect(text).toContain("Cargos (2): Membro, Ativo");
  });
  it("serverinfo", () => {
    const text = formatServerInfo({
      name: "Kurova Suporte", id: "9", ownerId: "1", createdAt: new Date(1700000000000),
      memberCount: 42, channelCount: 10, roleCount: 5, boostLevel: 2, boostCount: 7,
    });
    expect(text).toContain("Membros: 42");
    expect(text).toContain("nível 2 (7 boosts)");
  });
});

describe("ajuda e catálogo", () => {
  const toggles = (patch: Partial<ModuleToggles>): ModuleToggles => ({
    moderation: true, welcome: false, goodbye: false, logs: false, tickets: false,
    autorole: false, levels: false, economy: true, utility: true, suggestions: false, ...patch,
  });
  it("respeita toggles: módulo desligado some da ajuda", () => {
    const off = buildHelpText(toggles({}));
    expect(off).toContain("/ban");
    expect(off).not.toContain("/sugerir");
    const on = buildHelpText(toggles({ suggestions: true, moderation: false }));
    expect(on).toContain("/sugerir");
    expect(on).not.toContain("/ban");
  });
  it("na DM mostra só utilidades", () => {
    const dm = buildHelpText(null);
    expect(dm).toContain("/ping");
    expect(dm).not.toContain("/ban");
  });
  it("catálogo espelha os comandos registrados", () => {
    const registered = [...loadCommands().keys()].filter((n) => n !== "dono").sort(); // /dono é oculto, fora do /ajuda
    const catalog = COMMAND_CATALOG.map((c) => c.name).sort();
    expect(catalog).toEqual(registered);
  });
});
