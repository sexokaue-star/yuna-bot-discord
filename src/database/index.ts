import pg from 'pg';
import { logger } from '../utils/logger.js';
import { parseConfig, type TicketMessageConfig } from '../services/ticket-message.js';
import { t as bt } from '../locales/index.js';
export type { TicketMessageConfig } from '../services/ticket-message.js';

export const MODULES = ['economia', 'niveis', 'moderacao', 'boas-vindas', 'tickets', 'sugestoes', 'utilidades'] as const;
export const COMMANDS = ['ajuda', 'ping', 'avatar', 'banner'] as const;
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
  ticketChannelId: string | null;
  ticketCategoryId: string | null;
  ticketStaffRoleId: string | null;
  ticketLogChannelId: string | null;
  ticketMessage: string | null;
  ticketTypes: TicketType[];
  ticketMessageId: string | null;
  ticketWelcomeTitle: string | null; // '' = sem título; null = padrão do idioma
  ticketWelcomeText: string | null;
  ticketTranscriptNotice: string | null;
  ticketClaimedText: string | null;
  ticketCloseConfirmText: string | null;
  ticketClaimLabel: string | null;
  ticketCloseLabel: string | null;
  ticketClaimEmoji: string | null;
  ticketCloseEmoji: string | null;
  ticketStyle: 'container' | 'embed';
  ticketOpenMessage: TicketMessageConfig;
  ticketInsideMessage: TicketMessageConfig;
}

export interface TicketType { name: string; description: string }
export const DEFAULT_TICKET_TYPES: TicketType[] = [
  { name: 'Dúvida', description: 'Perguntas gerais sobre o servidor' },
  { name: 'Bug', description: 'Algo não está funcionando' },
  { name: 'Denúncia', description: 'Reportar um membro ou situação' },
];

