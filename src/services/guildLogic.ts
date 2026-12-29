// Lógica pura dos módulos (testável sem Discord): moderação e mensagens.
import type { GuildConfig } from '../database/index.js';
import { PermissionFlagsBits } from 'discord.js';

/** Cargo automático nunca pode dar poder: sem admin/moderação/menção em massa. */
const DANGEROUS_ROLE_PERMS = PermissionFlagsBits.Administrator | PermissionFlagsBits.ManageGuild | PermissionFlagsBits.ManageRoles | PermissionFlagsBits.ManageChannels | PermissionFlagsBits.BanMembers | PermissionFlagsBits.KickMembers | PermissionFlagsBits.MentionEveryone | PermissionFlagsBits.ModerateMembers | PermissionFlagsBits.ManageMessages | PermissionFlagsBits.ManageWebhooks;
export const isSafeAutorole = (perms: bigint) => (perms & DANGEROUS_ROLE_PERMS) === 0n;

export function renderTemplate(template: string, vars: { usuario: string; servidor: string; membros?: number }) {
  return template
    .replaceAll('{usuario}', vars.usuario)
    .replaceAll('{servidor}', vars.servidor)
    .replaceAll('{membros}', String(vars.membros ?? ''));
}

const LINK_RE = /(https?:\/\/|www\.|discord\.gg\/|discord\.com\/invite\/)/i;

export type ModerationHit = 'link' | 'palavra' | 'spam' | null;

/** Decide se uma mensagem viola a moderação configurada (sem spam, que é por janela). */
export function checkMessage(cfg: GuildConfig, content: string): ModerationHit {
  if (!cfg.modules['moderacao']) return null;
  const text = content.toLowerCase();
  if (cfg.antiLink && LINK_RE.test(content)) return 'link';
  for (const word of cfg.blockedWords) {
    if (word && text.includes(word)) return 'palavra';
  }
  return null;
}

// Anti-spam: janela deslizante por usuário/servidor (em memória).
const spamWindow = new Map<string, number[]>();
export const SPAM_LIMIT = 5;
export const SPAM_WINDOW_MS = 5000;

export function isSpam(guildId: string, userId: string, now = Date.now()): boolean {
  const key = `${guildId}:${userId}`;
  const hits = (spamWindow.get(key) || []).filter((t) => now - t < SPAM_WINDOW_MS);
  hits.push(now);
  spamWindow.set(key, hits);
  if (spamWindow.size > 5000) spamWindow.clear();
  return hits.length > SPAM_LIMIT;
}
export function resetSpam() { spamWindow.clear(); }

// Cooldown de XP: 1 ganho por minuto por usuário/servidor.
const xpCooldown = new Map<string, number>();
export const XP_COOLDOWN_MS = 60000;
export function xpReady(guildId: string, userId: string, now = Date.now()): boolean {
  const key = `${guildId}:${userId}`;
  const last = xpCooldown.get(key);
  if (last !== undefined && now - last < XP_COOLDOWN_MS) return false;
  xpCooldown.set(key, now);
  if (xpCooldown.size > 5000) xpCooldown.clear();
  return true;
}

export const MOD_REASON_KEY = {
  link: 'mod.reason.link',
  palavra: 'mod.reason.palavra',
  spam: 'mod.reason.spam',
} as const;
