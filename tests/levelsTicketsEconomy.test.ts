import { describe, expect, it } from "vitest";
import type {
  ClaimField, EconomyRepository, Wallet,
} from "../src/database/repositories/economyRepository.js";
import type {
  LevelsConfig, LevelsRepository, MemberXp,
} from "../src/database/repositories/levelsRepository.js";
import type {
  TicketRecord, TicketRepository, TicketsConfig,
} from "../src/database/repositories/ticketRepository.js";
import { EconomyService, formatRemaining } from "../src/services/economyService.js";
import {
  LevelService, checkLevelRole, levelFromTotalXp, xpForLevel,
} from "../src/services/levelService.js";
import {
  TicketService, canClaimTicket, canCloseTicket, formatTranscript, ticketChannelName,
} from "../src/services/ticketService.js";
import { UserError } from "../src/utils/errors.js";

describe("níveis: curva de XP", () => {
  it("XP total por nível é 100 * L²", () => {
    expect(xpForLevel(0)).toBe(0);
    expect(xpForLevel(1)).toBe(100);
    expect(xpForLevel(2)).toBe(400);
    expect(xpForLevel(5)).toBe(2500);
    expect(xpForLevel(10)).toBe(10000);
  });
  it("nível a partir do XP total", () => {
    expect(levelFromTotalXp(0)).toBe(0);
    expect(levelFromTotalXp(99)).toBe(0);
    expect(levelFromTotalXp(100)).toBe(1);
    expect(levelFromTotalXp(399)).toBe(1);
    expect(levelFromTotalXp(400)).toBe(2);
    expect(levelFromTotalXp(10000)).toBe(10);
  });
});

function fakeLevelsRepo() {
  const members = new Map<string, MemberXp & { guildId: string }>();
  const configs = new Map<string, LevelsConfig>();
  const roles = new Map<string, { level: number; roleId: string }[]>();
  let writes = 0;
  const repo: LevelsRepository = {
    getConfig: async (g) => configs.get(g) ?? { xpPerMessage: 15, cooldownSeconds: 60, announceChannelId: null },
    setConfig: async (g, patch) => {
      const next = { ...(await repo.getConfig(g)), ...patch };
      configs.set(g, next); return next;
    },
    addXp: async (guildId, userId, amount) => {
      writes++;
      const key = `${guildId}:${userId}`;
      const m = members.get(key) ?? { guildId, userId, xp: 0, level: 0, totalXp: 0, messages: 0 };
      m.totalXp += amount; m.messages += 1;
      members.set(key, m);
      return { ...m };
    },
    setLevel: async (guildId, userId, level, xp) => {
      const m = members.get(`${guildId}:${userId}`)!;
      m.level = level; m.xp = xp;
    },
    getMember: async (g, u) => members.get(`${g}:${u}`) ?? null,
    rankPosition: async (g, totalXp) =>
      [...members.values()].filter((m) => m.guildId === g && m.totalXp > totalXp).length + 1,
    top: async (g, limit) => [...members.values()]
      .filter((m) => m.guildId === g && m.totalXp > 0)
      .sort((a, b) => b.totalXp - a.totalXp).slice(0, limit),
    listLevelRoles: async (g) => [...(roles.get(g) ?? [])].sort((a, b) => a.level - b.level),
    setLevelRole: async (g, level, roleId) => {
      const list = (roles.get(g) ?? []).filter((r) => r.level !== level);
      list.push({ level, roleId }); roles.set(g, list);
    },
    removeLevelRole: async (g, level) => {
      const list = roles.get(g) ?? [];
      const next = list.filter((r) => r.level !== level);
      roles.set(g, next);
      return next.length !== list.length;
    },
  };
  return { repo, writes: () => writes };
}

