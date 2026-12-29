import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Env } from '../config/env.js';
import type { KurovaClient } from '../structures/client.js';
import { getGuildConfig, getRanking, saveGuildConfig, sanitizeConfig, validatePrefix } from '../database/index.js';
import { ChannelType } from 'discord.js';
import { canManage, destroySession, makeSession, persistSession, randomState, resolveSession, verifyCsrf } from './auth.js';
import { PANEL_SECTIONS, SUPPORT_URL, commandsPage, faqPage, guildsPage, homePage, messagePage, panelPage, rankingPage, setupPage, statusPage, type PanelSection } from './views.js';
import { logger } from '../utils/logger.js';
import { resolveSiteLang, siteLangCookie, st } from '../locales/site/index.js';

const hits = new Map<string, { n: number; at: number }>();
function rateLimited(req: IncomingMessage) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0];
  const now = Date.now(); const h = hits.get(ip);
  if (!h || now - h.at > 60000) { hits.set(ip, { n: 1, at: now }); return false; }
  return ++h.n > 120;
}
function send(res: ServerResponse, code: number, body: string, type = 'text/html; charset=utf-8', extra: Record<string, string> = {}) {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...extra }); res.end(body);
}
const json = (res: ServerResponse, code: number, obj: unknown) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8');
async function bodyJson(req: IncomingMessage) {
  let data = ''; for await (const chunk of req) { data += chunk; if (data.length > 20000) throw new Error('grande'); }
  return JSON.parse(data || '{}');
}

