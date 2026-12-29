/**
 * MIGRAÇÃO JSON -> PostgreSQL (Kurova atual -> Kurova v2)
 * =======================================================
 * STATUS: PLANO/ESQUELETO. NÃO foi executado contra dados reais.
 * Padrão é DRY-RUN: só lê os JSON e imprime o que migraria.
 * Para aplicar de verdade (fase futura, com aprovação do dono):
 *   DATABASE_URL=... npx tsx scripts/migrate-json-to-postgres.ts --apply --confirm=I_UNDERSTAND
 * Sem as duas flags, nada é escrito em banco nenhum.
 *
 * Mapeamento (formatos atuais em discord-bot/src/data):
 * - config.json   { [guildId]: { despedidas:{enabled,channelId,message},
 *                   cargosAuto:{enabled,roleIds[]}, ... } }
 *                 -> Guild + GuildConfig(goodbye,autorole) + GoodbyeConfig + AutoroleConfig(primeiro roleId)
 * - levels.json   { [guildId]: { [userId]: {xp,nivel,totalXp,mensagens} } }
 *                 -> GuildMember(guildId,userId,xp,level,totalXp,messages)
 * - economia.json { [userId]: {coins,bank,...} } -> User(id,coins,bank)
 * Arquivos ausentes/vazios são pulados com aviso. Idempotente via upsert.
 */
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm=I_UNDERSTAND");
const dataDir = process.env.KUROVA_DATA_DIR ?? join(process.cwd(), "..", "discord-bot", "src", "data");

function readJson(name: string): Record<string, unknown> {
  const path = join(dataDir, name);
  if (!existsSync(path)) { console.warn(`[dry-run] ${name} não encontrado em ${path}; pulando.`); return {}; }
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
}

async function main(): Promise<void> {
  const config = readJson("config.json");
  const levels = readJson("levels.json");
  const economia = readJson("economia.json");
  const guildIds = new Set([...Object.keys(config), ...Object.keys(levels)]);
  console.log(`Servidores a migrar: ${guildIds.size}`);
  console.log(`Usuários de economia a migrar: ${Object.keys(economia).length}`);
  for (const [userId, raw] of Object.entries(economia)) {
    const e = raw as Record<string, number>;
    console.log(`- user ${userId}: moedas=${e.moedas ?? e.coins ?? 0} banco=${e.banco ?? e.bank ?? 0}`);
  }
  for (const guildId of guildIds) {
    const members = (levels[guildId] as Record<string, unknown> | undefined) ?? {};
    console.log(`- guild ${guildId}: ${Object.keys(members).length} membros com XP, config=${guildId in config ? "sim" : "não"}`);
  }
  if (!apply || !confirmed) {
    console.log("[dry-run] Nada foi escrito. Use --apply --confirm=I_UNDERSTAND apenas com aprovação e banco de destino conferido.");
    return;
  }
  // Aplicação real: importar Prisma aqui dentro para o dry-run não exigir banco.
  const { getPrisma } = await import("../src/database/prisma.js");
  const db = getPrisma();
  for (const guildId of guildIds) {
    const cfg = (config[guildId] ?? {}) as Record<string, Record<string, unknown>>;
    const despedidas = cfg.despedidas ?? {};
    const cargosAuto = cfg.cargosAuto ?? {};
    await db.guild.upsert({
      where: { id: guildId }, update: {},
      create: {
        id: guildId, name: guildId,
        config: { create: { goodbye: Boolean(despedidas.enabled), autorole: Boolean(cargosAuto.enabled) } },
        goodbye: { create: { channelId: (despedidas.channelId as string) ?? null, message: (despedidas.message as string) ?? null } },
        autorole: { create: { roleId: ((cargosAuto.roleIds as string[] | undefined)?.[0]) ?? null } },
      },
    });
    const members = (levels[guildId] ?? {}) as Record<string, Record<string, number>>;
    for (const [userId, m] of Object.entries(members)) {
      await db.guildMember.upsert({
        where: { guildId_userId: { guildId, userId } },
        update: { xp: m.xp ?? 0, level: m.nivel ?? 0, totalXp: m.totalXp ?? 0, messages: m.mensagens ?? 0 },
        create: { guildId, userId, xp: m.xp ?? 0, level: m.nivel ?? 0, totalXp: m.totalXp ?? 0, messages: m.mensagens ?? 0 },
      });
    }
  }
  for (const [userId, raw] of Object.entries(economia)) {
    const e = raw as Record<string, number>;
    // Live usa moedas/banco; aceita coins/bank como fallback.
    const coins = e.moedas ?? e.coins ?? 0;
    const bank = e.banco ?? e.bank ?? 0;
    await db.user.upsert({
      where: { id: userId },
      update: { coins, bank },
      create: { id: userId, coins, bank },
    });
  }
  console.log("Migração aplicada.");
}

await main();
