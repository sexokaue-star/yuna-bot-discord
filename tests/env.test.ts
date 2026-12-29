import { describe, expect, it } from "vitest";
import { loadEnv } from "../src/config/env.js";

describe("loadEnv", () => {
  it("aceita ambiente completo", () => {
    const env = loadEnv({
      DISCORD_TOKEN: "x", CLIENT_ID: "1",
      DATABASE_URL: "postgresql://u:p@localhost:5432/kurova", OWNER_ID: "2",
    });
    expect(env.clientId).toBe("1");
  });
  it("falha listando o que falta", () => {
    expect(() => loadEnv({ DISCORD_TOKEN: "x" })).toThrow(/CLIENT_ID.*DATABASE_URL.*OWNER_ID/);
  });
  it("rejeita DATABASE_URL que não é PostgreSQL", () => {
    expect(() => loadEnv({
      DISCORD_TOKEN: "x", CLIENT_ID: "1", DATABASE_URL: "mysql://x", OWNER_ID: "2",
    })).toThrow(/PostgreSQL/);
  });
});
