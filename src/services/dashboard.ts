import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Env } from '../config/env.js';
import type { KurovaClient } from '../structures/client.js';
import { MODULES, getGuildConfig, saveGuildConfig, sanitizeConfig } from '../database/index.js';
import { canManage, destroySession, makeSession, randomState, readSession, type Session } from './auth.js';
import { logger } from '../utils/logger.js';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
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
function layout(title: string, body: string) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — Kurova</title><style>
*{box-sizing:border-box}body{margin:0;background:#050505;color:#f5f5f5;font-family:Inter,system-ui,sans-serif}main{max-width:980px;margin:auto;padding:32px 20px 64px}
a{color:#fff}.card{background:#101010;border:1px solid #262626;border-radius:18px;padding:22px;margin:16px 0}.btn{display:inline-block;background:#fff;color:#000;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700;border:0;cursor:pointer}
.btn.ghost{background:#1a1a1a;color:#fff;border:1px solid #333}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
input,textarea{width:100%;background:#0a0a0a;color:#fff;border:1px solid #333;border-radius:10px;padding:11px;margin:6px 0 14px}label{font-size:14px;color:#ccc}
.switch{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid #222}.muted{color:#999}.raven{font-size:54px}
img.icon{width:52px;height:52px;border-radius:50%;vertical-align:middle;margin-right:12px;background:#222}header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
</style></head><body><main>${body}</main></body></html>`;
}
async function bodyJson(req: IncomingMessage) {
  let data = ''; for await (const chunk of req) { data += chunk; if (data.length > 20000) throw new Error('grande'); }
  return JSON.parse(data || '{}');
}

export function startDashboard(env: Env, client: KurovaClient) {
  const redirectUri = `${env.publicUrl}/auth/callback`;
  const invite = `https://discord.com/oauth2/authorize?client_id=${env.clientId}&scope=bot%20applications.commands&permissions=8`;
  const server = createServer(async (req, res) => {
    try {
      if (rateLimited(req)) return send(res, 429, 'Calma aí.');
      const url = new URL(req.url || '/', env.publicUrl);
      const session = readSession(req.headers.cookie, env.sessionSecret);

      if (url.pathname === '/health') return send(res, 200, 'Kurova online 🖤', 'text/plain; charset=utf-8');
      if (url.pathname === '/') {
        const online = client.isReady();
        return send(res, 200, layout('Início', `<div class="raven">🖤</div><h1>Kurova</h1>
        <p class="muted">Status: ${online ? `online em ${client.guilds.cache.size} servidor(es)` : 'iniciando…'}</p>
        <div class="card"><h2>Dashboard</h2><p>Entre com Discord e configure a Kurova nos seus servidores.</p>
        ${session ? `<a class="btn" href="/dashboard">Abrir dashboard</a> <a class="btn ghost" href="/auth/logout">Sair</a>` : `<a class="btn" href="/auth/login">Entrar com Discord</a>`}
        <a class="btn ghost" href="${invite}">Adicionar ao servidor</a></div>`));
      }
      if (url.pathname === '/auth/login') {
        if (!env.clientSecret) return send(res, 503, layout('Configuração pendente', `<h1>Quase lá</h1><div class="card"><p>O login ainda precisa do <b>DISCORD_CLIENT_SECRET</b> nas variáveis do Render e da redirect URI <code>${esc(redirectUri)}</code> no portal de desenvolvedores do Discord.</p><a class="btn" href="/">Voltar</a></div>`));
        const state = randomState();
        const auth = new URL('https://discord.com/oauth2/authorize');
        auth.search = new URLSearchParams({ client_id: env.clientId, redirect_uri: redirectUri, response_type: 'code', scope: 'identify guilds', state }).toString();
        return send(res, 302, '', 'text/plain', { Location: auth.toString(), 'Set-Cookie': `kurova_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600` });
      }
      if (url.pathname === '/auth/callback') {
        const code = url.searchParams.get('code'); const state = url.searchParams.get('state');
        const cookieState = req.headers.cookie?.match(/(?:^|;\s*)kurova_state=([^;]+)/)?.[1];
        if (!code || !state || state !== cookieState || !env.clientSecret) return send(res, 400, layout('Erro', '<h1>Login inválido</h1><a class="btn" href="/auth/login">Tentar de novo</a>'));
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: env.clientId, client_secret: env.clientSecret, grant_type: 'authorization_code', code, redirect_uri: redirectUri }) });
        if (!tokenRes.ok) return send(res, 502, layout('Erro', '<h1>Discord recusou o login</h1><p class="muted">Confira o client secret e a redirect URI.</p><a class="btn" href="/">Voltar</a>'));
        const tok: any = await tokenRes.json();
        const headers = { Authorization: `Bearer ${tok.access_token}` };
        const [u, g] = await Promise.all([fetch('https://discord.com/api/users/@me', { headers }), fetch('https://discord.com/api/users/@me/guilds', { headers })]);
        if (!u.ok || !g.ok) return send(res, 502, layout('Erro', '<h1>Não consegui ler sua conta</h1>'));
        const user: any = await u.json(); const guilds: any[] = await g.json();
        const s: Session = { user: { id: user.id, username: user.global_name || user.username, avatar: user.avatar }, guilds: guilds.map((x) => ({ id: x.id, name: x.name, icon: x.icon, permissions: x.permissions, owner: !!x.owner })), expires: Date.now() + 7 * 864e5 };
        const cookie = makeSession(s, env.sessionSecret);
        return send(res, 302, '', 'text/plain', { Location: '/dashboard', 'Set-Cookie': `kurova_session=${encodeURIComponent(cookie)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${7 * 86400}` });
      }
      if (url.pathname === '/auth/logout') { destroySession(req.headers.cookie); return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': 'kurova_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' }); }

      if (url.pathname === '/dashboard') {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const manageable = session.guilds.filter(canManage);
        const cards = manageable.map((g) => {
          const present = client.guilds.cache.has(g.id);
          const icon = g.icon ? `<img class="icon" src="https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png" alt="">` : '';
          return `<div class="card">${icon}<b>${esc(g.name)}</b><p class="muted">${present ? 'Kurova está neste servidor' : 'Kurova ainda não está aqui'}</p>${present ? `<a class="btn" href="/dashboard/${g.id}">Configurar</a>` : `<a class="btn ghost" href="${invite}&guild_id=${g.id}">Adicionar Kurova</a>`}</div>`;
        }).join('');
        return send(res, 200, layout('Dashboard', `<header><h1>Seus servidores</h1><span>${esc(session.user.username)} · <a href="/auth/logout">Sair</a></span></header><div class="grid">${cards || '<p class="muted">Nenhum servidor onde você é administrador.</p>'}</div>`));
      }
      const dashMatch = url.pathname.match(/^\/dashboard\/(\d+)$/);
      if (dashMatch) {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const guild = session.guilds.find((g) => g.id === dashMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return send(res, 403, layout('Sem acesso', '<h1>Sem acesso a este servidor</h1><a class="btn" href="/dashboard">Voltar</a>'));
        const cfg = await getGuildConfig(guild.id);
        const switches = MODULES.map((m) => `<div class="switch"><span>${m}</span><input type="checkbox" id="mod-${m}" ${cfg.modules[m] ? 'checked' : ''} style="width:auto"></div>`).join('');
        return send(res, 200, layout(guild.name, `<a href="/dashboard">← Servidores</a><h1>${esc(guild.name)}</h1>
        <div class="card"><h2>Módulos</h2>${switches}</div>
        <div class="card"><h2>Boas-vindas</h2>
        <label>ID do canal de boas-vindas<input id="welcomeChannelId" value="${esc(cfg.welcomeChannelId || '')}"></label>
        <label>Mensagem<textarea id="welcomeMessage" maxlength="500">${esc(cfg.welcomeMessage || '')}</textarea></label>
        <label>ID do canal de despedida<input id="goodbyeChannelId" value="${esc(cfg.goodbyeChannelId || '')}"></label>
        <label>Mensagem de despedida<textarea id="goodbyeMessage" maxlength="500">${esc(cfg.goodbyeMessage || '')}</textarea></label>
        <label>ID do cargo automático (autorole)<input id="autoroleId" value="${esc(cfg.autoroleId || '')}"></label>
        <button class="btn" onclick="save()">Salvar</button> <span id="msg" class="muted"></span></div>
        <script>const modules=${JSON.stringify(MODULES)};async function save(){const body={modules:{},welcomeChannelId:val('welcomeChannelId'),welcomeMessage:val('welcomeMessage'),goodbyeChannelId:val('goodbyeChannelId'),goodbyeMessage:val('goodbyeMessage'),autoroleId:val('autoroleId')};modules.forEach(m=>body.modules[m]=document.getElementById('mod-'+m).checked);const r=await fetch('/api/guilds/${guild.id}/config',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});document.getElementById('msg').textContent=r.ok?'Salvo.':'Erro ao salvar.';}function val(id){return document.getElementById(id).value}</script>`));
      }
      const apiMatch = url.pathname.match(/^\/api\/guilds\/(\d+)\/config$/);
      if (apiMatch) {
        if (!session) return json(res, 401, { error: 'login' });
        const guild = session.guilds.find((g) => g.id === apiMatch[1]);
        if (!guild || !canManage(guild) || !client.guilds.cache.has(guild.id)) return json(res, 403, { error: 'sem acesso' });
        if (req.method === 'GET') return json(res, 200, await getGuildConfig(guild.id));
        if (req.method === 'POST') return json(res, 200, await saveGuildConfig(sanitizeConfig(guild.id, await bodyJson(req))));
        return json(res, 405, { error: 'método' });
      }
      return send(res, 404, layout('404', '<h1>Não achei essa página</h1><a class="btn" href="/">Início</a>'));
    } catch (e) { logger.error('Dashboard:', e); return send(res, 500, 'Erro interno.'); }
  });
  server.listen(env.port, () => logger.info(`Dashboard + health na porta ${env.port}.`));
  return server;
}