/** Até 5 tipos, nome 1-50 e descrição até 100 (limites do select do Discord). */
export function sanitizeTicketTypes(input: unknown): TicketType[] {
  if (!Array.isArray(input)) return [...DEFAULT_TICKET_TYPES];
  const seen = new Set<string>(); const out: TicketType[] = [];
  for (const raw of input) {
    const name = typeof raw?.name === 'string' ? raw.name.trim().slice(0, 50) : '';
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push({ name, description: typeof raw?.description === 'string' ? raw.description.trim().slice(0, 100) : '' });
    if (out.length >= 5) break;
  }
  return out.length ? out : [...DEFAULT_TICKET_TYPES];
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
    ticketChannelId: null, ticketCategoryId: null, ticketStaffRoleId: null,
    ticketLogChannelId: null, ticketMessage: null,
    ticketTypes: [...DEFAULT_TICKET_TYPES], ticketMessageId: null,
    ticketWelcomeTitle: null, ticketWelcomeText: null, ticketTranscriptNotice: null,
    ticketClaimedText: null, ticketCloseConfirmText: null,
    ticketClaimLabel: null, ticketCloseLabel: null, ticketClaimEmoji: null, ticketCloseEmoji: null,
    ticketStyle: 'container',
    ticketOpenMessage: { format: 'container', color: null, title: '', text: '' },
    ticketInsideMessage: { format: 'container', color: null, title: '', text: '' },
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
    ADD COLUMN IF NOT EXISTS command_toggles JSONB NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS ticket_channel_id TEXT,
    ADD COLUMN IF NOT EXISTS ticket_category_id TEXT,
    ADD COLUMN IF NOT EXISTS ticket_staff_role_id TEXT,
    ADD COLUMN IF NOT EXISTS ticket_log_channel_id TEXT,
    ADD COLUMN IF NOT EXISTS ticket_message TEXT,
    ADD COLUMN IF NOT EXISTS ticket_types JSONB NOT NULL DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS ticket_message_id TEXT,
    ADD COLUMN IF NOT EXISTS ticket_welcome_title TEXT,
    ADD COLUMN IF NOT EXISTS ticket_welcome_text TEXT,
    ADD COLUMN IF NOT EXISTS ticket_transcript_notice TEXT,
    ADD COLUMN IF NOT EXISTS ticket_claimed_text TEXT,
    ADD COLUMN IF NOT EXISTS ticket_close_confirm_text TEXT,
    ADD COLUMN IF NOT EXISTS ticket_claim_label TEXT,
    ADD COLUMN IF NOT EXISTS ticket_close_label TEXT,
    ADD COLUMN IF NOT EXISTS ticket_claim_emoji TEXT,
    ADD COLUMN IF NOT EXISTS ticket_close_emoji TEXT,
    ADD COLUMN IF NOT EXISTS ticket_style TEXT NOT NULL DEFAULT 'container',
    ADD COLUMN IF NOT EXISTS ticket_open_message JSONB,
    ADD COLUMN IF NOT EXISTS ticket_inside_message JSONB`);
  // Tickets (etapa 1: esquema pronto; abertura na etapa 2, fechamento na 3).
  // Guarda só o necessário: quem abriu, tipo, assunto/descrição, canal e estado.
  await pool.query(`CREATE TABLE IF NOT EXISTS tickets(
    id BIGSERIAL PRIMARY KEY, guild_id TEXT NOT NULL, channel_id TEXT UNIQUE,
    author_id TEXT NOT NULL, type_name TEXT NOT NULL, subject TEXT NOT NULL,
    description TEXT, status TEXT NOT NULL DEFAULT 'open', claimed_by TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at TIMESTAMPTZ, closed_by TEXT, welcome_snapshot JSONB)`);
  await pool.query(`ALTER TABLE tickets ADD COLUMN IF NOT EXISTS welcome_snapshot JSONB`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS tickets_one_open_per_author
    ON tickets(guild_id, author_id) WHERE status='open'`);
  await pool.query(`CREATE TABLE IF NOT EXISTS user_xp(
    guild_id TEXT NOT NULL, user_id TEXT NOT NULL,
    username TEXT, xp BIGINT NOT NULL DEFAULT 0,
    level INTEGER NOT NULL DEFAULT 0, messages BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (guild_id, user_id))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS profile_views(
    user_id TEXT PRIMARY KEY, views BIGINT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS profile_history(
    user_id TEXT NOT NULL, kind TEXT NOT NULL, value TEXT NOT NULL,
    guild_id TEXT NOT NULL DEFAULT '', detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, kind, value, guild_id))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS user_activity(
    user_id TEXT NOT NULL, guild_id TEXT NOT NULL, guild_name TEXT,
    last_message_at TIMESTAMPTZ, last_message_channel TEXT,
    last_voice_at TIMESTAMPTZ, last_voice_channel TEXT,
    PRIMARY KEY (user_id, guild_id))`);
  await pool.query(`CREATE TABLE IF NOT EXISTS profile_view_log(
    id BIGSERIAL PRIMARY KEY, target_id TEXT NOT NULL, viewer_id TEXT NOT NULL,
    viewer_name TEXT, guild_id TEXT, viewed_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS web_sessions(
    id_hash TEXT PRIMARY KEY, data JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL)`);

  // VIP por servidor (Mercado Pago Pix). Assinatura guarda plano/validade
  // mesmo vencida (config salva não apaga); pedidos guardam a cobrança e
  // granted_at garante liberar os dias uma única vez.
  await pool.query(`CREATE TABLE IF NOT EXISTS vip_subscriptions(
    guild_id TEXT PRIMARY KEY, plan TEXT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS vip_orders(
    id TEXT PRIMARY KEY, guild_id TEXT NOT NULL, buyer_id TEXT NOT NULL,
    plan TEXT NOT NULL, amount_cents INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', payer_email TEXT,
    mp_order_id TEXT UNIQUE, mp_payment_id TEXT,
    idempotency_key TEXT NOT NULL UNIQUE,
    qr_code TEXT, qr_code_base64 TEXT,
    pix_expires_at TIMESTAMPTZ, paid_at TIMESTAMPTZ, granted_at TIMESTAMPTZ,
    vip_expires_at_after TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
  await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS vip_orders_one_pending
    ON vip_orders(guild_id, plan, buyer_id) WHERE status='pending'`);
  logger.info('Banco pronto: guild_configs, user_xp, profile_views, web_sessions.');
  return true;
}

