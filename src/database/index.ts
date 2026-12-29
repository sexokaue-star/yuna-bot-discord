import pg from 'pg';
import { logger } from '../utils/logger.js';

export const MODULES = ['economia', 'niveis', 'moderacao', 'boas-vindas', 'tickets', 'sugestoes', 'utilidades'] as const;
export const COMMANDS = ['ajuda', 'ping', 'avatar', 'banner', 'userinfo'] as const;
export type CommandName = typeof COMMANDS[number];

export interface GuildConfig {
  guildId: string;
  modules: Record<string, boolean>;
  prefix: string;
  language: string;
  logChannelId: string | null;
  welcomeChannelId: string | null;
  welcomeMessage: string | null;
  goodbyeChannelId: string | null;
  goodbyeMessage: string | null;
  autoroleId: string | null;
  antiSpam: boolean;
  antiLink: boolean;
  blockedWords: string[];
  xpPerMessage: number;
  levelUpChannelId: string | null;
  commandToggles: Record<string, boolean>;
}

export function defaultConfig(guildId: string): GuildConfig {
  return {
    guildId,
    modules: Object.fromEntries(MODULES.map((m) => [m, true])),
    prefix: '!',
    language: 'pt-BR',
    logChannelId: null,
    welcomeChannelId: null,
    welcomeMessage: null,
    goodbyeChannelId: null,
    goodbyeMessage: null,
    autoroleId: null,
    antiSpam: false,
    antiLink: false,
    blockedWords: [],
    xpPerMessage: 15,
    levelUpChannelId: null,
    commandToggles: Object.fromEntries(COMMANDS.map((c) => [c, true])),
  };
}

let pool: pg.Pool | null = null;
const cache = new Map<string, { at: number; cfg: GuildConfig }>();

export function initDatabase(url?: string) {
  if (url && !pool) pool = new pg.Pool({ connectionString: url, ssl: { rejectUnauthorized: true }, max: 3 });
  return pool;
}
export function hasDatabase() { return !!pool; }

