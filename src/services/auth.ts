import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { dbDeleteSession, dbLoadSession, dbSaveSession } from '../database/index.js';

export interface SessionUser { id: string; username: string; avatar: string | null }
export interface SessionGuild { id: string; name: string; icon: string | null; permissions: string; owner: boolean }
export interface Session { user: SessionUser; guilds: SessionGuild[]; expires: number; csrf: string }

// Sessões: cache em memória + persistência no banco (web_sessions), então
// restart do serviço não desloga mais ninguém. O cookie carrega só um id
// assinado; no banco fica o hash do id, nunca o id puro.
const sessions = new Map<string, Session>();

export function sign(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}
export function sessionIdHash(id: string) {
  return createHash('sha256').update(id).digest('hex');
}

export function makeSession(s: Omit<Session, 'csrf'> & { csrf?: string }, secret: string) {
  const id = randomBytes(32).toString('base64url');
  sessions.set(id, { ...s, csrf: s.csrf || randomBytes(24).toString('base64url') });
  return `${id}.${sign(id, secret)}`;
}

/** Persiste a sessão recém-criada no banco (chamar após makeSession). */
export async function persistSession(cookieValue: string): Promise<boolean> {
  const id = cookieValue.split('.')[0];
  const s = sessions.get(id);
  if (!s) return false;
  try { return await dbSaveSession(sessionIdHash(id), s, s.expires); }
  catch { return false; }
}

function parseCookieId(cookie: string | undefined, secret: string): string | null {
  if (!cookie) return null;
  const m = cookie.match(/(?:^|;\s*)kurova_session=([^;]+)/);
  if (!m) return null;
  const [id, sig] = decodeURIComponent(m[1]).split('.');
  if (!id || !sig) return null;
  const exp = sign(id, secret);
  if (sig.length !== exp.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  return id;
}

export function readSession(cookie: string | undefined, secret: string): Session | null {
  const id = parseCookieId(cookie, secret);
  if (!id) return null;
  const s = sessions.get(id);
  if (!s || s.expires < Date.now()) { sessions.delete(id); return null; }
  return s;
}

/** Como readSession, mas busca no banco se não estiver em memória (pós-restart). */
export async function resolveSession(cookie: string | undefined, secret: string): Promise<Session | null> {
  const cached = readSession(cookie, secret);
  if (cached) return cached;
  const id = parseCookieId(cookie, secret);
  if (!id) return null;
  try {
    const data = await dbLoadSession(sessionIdHash(id));
    if (!data || typeof data.expires !== 'number' || data.expires < Date.now() || !data.user?.id || !data.csrf) return null;
    const s: Session = {
      user: data.user,
      guilds: Array.isArray(data.guilds) ? data.guilds : [],
      expires: data.expires,
      csrf: data.csrf,
    };
    sessions.set(id, s);
    return s;
  } catch { return null; }
}

export async function destroySession(cookie: string | undefined) {
  const m = cookie?.match(/(?:^|;\s*)kurova_session=([^;]+)/);
  if (!m) return;
  const id = decodeURIComponent(m[1]).split('.')[0];
  sessions.delete(id);
  try { await dbDeleteSession(sessionIdHash(id)); } catch { /* memória já limpa */ }
}

/** Dono, Administrador (0x8) ou Gerenciar Servidor (0x20). */
export function canManage(g: SessionGuild) {
  let p = 0n; try { p = BigInt(g.permissions || '0'); } catch { return false; }
  return g.owner || (p & 0x8n) !== 0n || (p & 0x20n) !== 0n;
}

export function randomState() {
  return randomBytes(24).toString('base64url');
}

/** Confere o token CSRF da sessão (header x-csrf-token ou campo _csrf). */
export function verifyCsrf(session: Session, token: string | undefined | null) {
  if (!token || token.length !== session.csrf.length) return false;
  return timingSafeEqual(Buffer.from(token), Buffer.from(session.csrf));
}
