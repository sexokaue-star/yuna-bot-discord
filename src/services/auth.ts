import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export interface SessionUser { id: string; username: string; avatar: string | null }
export interface SessionGuild { id: string; name: string; icon: string | null; permissions: string; owner: boolean }
export interface Session { user: SessionUser; guilds: SessionGuild[]; expires: number; csrf: string }

// Sessões em memória (restart desloga todo mundo — aceitável por enquanto).
// O cookie carrega só um id assinado; os dados ficam no servidor.
const sessions = new Map<string, Session>();

export function sign(value: string, secret: string) {
  return createHmac('sha256', secret).update(value).digest('base64url');
}

export function makeSession(s: Omit<Session, 'csrf'> & { csrf?: string }, secret: string) {
  const id = randomBytes(32).toString('base64url');
  sessions.set(id, { ...s, csrf: s.csrf || randomBytes(24).toString('base64url') });
  return `${id}.${sign(id, secret)}`;
}

export function readSession(cookie: string | undefined, secret: string): Session | null {
  if (!cookie) return null;
  const m = cookie.match(/(?:^|;\s*)kurova_session=([^;]+)/);
  if (!m) return null;
  const [id, sig] = decodeURIComponent(m[1]).split('.');
  if (!id || !sig) return null;
  const exp = sign(id, secret);
  if (sig.length !== exp.length || !timingSafeEqual(Buffer.from(sig), Buffer.from(exp))) return null;
  const s = sessions.get(id);
  if (!s || s.expires < Date.now()) { sessions.delete(id); return null; }
  return s;
}

export function destroySession(cookie: string | undefined) {
  const m = cookie?.match(/(?:^|;\s*)kurova_session=([^;]+)/);
  if (m) sessions.delete(decodeURIComponent(m[1]).split('.')[0]);
}

/** Dono, Administrador (0x8) ou Gerenciar Servidor (0x20). */
export function canManage(g: SessionGuild) {
  const p = BigInt(g.permissions || '0');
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