export function startDashboard(env: Env, client: KurovaClient) {
  const baseUrl = (req: IncomingMessage) => env.publicUrl || `https://${req.headers.host || 'kurova.onrender.com'}`;
  const invite = `https://discord.com/oauth2/authorize?client_id=${env.clientId}&scope=bot%20applications.commands&permissions=268528640`; // mínimas: ver canal, enviar msg, embeds, histórico, gerenciar mensagens (anti-spam) e cargos (autorole) — sem Administrador
  const server = createServer(async (req, res) => {
    try {
      if (rateLimited(req)) return send(res, 429, 'Calma aí.');
      const url = new URL(req.url || '/', baseUrl(req)); const redirectUri = `${baseUrl(req)}/auth/callback`;
      const { lang, setCookie: langCookie } = resolveSiteLang(url.searchParams.get('lang'), req.headers.cookie);
      const langHead: Record<string, string> = langCookie ? { 'Set-Cookie': siteLangCookie(lang) } : {};
      const t = (k: Parameters<typeof st>[1]) => st(lang, k);
      const session = await resolveSession(req.headers.cookie, env.sessionSecret);

      if (url.pathname === '/health') return send(res, 200, 'Kurova online', 'text/plain; charset=utf-8');
      if (url.pathname === '/') {
        return send(res, 200, homePage({ online: client.isReady(), guildCount: client.guilds.cache.size, invite, session, lang }), 'text/html; charset=utf-8', langHead);
      }
      if (url.pathname === '/comandos') return send(res, 200, commandsPage(session, client.commands.size, lang), 'text/html; charset=utf-8', langHead);
      if (url.pathname === '/status') return send(res, 200, statusPage({ session, online: client.isReady(), guildCount: client.guilds.cache.size, uptimeMs: client.uptime, pingMs: client.ws.ping, commandCount: client.commands.size, lang }), 'text/html; charset=utf-8', langHead);
      if (url.pathname === '/faq') return send(res, 200, faqPage(session, lang), 'text/html; charset=utf-8', langHead);
      if (url.pathname === '/suporte') return send(res, 302, '', 'text/plain', { Location: SUPPORT_URL });
      if (url.pathname === '/auth/login') {
        if (!env.clientSecret) return send(res, 503, setupPage(redirectUri, lang));
        const state = randomState();
        const auth = new URL('https://discord.com/oauth2/authorize');
        auth.search = new URLSearchParams({ client_id: env.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify guilds', state }).toString();
        return send(res, 302, '', 'text/plain', { Location: auth.toString(), 'Set-Cookie': `kurova_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600` });
      }
      if (url.pathname === '/auth/callback') {
        const code = url.searchParams.get('code'); const state = url.searchParams.get('state');
        const cookieState = req.headers.cookie?.match(/(?:^|;\s*)kurova_state=([^;]+)/)?.[1];
        if (!code || !state || state !== cookieState || !env.clientSecret) return send(res, 400, messagePage(t('errTitle'), t('errLogin'), `<p class="muted">${t('errLoginDesc')}</p><a class="btn" href="/auth/login">${t('tryAgain')}</a>`, null, lang));
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, grant_type: 'authorization_code', code, redirect_uri: redirectUri }) });
        if (!tokenRes.ok) return send(res, 502, messagePage(t('errTitle'), t('errDiscord'), `<p class="muted">${t('errDiscordDesc')}</p><a class="btn" href="/">${t('back')}</a>`, null, lang));
        const tok: any = await tokenRes.json();
        const headers = { Authorization: `Bearer ${tok.access_token}` };
        const [u, g] = await Promise.all([fetch('https://discord.com/api/users/@me', { headers }), fetch('https://discord.com/api/users/@me/guilds', { headers })]);
        if (!u.ok || !g.ok) return send(res, 502, messagePage(t('errTitle'), t('errAccount'), `<p class="muted">${t('errAccountDesc')}</p><a class="btn" href="/">${t('back')}</a>`, null, lang));
        const user: any = await u.json(); const guilds: any[] = await g.json();
        const s = { user: { id: user.id, username: user.global_name || user.username, avatar: user.avatar }, guilds: guilds.map((x) => ({ id: x.id, name: x.name, icon: x.icon, permissions: x.permissions, owner: !!x.owner })), expires: Date.now() + 7 * 864e5 };
        const cookie = makeSession(s, env.sessionSecret);
        await persistSession(cookie);
        return send(res, 302, '', 'text/plain', { Location: '/dashboard', 'Set-Cookie': `kurova_session=${encodeURIComponent(cookie)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${7 * 86400}` });
      }
      if (url.pathname === '/auth/logout') { await destroySession(req.headers.cookie); return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': 'kurova_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' }); }

      if (url.pathname === '/dashboard') {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const manageable = session.guilds.filter(canManage);
        const presentIds = new Set(manageable.filter((g) => client.guilds.cache.has(g.id)).map((g) => g.id));
        return send(res, 200, guildsPage({ session, manageable, presentIds, invite, lang }), 'text/html; charset=utf-8', langHead);
      }
      const dashMatch = url.pathname.match(/^\/dashboard\/(\d+)$/);
      if (dashMatch) {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const guild = session.guilds.find((g) => g.id === dashMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return send(res, 403, messagePage(t('noAccessTitle'), t('noAccess'), `<p class="muted">${t('noAccessDesc')}</p><a class="btn" href="/dashboard">${t('back')}</a>`, session, lang));
        const cfg = await getGuildConfig(guild.id);
        const wanted = url.searchParams.get('secao') || 'geral';
        const section: PanelSection = (PANEL_SECTIONS.some(([id]) => id === wanted) ? wanted : 'geral') as PanelSection;
        const discordGuild = client.guilds.cache.get(guild.id)!;
        const channels = [...discordGuild.channels.cache.values()]
          .filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
          .sort((a, b) => a.position - b.position)
          .map((c) => ({ id: c.id, name: c.name }));
        const roles = [...discordGuild.roles.cache.values()]
          .filter((r) => r.id !== discordGuild.id && !r.managed)
          .sort((a, b) => b.position - a.position)
          .map((r) => ({ id: r.id, name: r.name }));
        const ranking = section === 'niveis' ? await getRanking(guild.id) : [];
        return send(res, 200, panelPage({ session, guild, cfg, section, channels, roles, ranking, lang }), 'text/html; charset=utf-8', langHead);
      }
      const apiMatch = url.pathname.match(/^\/api\/guilds\/(\d+)\/config$/);
      if (apiMatch) {
        if (!session) return json(res, 401, { error: 'login' });
        const guild = session.guilds.find((g) => g.id === apiMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return json(res, 403, { error: 'sem acesso' });
        if (req.method === 'GET') return json(res, 200, await getGuildConfig(guild.id));
        if (req.method === 'POST') { if (!verifyCsrf(session, req.headers['x-csrf-token'] as string | undefined)) return json(res, 403, { error: 'csrf' }); const body = await bodyJson(req); if (validatePrefix(body?.prefix) === null) return json(res, 400, { error: t('prefixInvalid') }); return json(res, 200, await saveGuildConfig(sanitizeConfig(guild.id, body))); }
        return json(res, 405, { error: 'método' });
      }
      const rankMatch = url.pathname.match(/^\/ranking\/(\d+)$/);
      if (rankMatch) {
        const discordGuild = client.guilds.cache.get(rankMatch[1]);
        if (!discordGuild) return send(res, 404, messagePage('404', t('notFoundGuild'), `<p class="muted">${t('notFoundGuildDesc')}</p><a class="btn" href="/">${t('navHome')}</a>`, session, lang));
        return send(res, 200, rankingPage({ session, guildName: discordGuild.name, ranking: await getRanking(discordGuild.id), lang }), 'text/html; charset=utf-8', langHead);
      }
      return send(res, 404, messagePage('404', t('notFoundPage'), `<a class="btn" href="/">${t('navHome')}</a>`, session, lang));
    } catch (e) { logger.error('Dashboard:', e); return send(res, 500, 'Erro interno.'); }
  });
  server.listen(env.port, () => logger.info(`Dashboard + health na porta ${env.port}.`));
  return server;
}
