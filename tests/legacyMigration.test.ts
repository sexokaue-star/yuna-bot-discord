import { describe, expect, it } from "vitest";
import { boxOutcome, collectOutcome, cooldownRemaining, crimeOutcome, dailyMissions, petDecay, robOutcome, rouletteColor, sharePrice, spinRoulette } from "../src/services/legacyService.js";
import { loadCommands } from "../src/handlers/commandLoader.js";

const seq = (values: number[]) => { let i = 0; return () => values[i++ % values.length]!; };

describe("economia extra migrada", () => {
  it("crime: sucesso e multa com clamp", () => {
    expect(crimeOutcome(seq([0.1, 0.5]), 1000)).toEqual({ success: true, amount: 175, clamped: false });
    const fail = crimeOutcome(seq([0.9, 0.99]), 30);
    expect(fail.success).toBe(false); expect(fail.amount).toBe(30); expect(fail.clamped).toBe(true);
  });
  it("roubar: percentual com teto e multa", () => {
    const ok = robOutcome(seq([0.1, 1]), 0, 100000);
    expect(ok.success).toBe(true); expect(ok.amount).toBe(500);
    expect(robOutcome(seq([0.9]), 40, 1000)).toEqual({ success: false, amount: 40, clamped: true });
  });
  it("roleta: cores e pagamento", () => {
    expect(rouletteColor(0)).toBe("verde"); expect(rouletteColor(1)).toBe("vermelho"); expect(rouletteColor(2)).toBe("preto");
    const green = spinRoulette(() => 0, 100, "verde");
    expect(green).toMatchObject({ number: 0, won: true, payout: 1400, delta: 1300 });
  });
  it("coleta e caixa respeitam faixas", () => {
    const c = collectOutcome(seq([0.99, 0, 0.5]), "pescar");
    expect(c.rarity).toBe("Lendário"); expect(c.value).toBeGreaterThanOrEqual(500);
    const b = boxOutcome(seq([0, 0, 0]), "comum");
    expect(b.prize).toBe(50); expect(b.xp).toBe(5);
  });
  it("cooldown restante", () => {
    expect(cooldownRemaining(null, 1000)).toBe(0);
    expect(cooldownRemaining(new Date(0), 1000, 400)).toBe(600);
    expect(cooldownRemaining(new Date(0), 1000, 2000)).toBe(0);
  });
});

describe("sistemas migrados", () => {
  it("missões diárias determinísticas, 3 únicas", () => {
    const a = dailyMissions("123", "2026-12-23"); const b = dailyMissions("123", "2026-12-23");
    expect(a.map((m) => m.id)).toEqual(b.map((m) => m.id));
    expect(new Set(a.map((m) => m.id)).size).toBe(3);
  });
  it("preço da cota determinístico e dentro do clamp", () => {
    const p = sharePrice(Date.UTC(2026, 11, 23, 12));
    expect(p).toBe(sharePrice(Date.UTC(2026, 11, 23, 12)));
    expect(p).toBeGreaterThanOrEqual(5); expect(p).toBeLessThanOrEqual(2000);
  });
  it("pet decai sem passar de zero", () => {
    expect(petDecay(80, 80, 10)).toEqual({ hunger: 60, happiness: 65 });
    expect(petDecay(10, 10, 100)).toEqual({ hunger: 0, happiness: 0 });
  });
  it("todos os comandos do live existem na v2", () => {
    const names = new Set(loadCommands().keys());
    const live = ["apostar","caçar","caixa","crime","daily","depositar","extrato","investir","loja","mensal","minerar","pescar","roleta","roubar","sacar","saldo","semanal","solicitar","top","trabalhar","trabalhos","transferir","afk","ajuda","avatar","bio","casar","cla","divorciar","missoes","pd","perfil","pet","ping","rep","serverinfo","userinfo","antiraid","autorole","ban","cblock","clear","config","kick","lock","painel","tempban","ticket","unban","unlock","warn","leaderboard","rank","dono"];
    for (const name of live) expect(names.has(name), name).toBe(true);
  });
});
