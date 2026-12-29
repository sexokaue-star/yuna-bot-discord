import { describe, expect, it } from "vitest";
import type { GuildRepository, ModuleToggles } from "../src/database/repositories/guildRepository.js";
import { GuildService } from "../src/services/guildService.js";
import { MODULE_IDS } from "../src/services/moduleRegistry.js";

function fakeRepo(): GuildRepository & { toggles: ModuleToggles; ensured: string[] } {
  const toggles = Object.fromEntries(MODULE_IDS.map((id) => [id, false])) as ModuleToggles;
  return {
    toggles,
    ensured: [],
    async ensureGuild(guildId) { this.ensured.push(guildId); },
    async getModuleToggles() { return { ...this.toggles }; },
    async setModuleEnabled(_guildId, module, enabled) {
      this.toggles[module] = enabled;
      return { ...this.toggles };
    },
  };
}

describe("GuildService", () => {
  it("registra o servidor no repositório", async () => {
    const repo = fakeRepo();
    await new GuildService(repo).registerGuild("123", "Servidor");
    expect(repo.ensured).toEqual(["123"]);
  });
  it("alterna módulo desligado para ligado e de volta", async () => {
    const service = new GuildService(fakeRepo());
    expect((await service.toggleModule("123", "levels")).levels).toBe(true);
    expect((await service.toggleModule("123", "levels")).levels).toBe(false);
  });
  it("rejeita módulo desconhecido sem tocar no repositório", async () => {
    const repo = fakeRepo();
    await expect(new GuildService(repo).toggleModule("123", "inexistente")).rejects.toThrow(/desconhecido/);
  });
});