describe("níveis: concessão, cooldown e ranking", () => {
  it("cooldown bloqueia sem escrever no banco; depois libera", async () => {
    const { repo, writes } = fakeLevelsRepo();
    let now = 1_000_000;
    const svc = new LevelService(repo, undefined, () => now, () => 0);
    const config = await svc.getConfig("g1");
    const first = await svc.awardMessageXp("g1", "u1", config);
    expect(first).toMatchObject({ granted: true, amount: 15, totalXp: 15, leveledUp: false });
    const second = await svc.awardMessageXp("g1", "u1", config);
    expect(second.granted).toBe(false);
    expect(writes()).toBe(1);
    now += 60_000;
    const third = await svc.awardMessageXp("g1", "u1", config);
    expect(third).toMatchObject({ granted: true, totalXp: 30 });
    // Cooldown é por servidor: outro servidor concede na hora.
    expect((await svc.awardMessageXp("g2", "u1", config)).granted).toBe(true);
  });
  it("sobe de nível e rank/top isolam por servidor", async () => {
    const { repo } = fakeLevelsRepo();
    let now = 0;
    const svc = new LevelService(repo, undefined, () => now, () => 0.99);
    const config = { xpPerMessage: 90, cooldownSeconds: 60, announceChannelId: null };
    await svc.awardMessageXp("g1", "u1", config); // 90+10=100 -> nível 1
    now += 60_000;
    const up = await svc.awardMessageXp("g1", "u2", config);
    expect(up).toMatchObject({ granted: true, level: 1, leveledUp: true });
    const rank = await svc.rank("g1", "u1");
    expect(rank).toMatchObject({ level: 1, totalXp: 100, xpInLevel: 0, xpForNextLevel: 300 });
    expect((await svc.top("g1")).map((m) => m.userId)).toHaveLength(2);
    expect(await svc.top("g2")).toHaveLength(0);
    expect((await svc.rank("g2", "u1")).totalXp).toBe(0);
  });
  it("cargos por nível: CRUD e merecidos", async () => {
    const { repo } = fakeLevelsRepo();
    const svc = new LevelService(repo);
    await svc.setLevelRole("g1", 5, "cargo5");
    await svc.setLevelRole("g1", 2, "cargo2");
    await svc.setLevelRole("g1", 5, "cargo5b");
    expect(await svc.listLevelRoles("g1")).toEqual([
      { level: 2, roleId: "cargo2" }, { level: 5, roleId: "cargo5b" },
    ]);
    expect((await svc.rolesEarned("g1", 3)).map((r) => r.roleId)).toEqual(["cargo2"]);
    expect((await svc.rolesEarned("g1", 9)).map((r) => r.roleId)).toEqual(["cargo2", "cargo5b"]);
    expect(await svc.removeLevelRole("g1", 2)).toBe(true);
    expect(await svc.removeLevelRole("g1", 2)).toBe(false);
    expect(await svc.listLevelRoles("g2")).toEqual([]);
  });
  it("checagem de hierarquia do cargo de nível", () => {
    const base = {
      roleExists: true, roleManaged: false, botCanManageRoles: true,
      botHighestRolePosition: 10, rolePosition: 5, memberHasRole: false,
    };
    expect(checkLevelRole(base).ok).toBe(true);
    expect(checkLevelRole({ ...base, rolePosition: 10 }).ok).toBe(false);
    expect(checkLevelRole({ ...base, roleManaged: true }).ok).toBe(false);
    expect(checkLevelRole({ ...base, botCanManageRoles: false }).ok).toBe(false);
    expect(checkLevelRole({ ...base, memberHasRole: true }).ok).toBe(false);
  });
});

function fakeTicketRepo(): TicketRepository {
  const tickets: TicketRecord[] = [];
  const configs = new Map<string, TicketsConfig>();
  let seq = 0;
  return {
    getConfig: async (g) => configs.get(g) ?? {
      categoryId: null, staffRoleId: null, panelChannelId: null, panelMessage: null, perUserLimit: 1,
    },
    setConfig: async (g, patch) => {
      const next = { ...(await fakeTicketRepoConfig(configs, g)), ...patch };
      configs.set(g, next); return next;
    },
    findOpenByUser: async (g, u) => tickets.find((t) => t.guildId === g && t.userId === u && t.status === "open") ?? null,
    findByChannel: async (c) => tickets.find((t) => t.channelId === c) ?? null,
    create: async (guildId, userId, channelId) => {
      const t: TicketRecord = {
        id: `t${++seq}`, guildId, userId, channelId, status: "open", claimedById: null, createdAt: new Date(),
      };
      tickets.push(t); return t;
    },
    claim: async (id, staffId) => {
      const t = tickets.find((x) => x.id === id)!;
      t.claimedById = staffId; return t;
    },
    close: async (id) => { tickets.find((x) => x.id === id)!.status = "closed"; },
  };
}
async function fakeTicketRepoConfig(configs: Map<string, TicketsConfig>, g: string): Promise<TicketsConfig> {
  return configs.get(g) ?? {
    categoryId: null, staffRoleId: null, panelChannelId: null, panelMessage: null, perUserLimit: 1,
  };
}

