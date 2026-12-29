import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Env } from '../config/env.js';
import type { KurovaClient } from '../structures/client.js';
import { getGuildConfig, getRanking, saveGuildConfig, sanitizeConfig, validatePrefix } from '../database/index.js';
import { ChannelType } from 'discord.js';
import { canManage, destroySession, makeSession, persistSession, randomState, resolveSession, verifyCsrf } from './auth.js';
import { PANEL_SECTIONS, SUPPORT_URL, commandsPage, faqPage, guildsPage, homePage, messagePage, panelPage, rankingPage, setupPage, statusPage, type PanelSection } from './views.js';
import { logger } from '../utils/logger.js';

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
      const session = await resolveSession(req.headers.cookie, env.sessionSecret);

      if (url.pathname === '/health') return send(res, 200, 'Kurova online', 'text/plain; charset=utf-8');
      if (url.pathname === '/') {
        return send(res, 200, homePage({ online: client.isReady(), guildCount: client.guilds.cache.size, invite, session }));
      }
      if (url.pathname === '/comandos') return send(res, 200, commandsPage(session, client.commands.size));
      if (url.pathname === '/status') return send(res, 200, statusPage({ session, online: client.isReady(), guildCount: client.guilds.cache.size, uptimeMs: client.uptime, pingMs: client.ws.ping, commandCount: client.commands.size }));
      if (url.pathname === '/faq') return send(res, 200, faqPage(session));
      if (url.pathname === '/suporte') return send(res, 302, '', 'text/plain', { Location: SUPPORT_URL });
      if (url.pathname === '/auth/login') {
        if (!env.clientSecret) return send(res, 503, setupPage(redirectUri));
        const state = randomState();
        const auth = new URL('https://discord.com/oauth2/authorize');
        auth.search = new URLSearchParams({ client_id: env.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify guilds', state }).toString();
        return send(res, 302, '', 'text/plain', { Location: auth.toString(), 'Set-Cookie': `kurova_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600` });
      }
      if (url.pathname === '/auth/callback') {
        const code = url.searchParams.get('code'); const state = url.searchParams.get('state');
        const cookieState = req.headers.cookie?.match(/(?:^|;\s*)kurova_state=([^;]+)/)?.[1];
        if (!code || !state || state !== cookieState || !env.clientSecret) return send(res, 400, messagePage('Erro', 'Login inválido', '<p class="muted">O link de login expirou ou não confere. Tente de novo.</p><a class="btn" href="/auth/login">Tentar de novo</a>'));
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, grant_type: 'authorization_code', code, redirect_uri: redirectUri }) });
        if (!tokenRes.ok) return send(res, 502, messagePage('Erro', 'Discord recusou o login', '<p class="muted">Confira o client secret e a redirect URI no portal de desenvolvedores.</p><a class="btn" href="/">Voltar</a>'));
        const tok: any = await tokenRes.json();
        const headers = { Authorization: `Bearer ${tok.access_token}` };
        const [u, g] = await Promise.all([fetch('https://discord.com/api/users/@me', { headers }), fetch('https://discord.com/api/users/@me/guilds', { headers })]);
        if (!u.ok || !g.ok) return send(res, 502, messagePage('Erro', 'Não consegui ler sua conta', '<p class="muted">O Discord não respondeu como esperado. Tente de novo em instantes.</p><a class="btn" href="/">Voltar</a>'));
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
        return send(res, 200, guildsPage({ session, manageable, presentIds, invite }));
      }
      const dashMatch = url.pathname.match(/^\/dashboard\/(\d+)$/);
      if (dashMatch) {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const guild = session.guilds.find((g) => g.id === dashMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return send(res, 403, messagePage('Sem acesso', 'Sem acesso a este servidor', '<p class="muted">Você precisa da permissão de gerenciar servidor e a Kurova precisa estar nele.</p><a class="btn" href="/dashboard">Voltar</a>', session));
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
        return send(res, 200, panelPage({ session, guild, cfg, section, channels, roles, ranking }));
      }
      const apiMatch = url.pathname.match(/^\/api\/guilds\/(\d+)\/config$/);
      if (apiMatch) {
        if (!session) return json(res, 401, { error: 'login' });
        const guild = session.guilds.find((g) => g.id === apiMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return json(res, 403, { error: 'sem acesso' });
        if (req.method === 'GET') return json(res, 200, await getGuildConfig(guild.id));
        if (req.method === 'POST') { if (!verifyCsrf(session, req.headers['x-csrf-token'] as string | undefined)) return json(res, 403, { error: 'csrf' }); const body = await bodyJson(req); if (validatePrefix(body?.prefix) === null) return json(res, 400, { error: 'Prefixo inválido: use de 1 a 5 caracteres, sem espaços.' }); return json(res, 200, await saveGuildConfig(sanitizeConfig(guild.id, body))); }
        return json(res, 405, { error: 'método' });
      }
      const rankMatch = url.pathname.match(/^\/ranking\/(\d+)$/);
      if (rankMatch) {
        const discordGuild = client.guilds.cache.get(rankMatch[1]);
        if (!discordGuild) return send(res, 404, messagePage('404', 'Servidor não encontrado', '<p class="muted">A Kurova não está neste servidor.</p><a class="btn" href="/">Início</a>', session));
        return send(res, 200, rankingPage({ session, guildName: discordGuild.name, ranking: await getRanking(discordGuild.id) }));
      }
      return send(res, 404, messagePage('404', 'Não achei essa página', '<a class="btn" href="/">Início</a>', session));
    } catch (e) { logger.error('Dashboard:', e); return send(res, 500, 'Erro interno.'); }
  });
  server.listen(env.port, () => logger.info(`Dashboard + health na porta ${env.port}.`));
  return server;
}
