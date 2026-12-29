import { describe, expect, it, vi } from "vitest";
import { ComponentRouter, parseCustomId } from "../src/handlers/componentRouter.js";

describe("parseCustomId", () => {
  it("separa prefixo e parâmetros", () => {
    expect(parseCustomId("config:toggle:levels")).toEqual({
      prefix: "config", parts: ["toggle", "levels"],
    });
  });
  it("customId sem parâmetros", () => {
    expect(parseCustomId("config")).toEqual({ prefix: "config", parts: [] });
  });
});

describe("ComponentRouter", () => {
  it("roteia pelo prefixo e ignora prefixo desconhecido", async () => {
    const execute = vi.fn(async () => undefined);
    const router = new ComponentRouter();
    router.register({ prefix: "config", execute });
    const known = { customId: "config:hub" } as never;
    const unknown = { customId: "outro:hub" } as never;
    expect(await router.route(known)).toBe(true);
    expect(execute).toHaveBeenCalledWith(known, ["hub"]);
    expect(await router.route(unknown)).toBe(false);
  });
  it("rejeita prefixo duplicado", () => {
    const router = new ComponentRouter();
    const handler = { prefix: "config", execute: async () => undefined };
    router.register(handler);
    expect(() => router.register(handler)).toThrow(/duplicado/);
  });
});