export async function ensureSchema() {
  if (!pool) return false;
  await pool.query(`CREATE TABLE IF NOT EXISTS guild_configs(
    guild_id TEXT PRIMARY KEY, modules JSONB NOT NULL DEFAULT '{}',
    welcome_channel_id TEXT, welcome_message TEXT,
    goodbye_channel_id TEXT, goodbye_message TEXT, autorole_id TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`ALTER TABLE guild_configs
    ADD COLUMN IF NOT EXISTS prefix TEXT NOT NULL DEFAULT '!',
    ADD COLUMN IF NOT EXISTS language TEXT NOT NULL DEFAULT 'pt-BR',
    ADD COLUMN IF NOT EXISTS log_channel_id TEXT,
    ADD COLUMN IF NOT EXISTS anti_spam BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS anti_link BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS blocked_words JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS xp_per_message INTEGER NOT NULL DEFAULT 15,
    ADD COLUMN IF NOT EXISTS level_up_channel_id TEXT,
    ADD COLUMN IF NOT EXISTS command_toggles JSONB NOT NULL DEFAULT '{}'`);
  await pool.query(`CREATE TABLE IF NOT EXISTS user_xp(
    guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
    username TEXT, xp BIGINT NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 0, messages BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (guild_id, user_id))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS profile_views(
    user_id TEXT PRIMARY KEY, views BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS web_sessions(
    id_hash TEXT PRIMARY KEY, data JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL)`);
  logger.info('Banco pronto: guild_configs, user_xp, profile_views, web_sessions.');
  return true;
}

function rowToCfg(r: any): GuildConfig {
  const d = defaultConfig(r.guild_id);
  return {
    ...d,
    modules: { ...d.modules, ...(r.modules || {}) },
    prefix: validatePrefix(r.prefix) || d.prefix,
    language: r.language === 'en-US' || r.language === 'es-ES' ? r.language : d.language,
    logChannelId: r.log_channel_id ?? null,
    welcomeChannelId: r.welcome_channel_id ?? null,
    welcomeMessage: r.welcome_message ?? null,
    goodbyeChannelId: r.goodbye_channel_id ?? null,
    goodbyeMessage: r.goodbye_message ?? null,
    autoroleId: r.autorole_id ?? null,
    antiSpam: !!r.anti_spam,
    antiLink: !!r.anti_link,
    blockedWords: Array.isArray(r.blocked_words) ? r.blocked_words : [],
    xpPerMessage: Number(r.xp_per_message ?? d.xpPerMessage),
    levelUpChannelId: r.level_up_channel_id ?? null,
    commandToggles: { ...d.commandToggles, ...(r.command_toggles || {}) },
  };
}

export async function getGuildConfig(guildId: string): Promise<GuildConfig> {
  const hit = cache.get(guildId);
  if (hit && Date.now() - hit.at < 30000) return hit.cfg;
  let cfg = defaultConfig(guildId);
  if (pool) {
    const { rows } = await pool.query('SELECT * FROM guild_configs WHERE guild_id=$1', [guildId]);
    if (rows[0]) cfg = rowToCfg(rows[0]);
  }
  cache.set(guildId, { at: Date.now(), cfg });
  return cfg;
}

export async function saveGuildConfig(cfgIn: GuildConfig): Promise<GuildConfig> {
  const cfg = sanitizeConfig(cfgIn.guildId, cfgIn);
  if (pool) {
    await pool.query(
      `INSERT INTO guild_configs(guild_id,modules,welcome_channel_id,welcome_message,goodbye_channel_id,goodbye_message,autorole_id,
        prefix,language,log_channel_id,anti_spam,anti_link,blocked_words,xp_per_message,level_up_channel_id,command_toggles,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,now())
       ON CONFLICT(guild_id) DO UPDATE SET modules=$2,welcome_channel_id=$3,welcome_message=$4,goodbye_channel_id=$5,
        goodbye_message=$6,autorole_id=$7,prefix=$8,language=$9,log_channel_id=$10,anti_spam=$11,anti_link=$12,
        blocked_words=$13,xp_per_message=$14,level_up_channel_id=$15,command_toggles=$16,updated_at=now()`,
      [cfg.guildId, JSON.stringify(cfg.modules), cfg.welcomeChannelId, cfg.welcomeMessage, cfg.goodbyeChannelId,
       cfg.goodbyeMessage, cfg.autoroleId, cfg.prefix, cfg.language, cfg.logChannelId, cfg.antiSpam, cfg.antiLink,
       JSON.stringify(cfg.blockedWords), cfg.xpPerMessage, cfg.levelUpChannelId, JSON.stringify(cfg.commandToggles)]);
  }
  cache.set(cfg.guildId, { at: Date.now(), cfg });
  return cfg;
}

/** Prefixo válido: 1 a 5 caracteres, sem espaços. Retorna null se inválido. */
export function validatePrefix(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  if (v.length < 1 || v.length > 5 || /\s/.test(v)) return null;
  return v;
}

export function sanitizeConfig(guildId: string, input: any): GuildConfig {
  const d = defaultConfig(guildId);
  const s = (v: any, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
  const id = (v: any) => (typeof v === 'string' && /^\d{5,25}$/.test(v.trim()) ? v.trim() : null);
  const wordsRaw = Array.isArray(input?.blockedWords)
    ? input.blockedWords
    : typeof input?.blockedWords === 'string' ? input.blockedWords.split(/[\n,]/) : [];
  const blockedWords: string[] = [...new Set<string>(wordsRaw.map((w: any) => String(w).trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 100);
  const xp = Number(input?.xpPerMessage);
  return {
    guildId,
    modules: Object.fromEntries(MODULES.map((m) => [m, input?.modules?.[m] !== false])),
    prefix: validatePrefix(input?.prefix) || d.prefix,
    language: input?.language === 'en-US' || input?.language === 'es-ES' ? input.language : 'pt-BR',
    logChannelId: id(input?.logChannelId),
    welcomeChannelId: id(input?.welcomeChannelId),
    welcomeMessage: s(input?.welcomeMessage, 500),
    goodbyeChannelId: id(input?.goodbyeChannelId),
    goodbyeMessage: s(input?.goodbyeMessage, 500),
    autoroleId: id(input?.autoroleId),
    antiSpam: input?.antiSpam === true,
    antiLink: input?.antiLink === true,
    blockedWords,
    xpPerMessage: Number.isFinite(xp) ? Math.min(100, Math.max(1, Math.round(xp))) : d.xpPerMessage,
    levelUpChannelId: id(input?.levelUpChannelId),
    commandToggles: Object.fromEntries(COMMANDS.map((c) => [c, input?.commandToggles?.[c] !== false])),
  };
}

export function xpForLevel(level: number) { return 50 * level * (level + 1); }
export function levelForXp(xp: number) {
  let level = 0;
  while (xpForLevel(level + 1) <= xp) level++;
  return level;
}

export interface XpResult { xp: number; level: number; leveledUp: boolean }
export async function addXp(guildId: string, userId: string, username: string, amount: number): Promise<XpResult | null> {
  if (!pool) return null;
  const { rows } = await pool.query(
    `INSERT INTO user_xp(guild_id,user_id,username,xp,messages,updated_at)
     VALUES($1,$2,$3,$4,1,now())
     ON CONFLICT(guild_id,user_id) DO UPDATE SET
       xp=user_xp.xp+$4, messages=user_xp.messages+1, username=$3, updated_at=now()
     RETURNING xp, level`,
    [guildId, userId, username.slice(0, 80), amount]);
  const xp = Number(rows[0].xp);
  const oldLevel = Number(rows[0].level);
  const level = levelForXp(xp);
  if (level !== oldLevel) {
    await pool.query('UPDATE user_xp SET level=$3 WHERE guild_id=$1 AND user_id=$2', [guildId, userId, level]);
  }
  return { xp, level, leveledUp: level > oldLevel };
}

export async function getUserXp(guildId: string, userId: string): Promise<{ xp: number; level: number; messages: number } | null> {
  if (!pool) return null;
  const { rows } = await pool.query('SELECT xp, level, messages FROM user_xp WHERE guild_id=$1 AND user_id=$2', [guildId, userId]);
  if (!rows[0]) return null;
  return { xp: Number(rows[0].xp), level: Number(rows[0].level), messages: Number(rows[0].messages) };
}

export interface RankingRow { userId: string; username: string | null; xp: number; level: number; messages: number }
export async function getRanking(guildId: string, limit = 25): Promise<RankingRow[]> {
  if (!pool) return [];
  const { rows } = await pool.query(
    'SELECT user_id, username, xp, level, messages FROM user_xp WHERE guild_id=$1 ORDER BY xp DESC LIMIT $2',
    [guildId, Math.min(100, Math.max(1, limit))]);
  return rows.map((r: any) => ({
    userId: r.user_id, username: r.username, xp: Number(r.xp),
    level: Number(r.level), messages: Number(r.messages),
  }));
}

export async function dbSaveSession(idHash: string, data: unknown, expiresMs: number) {
  if (!pool) return false;
  await pool.query(
    `INSERT INTO web_sessions(id_hash,data,expires_at) VALUES($1,$2,to_timestamp($3/1000.0))
     ON CONFLICT(id_hash) DO UPDATE SET data=$2, expires_at=to_timestamp($3/1000.0)`,
    [idHash, JSON.stringify(data), expiresMs]);
  return true;
}
export async function dbLoadSession(idHash: string): Promise<any | null> {
  if (!pool) return null;
  const { rows } = await pool.query(
    'SELECT data FROM web_sessions WHERE id_hash=$1 AND expires_at>now()', [idHash]);
  return rows[0]?.data ?? null;
}
export async function dbDeleteSession(idHash: string) {
  if (!pool) return;
  await pool.query('DELETE FROM web_sessions WHERE id_hash=$1', [idHash]);
}

// Visualizações de perfil contadas pela própria Kurova (cada /userinfo no alvo).
const memoryViews = new Map<string, number>();
export async function incrementProfileViews(userId: string): Promise<number> {
  if (!pool) {
    const next = (memoryViews.get(userId) ?? 0) + 1;
    memoryViews.set(userId, next);
    return next;
  }
  const { rows } = await pool.query(
    `INSERT INTO profile_views(user_id,views,updated_at) VALUES($1,1,now())
     ON CONFLICT(user_id) DO UPDATE SET views=profile_views.views+1, updated_at=now()
     RETURNING views`, [userId]);
  return Number(rows[0].views);
}
export async function getProfileViews(userId: string): Promise<number> {
  if (!pool) return memoryViews.get(userId) ?? 0;
  const { rows } = await pool.query('SELECT views FROM profile_views WHERE user_id=$1', [userId]);
  return rows[0] ? Number(rows[0].views) : 0;
}