function safeParse(input: unknown, fallback: Partial<TicketMessageConfig>): TicketMessageConfig {
  try { return parseConfig(input, fallback); } catch { return parseConfig(null, fallback); }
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
    ticketChannelId: r.ticket_channel_id ?? null,
    ticketCategoryId: r.ticket_category_id ?? null,
    ticketStaffRoleId: r.ticket_staff_role_id ?? null,
    ticketLogChannelId: r.ticket_log_channel_id ?? null,
    ticketMessage: r.ticket_message ?? null,
    ticketTypes: sanitizeTicketTypes(Array.isArray(r.ticket_types) && r.ticket_types.length ? r.ticket_types : undefined),
    ticketMessageId: r.ticket_message_id ?? null,
    ticketWelcomeTitle: r.ticket_welcome_title ?? null,
    ticketWelcomeText: r.ticket_welcome_text ?? null,
    ticketTranscriptNotice: r.ticket_transcript_notice ?? null,
    ticketClaimedText: r.ticket_claimed_text ?? null,
    ticketCloseConfirmText: r.ticket_close_confirm_text ?? null,
    ticketClaimLabel: r.ticket_claim_label ?? null,
    ticketCloseLabel: r.ticket_close_label ?? null,
    ticketClaimEmoji: r.ticket_claim_emoji ?? null,
    ticketCloseEmoji: r.ticket_close_emoji ?? null,
    ticketStyle: r.ticket_style === 'embed' ? 'embed' : 'container',
    // Migração: sem JSON novo, monta a partir dos campos antigos salvos.
    ticketOpenMessage: safeParse(r.ticket_open_message, {
      format: 'container', color: null,
      title: bt(r.language, 'tickets.title'), text: r.ticket_message ?? bt(r.language, 'tickets.defaultMessage'),
    }),
    ticketInsideMessage: safeParse(r.ticket_inside_message, {
      format: r.ticket_style === 'embed' ? 'embed' : 'container',
      color: r.ticket_style === 'embed' ? '#000000' : null,
      title: r.ticket_welcome_title ?? bt(r.language, 'tickets.defaultTitle'),
      text: r.ticket_welcome_text ?? bt(r.language, 'tickets.defaultWelcomeText'),
    }),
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
        prefix,language,log_channel_id,anti_spam,anti_link,blocked_words,xp_per_message,level_up_channel_id,command_toggles,
        ticket_channel_id,ticket_category_id,ticket_staff_role_id,ticket_log_channel_id,ticket_message,ticket_types,ticket_message_id,ticket_welcome_title,ticket_welcome_text,ticket_transcript_notice,ticket_claimed_text,ticket_close_confirm_text,ticket_claim_label,ticket_close_label,ticket_claim_emoji,ticket_close_emoji,ticket_style,ticket_open_message,ticket_inside_message,updated_at)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,$28,$29,$30,$31,$32,$33,$34,$35,now())
       ON CONFLICT(guild_id) DO UPDATE SET modules=$2,welcome_channel_id=$3,welcome_message=$4,goodbye_channel_id=$5,
        goodbye_message=$6,autorole_id=$7,prefix=$8,language=$9,log_channel_id=$10,anti_spam=$11,anti_link=$12,
        blocked_words=$13,xp_per_message=$14,level_up_channel_id=$15,command_toggles=$16,
        ticket_channel_id=$17,ticket_category_id=$18,ticket_staff_role_id=$19,ticket_log_channel_id=$20,
        ticket_message=$21,ticket_types=$22,ticket_message_id=$23,ticket_welcome_title=$24,ticket_welcome_text=$25,ticket_transcript_notice=$26,ticket_claimed_text=$27,ticket_close_confirm_text=$28,ticket_claim_label=$29,ticket_close_label=$30,ticket_claim_emoji=$31,ticket_close_emoji=$32,ticket_style=$33,ticket_open_message=$34,ticket_inside_message=$35,updated_at=now()`,
      [cfg.guildId, JSON.stringify(cfg.modules), cfg.welcomeChannelId, cfg.welcomeMessage, cfg.goodbyeChannelId,
       cfg.goodbyeMessage, cfg.autoroleId, cfg.prefix, cfg.language, cfg.logChannelId, cfg.antiSpam, cfg.antiLink,
       JSON.stringify(cfg.blockedWords), cfg.xpPerMessage, cfg.levelUpChannelId, JSON.stringify(cfg.commandToggles),
       cfg.ticketChannelId, cfg.ticketCategoryId, cfg.ticketStaffRoleId, cfg.ticketLogChannelId,
       cfg.ticketMessage, JSON.stringify(cfg.ticketTypes), cfg.ticketMessageId,
       cfg.ticketWelcomeTitle, cfg.ticketWelcomeText, cfg.ticketTranscriptNotice, cfg.ticketClaimedText,
       cfg.ticketCloseConfirmText, cfg.ticketClaimLabel, cfg.ticketCloseLabel, cfg.ticketClaimEmoji, cfg.ticketCloseEmoji, cfg.ticketStyle,
       JSON.stringify(cfg.ticketOpenMessage), JSON.stringify(cfg.ticketInsideMessage)]);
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

/** Emoji de botão válido: unicode ou customizado <:nome:id> / <a:nome:id>. */
export function sanitizeButtonEmoji(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const e = v.trim();
  if (!e || e.length > 60) return null;
  if (/^<a?:[A-Za-z0-9_]{2,32}:\d{5,25}>$/.test(e)) return e;
  if (/^\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic})*$/u.test(e)) return e;
  return null;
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
  // Mensagens novas (abertura/dentro); sem elas, migra dos campos antigos.
  const open = safeParse(input?.ticketOpenMessage, {
    format: 'container', color: null, title: bt(input?.language, 'tickets.title'),
    text: typeof input?.ticketMessage === 'string' && input.ticketMessage.trim() ? input.ticketMessage : bt(input?.language, 'tickets.defaultMessage'),
  });
  const inside = safeParse(input?.ticketInsideMessage, {
    format: input?.ticketStyle === 'embed' ? 'embed' : 'container',
    color: input?.ticketStyle === 'embed' ? '#000000' : null,
    title: typeof input?.ticketWelcomeTitle === 'string' ? input.ticketWelcomeTitle : bt(input?.language, 'tickets.defaultTitle'),
    text: typeof input?.ticketWelcomeText === 'string' && input.ticketWelcomeText.trim() ? input.ticketWelcomeText : bt(input?.language, 'tickets.defaultWelcomeText'),
  });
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
    ticketChannelId: id(input?.ticketChannelId),
    ticketCategoryId: id(input?.ticketCategoryId),
    ticketStaffRoleId: id(input?.ticketStaffRoleId),
    ticketLogChannelId: id(input?.ticketLogChannelId),
    ticketMessage: open.text ? open.text.slice(0, 1000) : s(input?.ticketMessage, 1000),
    ticketTypes: sanitizeTicketTypes(input?.ticketTypes),
    ticketMessageId: id(input?.ticketMessageId),
    // Título: '' é escolha válida (sem título); ausente/null = padrão do idioma.
    ticketWelcomeTitle: input?.ticketInsideMessage ? inside.title : (typeof input?.ticketWelcomeTitle === 'string' ? input.ticketWelcomeTitle.trim().slice(0, 100) : null),
    ticketWelcomeText: input?.ticketInsideMessage ? (inside.text.slice(0, 500) || null) : s(input?.ticketWelcomeText, 500),
    ticketTranscriptNotice: s(input?.ticketTranscriptNotice, 300),
    ticketClaimedText: s(input?.ticketClaimedText, 200),
    ticketCloseConfirmText: s(input?.ticketCloseConfirmText, 300),
    ticketClaimLabel: s(input?.ticketClaimLabel, 40),
    ticketCloseLabel: s(input?.ticketCloseLabel, 40),
    ticketClaimEmoji: sanitizeButtonEmoji(input?.ticketClaimEmoji),
    ticketCloseEmoji: sanitizeButtonEmoji(input?.ticketCloseEmoji),
    ticketStyle: inside.format,
    ticketOpenMessage: open,
    ticketInsideMessage: inside,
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

// Visualizações de perfil contadas pela própria Kurova (histórico mantido).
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

// ── Histórico próprio (a partir de agora, só servidores onde a Kurova está) ──
export interface HistoryEntry { userId?: string; kind: string; value: string; guildId: string; detectedAt: Date }
export interface ActivityRow {
  guildId: string; guildName: string | null;
  lastMessageAt: Date | null; lastMessageChannel: string | null;
  lastVoiceAt: Date | null; lastVoiceChannel: string | null;
}
export interface ViewLogRow { viewerId: string; viewerName: string | null; viewedAt: Date }
export interface ProfileHistory {
  entries: HistoryEntry[]; activity: ActivityRow[]; viewLog: ViewLogRow[];
}
const memoryHistory: HistoryEntry[] = [];
const memoryActivity = new Map<string, ActivityRow>();
const memoryViewLog: Array<ViewLogRow & { targetId: string }> = [];

export async function recordHistory(userId: string, kind: string, value: string | null | undefined, guildId = '') {
  if (!value) return;
  const v = String(value).slice(0, 200);
  if (!pool) {
    if (!memoryHistory.some((e) => e.userId === userId && e.kind === kind && e.value === v && e.guildId === guildId)) {
      memoryHistory.push({ userId, kind, value: v, guildId, detectedAt: new Date() });
    }
    return;
  }
  await pool.query(
    `INSERT INTO profile_history(user_id,kind,value,guild_id) VALUES($1,$2,$3,$4)
     ON CONFLICT DO NOTHING`, [userId, kind, v, guildId]);
}

/** Snapshot do que a API mostra agora: nomes, avatar e banner (hashes). */
export async function snapshotProfile(user: any, member?: any) {
  if (!user?.id || user.bot) return;
  await recordHistory(user.id, 'username', user.username);
  await recordHistory(user.id, 'displayName', user.displayName);
  await recordHistory(user.id, 'avatar', user.avatar);
  await recordHistory(user.id, 'banner', user.banner);
  if (member?.guild?.id) {
    await recordHistory(user.id, 'guildDisplayName', member.displayName, member.guild.id);
    await recordHistory(user.id, 'guildAvatar', member.avatar, member.guild.id);
  }
}

export async function recordMessageActivity(userId: string, guildId: string, guildName: string, channelName: string) {
  if (!pool) {
    const k = `${userId}:${guildId}`;
    const row = memoryActivity.get(k) ?? { guildId, guildName, lastMessageAt: null, lastMessageChannel: null, lastVoiceAt: null, lastVoiceChannel: null };
    row.guildName = guildName; row.lastMessageAt = new Date(); row.lastMessageChannel = channelName;
    memoryActivity.set(k, row); return;
  }
  await pool.query(
    `INSERT INTO user_activity(user_id,guild_id,guild_name,last_message_at,last_message_channel)
     VALUES($1,$2,$3,now(),$4)
     ON CONFLICT(user_id,guild_id) DO UPDATE SET guild_name=$3,last_message_at=now(),last_message_channel=$4`,
    [userId, guildId, guildName.slice(0, 100), channelName.slice(0, 100)]);
}

export async function recordVoiceActivity(userId: string, guildId: string, guildName: string, channelName: string) {
  if (!pool) {
    const k = `${userId}:${guildId}`;
    const row = memoryActivity.get(k) ?? { guildId, guildName, lastMessageAt: null, lastMessageChannel: null, lastVoiceAt: null, lastVoiceChannel: null };
    row.guildName = guildName; row.lastVoiceAt = new Date(); row.lastVoiceChannel = channelName;
    memoryActivity.set(k, row); return;
  }
  await pool.query(
    `INSERT INTO user_activity(user_id,guild_id,guild_name,last_voice_at,last_voice_channel)
     VALUES($1,$2,$3,now(),$4)
     ON CONFLICT(user_id,guild_id) DO UPDATE SET guild_name=$3,last_voice_at=now(),last_voice_channel=$4`,
    [userId, guildId, guildName.slice(0, 100), channelName.slice(0, 100)]);
}

export async function recordProfileView(targetId: string, viewerId: string, viewerName: string, guildId: string | null): Promise<number> {
  const views = await incrementProfileViews(targetId);
  if (!pool) {
    memoryViewLog.push({ targetId, viewerId, viewerName, viewedAt: new Date() });
    return views;
  }
  await pool.query(
    'INSERT INTO profile_view_log(target_id,viewer_id,viewer_name,guild_id) VALUES($1,$2,$3,$4)',
    [targetId, viewerId, viewerName.slice(0, 80), guildId]);
  return views;
}

export async function getProfileHistory(userId: string): Promise<ProfileHistory> {
  if (!pool) {
    return {
      entries: memoryHistory.filter((e) => e.userId === userId),
      activity: [...memoryActivity.entries()].filter(([k]) => k.startsWith(`${userId}:`)).map(([, v]) => v),
      viewLog: memoryViewLog.filter((v) => v.targetId === userId).slice(-15).reverse(),
    };
  }
  const [h, a, v] = await Promise.all([
    pool.query('SELECT kind,value,guild_id,detected_at FROM profile_history WHERE user_id=$1 ORDER BY detected_at', [userId]),
    pool.query('SELECT * FROM user_activity WHERE user_id=$1', [userId]),
    pool.query('SELECT viewer_id,viewer_name,viewed_at FROM profile_view_log WHERE target_id=$1 ORDER BY viewed_at DESC LIMIT 15', [userId]),
  ]);
  return {
    entries: h.rows.map((r: any) => ({ kind: r.kind, value: r.value, guildId: r.guild_id, detectedAt: new Date(r.detected_at) })),
    activity: a.rows.map((r: any) => ({
      guildId: r.guild_id, guildName: r.guild_name,
      lastMessageAt: r.last_message_at ? new Date(r.last_message_at) : null,
      lastMessageChannel: r.last_message_channel,
      lastVoiceAt: r.last_voice_at ? new Date(r.last_voice_at) : null,
      lastVoiceChannel: r.last_voice_channel,
    })),
    viewLog: v.rows.map((r: any) => ({ viewerId: r.viewer_id, viewerName: r.viewer_name, viewedAt: new Date(r.viewed_at) })),
  };
}

export interface TicketRow { id: number; guildId: string; channelId: string | null; authorId: string; typeName: string; subject: string; description: string | null; status: string; claimedBy: string | null; welcomeSnapshot?: any }
export async function getOpenTicket(guildId: string, authorId: string): Promise<TicketRow | null> {
  if (!pool) return null;
  const { rows } = await pool.query(`SELECT * FROM tickets WHERE guild_id=$1 AND author_id=$2 AND status='open'`, [guildId, authorId]);
  const r = rows[0]; if (!r) return null;
  return { id: Number(r.id), guildId: r.guild_id, channelId: r.channel_id, authorId: r.author_id, typeName: r.type_name, subject: r.subject, description: r.description, status: r.status, claimedBy: r.claimed_by, welcomeSnapshot: r.welcome_snapshot ?? null };
}
export async function createTicket(guildId: string, authorId: string, typeName: string, subject: string, description: string, welcomeSnapshot?: unknown): Promise<TicketRow | null> {
  if (!pool) return null;
  try {
    const { rows } = await pool.query(`INSERT INTO tickets(guild_id,author_id,type_name,subject,description,welcome_snapshot) VALUES($1,$2,$3,$4,$5,$6) RETURNING *`, [guildId, authorId, typeName, subject, description, welcomeSnapshot ? JSON.stringify(welcomeSnapshot) : null]);
    const r = rows[0];
    return { id: Number(r.id), guildId: r.guild_id, channelId: r.channel_id, authorId: r.author_id, typeName: r.type_name, subject: r.subject, description: r.description, status: r.status, claimedBy: r.claimed_by, welcomeSnapshot: r.welcome_snapshot ?? null };
  } catch (e: any) { if (e?.code === '23505') return null; throw e; }
}
export async function setTicketChannel(id: number, channelId: string) { if (pool) await pool.query('UPDATE tickets SET channel_id=$2 WHERE id=$1', [id, channelId]); }
export async function deleteTicket(id: number) { if (pool) await pool.query('DELETE FROM tickets WHERE id=$1', [id]); }
export async function getTicketByChannel(channelId: string): Promise<TicketRow | null> {
  if (!pool) return null;
  const { rows } = await pool.query(`SELECT * FROM tickets WHERE channel_id=$1 AND status='open'`, [channelId]);
  const r = rows[0]; if (!r) return null;
  return { id: Number(r.id), guildId: r.guild_id, channelId: r.channel_id, authorId: r.author_id, typeName: r.type_name, subject: r.subject, description: r.description, status: r.status, claimedBy: r.claimed_by, welcomeSnapshot: r.welcome_snapshot ?? null };
}
export async function listOpenTickets(): Promise<TicketRow[]> {
  if (!pool) return [];
  const { rows } = await pool.query(`SELECT * FROM tickets WHERE status='open' AND channel_id IS NOT NULL ORDER BY id`);
  return rows.map((r: any) => ({ id: Number(r.id), guildId: r.guild_id, channelId: r.channel_id, authorId: r.author_id, typeName: r.type_name, subject: r.subject, description: r.description, status: r.status, claimedBy: r.claimed_by, welcomeSnapshot: r.welcome_snapshot ?? null }));
}
export async function claimTicket(id: number, userId: string): Promise<boolean> {
  if (!pool) return false;
  const r = await pool.query(`UPDATE tickets SET claimed_by=$2 WHERE id=$1 AND claimed_by IS NULL AND status='open'`, [id, userId]);
  return (r.rowCount ?? 0) > 0;
}

/** Fecha atomicamente: só o primeiro clique vence. */
export async function closeTicket(id: number, closedBy: string): Promise<boolean> {
  if (!pool) return false;
  const r = await pool.query(`UPDATE tickets SET status='closed', closed_at=now(), closed_by=$2 WHERE id=$1 AND status='open'`, [id, closedBy]);
  return (r.rowCount ?? 0) > 0;
}

// ---------- VIP (Mercado Pago Pix) ----------
import { nextVipExpiry, type VipPlanId } from '../services/vip.js';
export interface VipOrderRow {
  id: string; guildId: string; buyerId: string; plan: VipPlanId; amountCents: number;
  status: string; mpOrderId: string | null; mpPaymentId: string | null;
  idempotencyKey: string; qrCode: string | null; qrCodeBase64: string | null;
  pixExpiresAt: Date | null; paidAt: Date | null; grantedAt: Date | null;
  vipExpiresAtAfter: Date | null; createdAt: Date; payerEmail: string;
}
export interface VipSubscriptionRow { guildId: string; plan: string; expiresAt: Date }
const rowToVipOrder = (r: any): VipOrderRow => ({
  id: r.id, guildId: r.guild_id, buyerId: r.buyer_id, plan: r.plan, amountCents: r.amount_cents,
  status: r.status, mpOrderId: r.mp_order_id, mpPaymentId: r.mp_payment_id,
  idempotencyKey: r.idempotency_key, qrCode: r.qr_code, qrCodeBase64: r.qr_code_base64,
  pixExpiresAt: r.pix_expires_at, paidAt: r.paid_at, grantedAt: r.granted_at,
  vipExpiresAtAfter: r.vip_expires_at_after, createdAt: r.created_at, payerEmail: r.payer_email,
});
export async function expireStaleVipOrders(): Promise<void> {
  if (pool) await pool.query(`UPDATE vip_orders SET status='expired', updated_at=now()
    WHERE status='pending' AND pix_expires_at IS NOT NULL AND LEAST(pix_expires_at, created_at + interval '30 minutes') < now()`);
}
/** Reserva o pedido. Se já existe pendente igual (servidor+plano+comprador),
 *  devolve o existente em vez de criar outra cobrança. */
export async function reserveVipOrder(o: { id: string; guildId: string; buyerId: string; plan: VipPlanId; amountCents: number; payerEmail: string; idempotencyKey: string }): Promise<{ order: VipOrderRow; created: boolean } | null> {
  if (!pool) return null;
  await expireStaleVipOrders();
  const ins = await pool.query(
    `INSERT INTO vip_orders(id,guild_id,buyer_id,plan,amount_cents,payer_email,idempotency_key)
     VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING *`,
    [o.id, o.guildId, o.buyerId, o.plan, o.amountCents, o.payerEmail, o.idempotencyKey]);
  if (ins.rows[0]) return { order: rowToVipOrder(ins.rows[0]), created: true };
  const existing = await pool.query(
    `SELECT * FROM vip_orders WHERE guild_id=$1 AND plan=$2 AND buyer_id=$3 AND status='pending' ORDER BY created_at DESC LIMIT 1`,
    [o.guildId, o.plan, o.buyerId]);
  return existing.rows[0] ? { order: rowToVipOrder(existing.rows[0]), created: false } : null;
}
export async function attachMpOrder(orderId: string, mp: { mpOrderId: string; mpPaymentId: string | null; qrCode: string | null; qrCodeBase64: string | null; pixExpiresAt: Date }): Promise<VipOrderRow | null> {
  if (!pool) return null;
  const r = await pool.query(
    `UPDATE vip_orders SET mp_order_id=$2, mp_payment_id=$3, qr_code=$4, qr_code_base64=$5, pix_expires_at=$6, updated_at=now() WHERE id=$1 RETURNING *`,
    [orderId, mp.mpOrderId, mp.mpPaymentId, mp.qrCode, mp.qrCodeBase64, mp.pixExpiresAt]);
  return r.rows[0] ? rowToVipOrder(r.rows[0]) : null;
}
export async function failVipOrder(orderId: string): Promise<void> {
  if (pool) await pool.query(`UPDATE vip_orders SET status='failed', updated_at=now() WHERE id=$1 AND status='pending' AND mp_order_id IS NULL`, [orderId]);
}
export async function getVipOrder(id: string): Promise<VipOrderRow | null> {
  if (!pool) return null;
  const r = await pool.query('SELECT * FROM vip_orders WHERE id=$1', [id]);
  return r.rows[0] ? rowToVipOrder(r.rows[0]) : null;
}
export async function getVipOrderByMpId(mpOrderId: string): Promise<VipOrderRow | null> {
  if (!pool) return null;
  const r = await pool.query('SELECT * FROM vip_orders WHERE mp_order_id=$1', [mpOrderId]);
  return r.rows[0] ? rowToVipOrder(r.rows[0]) : null;
}
export async function setVipOrderStatus(id: string, status: string): Promise<void> {
  if (pool) await pool.query(`UPDATE vip_orders SET status=$2, updated_at=now() WHERE id=$1 AND granted_at IS NULL`, [id, status]);
}
export async function getVipSubscription(guildId: string): Promise<VipSubscriptionRow | null> {
  if (!pool) return null;
  const r = await pool.query('SELECT * FROM vip_subscriptions WHERE guild_id=$1', [guildId]);
  return r.rows[0] ? { guildId: r.rows[0].guild_id, plan: r.rows[0].plan, expiresAt: r.rows[0].expires_at } : null;
}
export async function listVipForBuyer(buyerId: string): Promise<{ subscriptions: VipSubscriptionRow[]; orders: VipOrderRow[] }> {
  if (!pool) return { subscriptions: [], orders: [] };
  const orders = await pool.query('SELECT * FROM vip_orders WHERE buyer_id=$1 ORDER BY created_at DESC LIMIT 50', [buyerId]);
  const guildIds = [...new Set(orders.rows.map((r: any) => r.guild_id))];
  const subs = guildIds.length
    ? await pool.query('SELECT * FROM vip_subscriptions WHERE guild_id = ANY($1)', [guildIds]) : { rows: [] as any[] };
  return {
    orders: orders.rows.map(rowToVipOrder),
    subscriptions: subs.rows.map((r: any) => ({ guildId: r.guild_id, plan: r.plan, expiresAt: r.expires_at })),
  };
}
/** Libera os dias uma única vez, mesmo com webhook repetido: trava a linha
 *  do pedido e só concede se granted_at ainda estiver vazio. */
export async function grantVipDays(orderId: string, mpPaymentId: string | null): Promise<{ granted: boolean; already: boolean; expiresAt: Date | null }> {
  if (!pool) return { granted: false, already: false, expiresAt: null };
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const r = await client.query('SELECT * FROM vip_orders WHERE id=$1 FOR UPDATE', [orderId]);
    const order = r.rows[0];
    if (!order) { await client.query('ROLLBACK'); return { granted: false, already: false, expiresAt: null }; }
    if (order.granted_at) { await client.query('COMMIT'); return { granted: false, already: true, expiresAt: order.vip_expires_at_after }; }
    const sub = await client.query('SELECT * FROM vip_subscriptions WHERE guild_id=$1 FOR UPDATE', [order.guild_id]);
    const current = sub.rows[0] ? { plan: sub.rows[0].plan, expiresAt: new Date(sub.rows[0].expires_at) } : null;
    const expiresAt = nextVipExpiry(new Date(), current, order.plan);
    await client.query(
      `INSERT INTO vip_subscriptions(guild_id,plan,expires_at) VALUES($1,$2,$3)
       ON CONFLICT(guild_id) DO UPDATE SET plan=EXCLUDED.plan, expires_at=EXCLUDED.expires_at, updated_at=now()`,
      [order.guild_id, order.plan, expiresAt]);
    await client.query(
      `UPDATE vip_orders SET status='approved', paid_at=COALESCE(paid_at,now()), granted_at=now(),
       vip_expires_at_after=$2, mp_payment_id=COALESCE($3,mp_payment_id), updated_at=now() WHERE id=$1`,
      [orderId, expiresAt, mpPaymentId]);
    await client.query('COMMIT');
    return { granted: true, already: false, expiresAt };
  } catch (e) { await client.query('ROLLBACK').catch(() => undefined); throw e; }
  finally { client.release(); }
}