describe("tickets: um aberto por usuário e permissões", () => {
  it("bloqueia segundo ticket aberto no mesmo servidor, libera após fechar", async () => {
    const svc = new TicketService(fakeTicketRepo());
    await svc.assertCanOpen("g1", "u1");
    await svc.create("g1", "u1", "canal1");
    await expect(svc.assertCanOpen("g1", "u1")).rejects.toBeInstanceOf(UserError);
    await svc.assertCanOpen("g2", "u1"); // outro servidor, ok
    await svc.assertCanOpen("g1", "u2"); // outro usuário, ok
    await svc.close("canal1", { userId: "u1", isAdmin: false, hasStaffRole: false });
    await svc.assertCanOpen("g1", "u1");
  });
  it("fechar: autor, suporte ou admin; assumir: só equipe", async () => {
    const svc = new TicketService(fakeTicketRepo());
    await svc.create("g1", "u1", "canal1");
    const stranger = { userId: "u9", isAdmin: false, hasStaffRole: false };
    const staff = { userId: "mod", isAdmin: false, hasStaffRole: true };
    await expect(svc.close("canal1", stranger)).rejects.toBeInstanceOf(UserError);
    await expect(svc.claim("canal1", { userId: "u1", isAdmin: false, hasStaffRole: false }))
      .rejects.toBeInstanceOf(UserError);
    const claimed = await svc.claim("canal1", staff);
    expect(claimed.claimedById).toBe("mod");
    await expect(svc.claim("canal1", staff)).rejects.toBeInstanceOf(UserError);
    const closed = await svc.close("canal1", staff);
    expect(closed.status).toBe("closed");
    await expect(svc.close("canal1", staff)).rejects.toBeInstanceOf(UserError);
  });
  it("regras puras, nome de canal e transcript", () => {
    const open = { userId: "u1", status: "open" };
    expect(canCloseTicket(open, { userId: "u1", isAdmin: false, hasStaffRole: false })).toBe(true);
    expect(canCloseTicket({ ...open, status: "closed" }, { userId: "u1", isAdmin: true, hasStaffRole: true })).toBe(false);
    expect(canClaimTicket(open, { userId: "u1", isAdmin: false, hasStaffRole: false })).toBe(false);
    expect(ticketChannelName("Vitor Kauê!!")).toBe("ticket-vitor-kaue");
    expect(ticketChannelName("!!!")).toBe("ticket-membro");
    const text = formatTranscript({
      guildName: "Servidor", closedById: "mod",
      ticket: { id: "t1", userId: "u1", createdAt: new Date("2026-12-23T10:00:00Z") },
      messages: [{ authorTag: "u1#1", authorId: "u1", createdAt: new Date("2026-12-23T10:01:00Z"), content: "ajuda" }],
    });
    expect(text).toContain("Ticket t1 — Servidor");
    expect(text).toContain("ajuda");
  });
});

function fakeEconomyRepo(): EconomyRepository {
  const wallets = new Map<string, Wallet>();
  const get = (id: string): Wallet => {
    if (!wallets.has(id)) {
      wallets.set(id, {
        id, coins: 0, bank: 0, lastDailyAt: null, lastWeeklyAt: null, lastMonthlyAt: null, lastWorkAt: null,
      });
    }
    return wallets.get(id)!;
  };
  return {
    getWallet: async (id) => ({ ...get(id) }),
    claim: async (id, field: ClaimField, amount, cutoff, now) => {
      const w = get(id);
      const last = w[field];
      if (last && last > cutoff) return null;
      w.coins += amount; w[field] = now;
      return { ...w };
    },
    deposit: async (id, amount) => {
      const w = get(id);
      if (w.coins < amount) throw new UserError("Você não tem moedas suficientes na carteira.");
      w.coins -= amount; w.bank += amount;
      return { ...w };
    },
    withdraw: async (id, amount) => {
      const w = get(id);
      if (w.bank < amount) throw new UserError("Você não tem moedas suficientes no banco.");
      w.bank -= amount; w.coins += amount;
      return { ...w };
    },
    transfer: async (fromId, toId, amount) => {
      const from = get(fromId); const to = get(toId);
      if (from.coins < amount) throw new UserError("Você não tem moedas suficientes na carteira.");
      from.coins -= amount; to.coins += amount;
      return { from: { ...from }, to: { ...to } };
    },
    getDailyAmount: async () => 200,
  };
}

