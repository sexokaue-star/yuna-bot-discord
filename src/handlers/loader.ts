import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Collection } from 'discord.js';
import type { BotEvent, Command, ComponentHandler, KurovaClient } from '../structures/client.js';
import { logger } from '../utils/logger.js';

async function walk(dir: string): Promise<string[]> {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return []; }
  const files: string[] = [];
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) files.push(...await walk(p));
    else if (/\.(js|ts)$/.test(e.name) && !e.name.endsWith('.d.ts')) files.push(p);
  }
  return files.sort();
}

export async function loadModules<T>(dir: string): Promise<T[]> {
  const mods: T[] = [];
  for (const file of await walk(dir)) {
    const mod = await import(pathToFileURL(file).href);
    const value = (mod.default ?? mod) as T;
    if (value) mods.push(value);
  }
  return mods;
}

export async function loadCommands(client: KurovaClient, dir: string): Promise<number> {
  const commands = await loadModules<Command>(dir);
  for (const cmd of commands) {
    if (!cmd?.data?.name || typeof cmd.execute !== 'function') { logger.warn('Comando inválido ignorado.'); continue; }
    client.commands.set(cmd.data.name, cmd);
  }
  logger.info(`${client.commands.size} comando(s) carregado(s).`);
  return client.commands.size;
}

export async function loadComponents(client: KurovaClient, dir: string): Promise<number> {
  const handlers = await loadModules<ComponentHandler>(dir);
  for (const h of handlers) {
    if (!h?.prefix || typeof h.execute !== 'function') continue;
    client.components.set(h.prefix, h);
  }
  return client.components.size;
}

export async function loadEvents(client: KurovaClient, dir: string): Promise<number> {
  const events = await loadModules<BotEvent>(dir);
  let count = 0;
  for (const ev of events) {
    if (!ev?.name || typeof ev.execute !== 'function') continue;
    const run = (...args: any[]) => { void Promise.resolve(ev.execute(client, ...args)).catch((err) => logger.error(`Erro no evento ${ev.name}.`, err)); };
    if (ev.once) client.once(ev.name, run); else client.on(ev.name, run);
    count++;
  }
  logger.info(`${count} evento(s) carregado(s).`);
  return count;
}

export function findComponent(components: Collection<string, ComponentHandler>, customId: string): ComponentHandler | undefined {
  for (const [prefix, handler] of components) if (customId.startsWith(prefix)) return handler;
  return undefined;
}