describe("economia: cooldowns, banco e transferência", () => {
  it("diário credita uma vez e bloqueia no cooldown com tempo restante", async () => {
    let now = 1_000_000_000;
    const svc = new EconomyService(fakeEconomyRepo(), () => now, () => 0);
    const first = await svc.claim("daily", "u1", 200);
    expect(first.wallet.coins).toBe(200);
    await expect(svc.claim("daily", "u1", 200)).rejects.toThrow(/Tenta de novo em 1d/);
    now += 24 * 60 * 60_000;
    expect((await svc.claim("daily", "u1", 200)).wallet.coins).toBe(400);
    // Semanal é independente do diário.
    expect((await svc.claim("weekly", "u1", 700)).wallet.coins).toBe(1100);
  });
  it("trabalhar paga dentro da faixa e respeita 1h", async () => {
    let now = 0;
    const svc = new EconomyService(fakeEconomyRepo(), () => now, () => 0.999);
    const r = await svc.work("u1");
    expect(r.amount).toBe(200);
    await expect(svc.work("u1")).rejects.toBeInstanceOf(UserError);
    now += 60 * 60_000;
    expect((await svc.work("u1")).amount).toBe(200);
  });
  it("depositar/sacar, inclusive tudo (0) e saldo insuficiente", async () => {
    const svc = new EconomyService(fakeEconomyRepo(), () => 0, () => 0);
    await svc.claim("monthly", "u1", 3000);
    expect((await svc.deposit("u1", 1000)).wallet).toMatchObject({ coins: 2000, bank: 1000 });
    await expect(svc.deposit("u1", 9999)).rejects.toBeInstanceOf(UserError);
    expect((await svc.deposit("u1", 0)).wallet).toMatchObject({ coins: 0, bank: 3000 });
    await expect(svc.deposit("u1", 0)).rejects.toBeInstanceOf(UserError);
    expect((await svc.withdraw("u1", 500)).wallet).toMatchObject({ coins: 500, bank: 2500 });
    await expect(svc.withdraw("u1", 9999)).rejects.toBeInstanceOf(UserError);
  });
  it("transferência move saldo, bloqueia insuficiente e auto-pagamento", async () => {
    const svc = new EconomyService(fakeEconomyRepo(), () => 0, () => 0);
    await svc.claim("weekly", "u1", 700);
    const { from, to } = await svc.transfer("u1", "u2", 250);
    expect(from.coins).toBe(450);
    expect(to.coins).toBe(250);
    await expect(svc.transfer("u1", "u2", 9999)).rejects.toBeInstanceOf(UserError);
    expect((await svc.wallet("u1")).coins).toBe(450); // nada mudou
    expect((await svc.wallet("u2")).coins).toBe(250);
    await expect(svc.transfer("u1", "u1", 10)).rejects.toBeInstanceOf(UserError);
    await expect(svc.transfer("u1", "u2", 0)).rejects.toBeInstanceOf(UserError);
    await expect(svc.transfer("u1", "u2", -5)).rejects.toBeInstanceOf(UserError);
  });
  it("formata tempo restante", () => {
    expect(formatRemaining(30_000)).toBe("30s");
    expect(formatRemaining(42 * 60_000)).toBe("42min");
    expect(formatRemaining(5 * 60 * 60_000 + 12 * 60_000)).toBe("5h 12min");
    expect(formatRemaining(3 * 24 * 60 * 60_000 + 4 * 60 * 60_000)).toBe("3d 4h");
  });
});
