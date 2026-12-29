import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { Env } from '../config/env.js';
import type { KurovaClient } from '../structures/client.js';
import { attachMpOrder, expireStaleVipOrders, failVipOrder, getGuildConfig, getRanking, getVipOrder, getVipOrderByMpId, grantVipDays, listVipForBuyer, reserveVipOrder, saveGuildConfig, sanitizeConfig, setVipOrderStatus, validatePrefix, type VipOrderRow } from '../database/index.js';
import { VIP_PLANS, clampPixExpiry, pixExpiry, createPixOrder, getMpOrder, isVipPlan, mpConfigured, mpOrderMatches, mpOrderState, verifyMpSignature, type MpConfig, type MpOrder } from './vip.js';
import { randomUUID } from 'node:crypto';
import { ChannelType, MessageFlags, PermissionFlagsBits } from 'discord.js';
import { missingTicketPermissions, ticketPanelMessage } from './tickets.js';
import { parseConfig } from './ticket-message.js';
import { canManage, destroySession, makeSession, persistSession, randomState, resolveSession, verifyCsrf } from './auth.js';
import { PANEL_SECTIONS, SUPPORT_URL, commandsPage, faqPage, guildsPage, homePage, messagePage, panelPage, rankingPage, setupPage, statusPage, vipPage, vipPaymentPage, myVipPage, termsPage, refundPage, type PanelSection } from './views.js';
import { logger } from '../utils/logger.js';
import { resolveSiteLang, siteLangCookie, st } from '../locales/site/index.js';
import { isSafeAutorole } from './guildLogic.js';
import { FAVICON_32, FAVICON_180 } from './favicon.js';

const hits = new Map<string, { n: number; at: number }>();
function rateLimited(req: IncomingMessage, limit = 120) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'x').split(',')[0].trim().slice(0, 64);
  const now = Date.now();
  if (hits.size > 10000) { for (const [k, v] of hits) if (now - v.at > 60000) hits.delete(k); if (hits.size > 10000) hits.clear(); }
  const key = `${ip}:${limit}`; const h = hits.get(key);
  if (!h || now - h.at > 60000) { hits.set(key, { n: 1, at: now }); return false; }
  return ++h.n > limit;
}
function send(res: ServerResponse, code: number, body: string, type = 'text/html; charset=utf-8', extra: Record<string, string> = {}) {
  res.writeHead(code, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://cdn.discordapp.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()', ...extra }); res.end(body);
}
const json = (res: ServerResponse, code: number, obj: unknown) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8');
async function bodyJson(req: IncomingMessage) {
  if (!String(req.headers['content-type'] || '').includes('application/json')) throw Object.assign(new Error('content-type'), { status: 415 });
  let data = ''; for await (const chunk of req) { data += chunk; if (data.length > 20000) throw Object.assign(new Error('grande'), { status: 413 }); }
  try { const v = JSON.parse(data || '{}'); if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('obj'); return v; }
  catch { throw Object.assign(new Error('json'), { status: 400 }); }
}
async function bodyForm(req: IncomingMessage) {
  let data = ''; for await (const chunk of req) { data += chunk; if (data.length > 4000) break; }
  return new URLSearchParams(data);
}

export function startDashboard(env: Env, client: KurovaClient) {
  const baseUrl = (req: IncomingMessage) => env.publicUrl || (/^[a-z0-9-]+\.onrender\.com$/i.test(String(req.headers.host || '')) ? `https://${req.headers.host}` : 'https://kurova-bot.onrender.com');
  const invite = `https://discord.com/oauth2/authorize?client_id=${env.clientId}&scope=bot%20applications.commands&permissions=268528640`; // mínimas: ver canal, enviar msg, embeds, histórico, gerenciar mensagens (anti-spam) e cargos (autorole) — sem Administrador
  // Permissão conferida ao vivo no Discord (a da sessão pode ter até 7 dias).
  async function liveCanManage(guildId: string, userId: string) {
    const g = client.guilds.cache.get(guildId); if (!g) return false;
    if (g.ownerId === userId) return true;
    const member = g.members.cache.get(userId) || await g.members.fetch(userId).catch(() => null);
    return !!member && (member.permissions.has(PermissionFlagsBits.Administrator) || member.permissions.has(PermissionFlagsBits.ManageGuild));
  }

  const mpCfg: MpConfig = { accessToken: env.mpAccessToken, webhookSecret: env.mpWebhookSecret, environment: env.mpEnvironment, simulateApproved: env.mpSimulateApproved };
  const vipOrderJson = (o: VipOrderRow) => ({ id: o.id, guildId: o.guildId, plan: o.plan, amountCents: o.amountCents, status: o.status, qrCode: o.qrCode, qrCodeBase64: o.qrCodeBase64, pixExpiresAt: clampPixExpiry(o.createdAt, o.pixExpiresAt), vipExpiresAtAfter: o.vipExpiresAtAfter });
  // Consulta a order no Mercado Pago, confere referência/valor/servidor e
  // libera os dias uma única vez se aprovada. Usado pelo webhook e pelo
  // polling da tela de pagamento.
  async function syncVipOrder(order: VipOrderRow, mp: MpOrder): Promise<VipOrderRow> {
    if (!mpOrderMatches(mp, order)) { logger.error(`VIP: order MP não confere com pedido ${order.id}`); return order; }
    const state = mpOrderState(mp);
    if (state === 'approved') { await grantVipDays(order.id, mp.paymentId); }
    else if (state !== 'pending' && !order.grantedAt) { await setVipOrderStatus(order.id, state); }
    return (await getVipOrder(order.id)) || order;
  }
  const server = createServer(async (req, res) => {
    try {
      const sensitive = (req.url || '').startsWith('/auth/') || (req.url || '').startsWith('/api/');
      if (rateLimited(req, sensitive ? 30 : 120)) return send(res, 429, 'Calma aí.');
      const url = new URL(req.url || '/', baseUrl(req)); const redirectUri = `${baseUrl(req)}/auth/callback`;
      const { lang, setCookie: langCookie } = resolveSiteLang(url.searchParams.get('lang'), req.headers.cookie);
      const langHead: Record<string, string> = langCookie ? { 'Set-Cookie': siteLangCookie(lang) } : {};
      const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
      const session = await resolveSession(req.headers.cookie, env.sessionSecret);

      if (url.pathname === '/favicon-32.png' || url.pathname === '/favicon.ico') {
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
        return res.end(FAVICON_32);
      }
      if (url.pathname === '/apple-touch-icon.png' || url.pathname === '/favicon-180.png') {
        res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' });
        return res.end(FAVICON_180);
      }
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
        const hash = (v: any) => (typeof v === 'string' && /^a?_?[a-f0-9]+$/i.test(v) ? v : null);
        const s = { user: { id: String(user.id), username: String(user.global_name || user.username || '').slice(0, 80), avatar: hash(user.avatar) }, guilds: guilds.filter((x) => /^\d+$/.test(String(x.id))).map((x) => ({ id: String(x.id), name: String(x.name || '').slice(0, 100), icon: hash(x.icon), permissions: /^\d+$/.test(String(x.permissions)) ? String(x.permissions) : '0', owner: !!x.owner })), expires: Date.now() + 7 * 864e5 };
        const cookie = makeSession(s, env.sessionSecret);
        await persistSession(cookie);
        return send(res, 302, '', 'text/plain', { Location: '/dashboard', 'Set-Cookie': [`kurova_session=${encodeURIComponent(cookie)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${7 * 86400}`, 'kurova_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'] as never });
      }
      if (url.pathname === '/auth/logout') {
        if (req.method !== 'POST' || !session || !verifyCsrf(session, (await bodyForm(req)).get('_csrf'))) return send(res, 403, 'Forbidden', 'text/plain');
        await destroySession(req.headers.cookie); return send(res, 302, '', 'text/plain', { Location: '/', 'Set-Cookie': 'kurova_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0' });
      }

      if (url.pathname === '/dashboard') {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const manageable = session.guilds.filter(canManage);
        const presentIds = new Set(manageable.filter((g) => client.guilds.cache.has(g.id)).map((g) => g.id));
        return send(res, 200, guildsPage({ session, manageable, presentIds, invite, lang }), 'text/html; charset=utf-8', { ...langHead, 'Cache-Control': 'no-store' });
      }
      const dashMatch = url.pathname.match(/^\/dashboard\/(\d+)$/);
      if (dashMatch) {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const guild = session.guilds.find((g) => g.id === dashMatch[1]);
        if (!guild || !canManage(guild) || !(await liveCanManage(guild.id, session.user.id))) return send(res, 403, messagePage(t('noAccessTitle'), t('noAccess'), `<p class="muted">${t('noAccessDesc')}</p><a class="btn" href="/dashboard">${t('back')}</a>`, session, lang));
        const cfg = await getGuildConfig(guild.id);
        const wanted = url.searchParams.get('secao') || 'geral';
        const section: PanelSection = (PANEL_SECTIONS.some(([id]) => id === wanted) ? wanted : 'geral') as PanelSection;
        const discordGuild = client.guilds.cache.get(guild.id)!;
        const channels = [...discordGuild.channels.cache.values()]
          .filter((c) => c.type === ChannelType.GuildText || c.type === ChannelType.GuildAnnouncement)
          .sort((a, b) => a.position - b.position)
          .map((c) => ({ id: c.id, name: c.name }));
        const roles = [...discordGuild.roles.cache.values()]
          .filter((r) => r.id !== discordGuild.id && !r.managed && isSafeAutorole(r.permissions.bitfield))
          .sort((a, b) => b.position - a.position)
          .map((r) => ({ id: r.id, name: r.name }));
        const categories = [...discordGuild.channels.cache.values()]
          .filter((c) => c.type === ChannelType.GuildCategory)
          .sort((a, b) => a.position - b.position)
          .map((c) => ({ id: c.id, name: c.name }));
        const staffRoles = [...discordGuild.roles.cache.values()]
          .filter((r) => r.id !== discordGuild.id && !r.managed)
          .sort((a, b) => b.position - a.position)
          .map((r) => ({ id: r.id, name: r.name }));
        const permKey: Record<string, string> = { ManageChannels: 'permManageChannels', ViewChannel: 'permViewChannel', SendMessages: 'permSendMessages', ReadMessageHistory: 'permReadHistory', ManageMessages: 'permManageMessages' };
        const ticketWarnings = missingTicketPermissions(discordGuild).map((name) => t((permKey[name] || name) as never));
        const ranking = section === 'niveis' ? await getRanking(guild.id) : [];
        return send(res, 200, panelPage({ session, guild, cfg, section, channels, roles, ranking, lang, categories, staffRoles, ticketWarnings }), 'text/html; charset=utf-8', { ...langHead, 'Cache-Control': 'no-store' });
      }
      const apiMatch = url.pathname.match(/^\/api\/guilds\/(\d+)\/config$/);
      if (apiMatch) {
        if (!session) return json(res, 401, { error: 'login' });
        const guild = session.guilds.find((g) => g.id === apiMatch[1]);
        if (!guild || !canManage(guild) || !(await liveCanManage(guild.id, session.user.id))) return json(res, 403, { error: 'sem acesso' });
        if (req.method === 'GET') return json(res, 200, await getGuildConfig(guild.id));
        if (req.method === 'POST') {
          if (!verifyCsrf(session, req.headers['x-csrf-token'] as string | undefined)) return json(res, 403, { error: 'csrf' });
          const body = await bodyJson(req);
          if (validatePrefix(body?.prefix) === null) return json(res, 400, { error: t('prefixInvalid') });
          try {
            if (body?.ticketOpenMessage !== undefined) parseConfig(body.ticketOpenMessage);
            if (body?.ticketInsideMessage !== undefined) parseConfig(body.ticketInsideMessage);
          } catch { return json(res, 400, { error: 'mensagem de ticket inválida' }); }
          const cfg = sanitizeConfig(guild.id, body);
          const dg = client.guilds.cache.get(guild.id)!;
          // IDs precisam ser canais/cargo DESTE servidor (não de outro).
          for (const cid of [cfg.logChannelId, cfg.welcomeChannelId, cfg.goodbyeChannelId, cfg.levelUpChannelId, cfg.ticketChannelId, cfg.ticketLogChannelId]) {
            if (cid) { const ch = dg.channels.cache.get(cid);
              if (!ch || (ch.type !== ChannelType.GuildText && ch.type !== ChannelType.GuildAnnouncement)) return json(res, 400, { error: 'canal inválido' }); }
          }
          if (cfg.ticketCategoryId) { const cat = dg.channels.cache.get(cfg.ticketCategoryId);
            if (!cat || cat.type !== ChannelType.GuildCategory) return json(res, 400, { error: 'categoria inválida' }); }
          if (cfg.ticketStaffRoleId) { const role = dg.roles.cache.get(cfg.ticketStaffRoleId);
            if (!role || role.id === dg.id) return json(res, 400, { error: 'cargo da equipe inválido' }); }
          if (cfg.autoroleId) {
            const role = dg.roles.cache.get(cfg.autoroleId);
            if (!role || role.managed || role.id === dg.id || !isSafeAutorole(role.permissions.bitfield)) return json(res, 400, { error: 'cargo inválido ou com permissões perigosas' });
          }
          return json(res, 200, await saveGuildConfig(cfg));
        }
        return json(res, 405, { error: 'método' });
      }
      const publishMatch = url.pathname.match(/^\/api\/guilds\/(\d+)\/tickets\/publish$/);
      if (publishMatch) {
        if (req.method !== 'POST') return json(res, 405, { error: 'método' });
        if (!session) return json(res, 401, { error: 'login' });
        const guild = session.guilds.find((g) => g.id === publishMatch[1]);
        if (!guild || !canManage(guild) || !(await liveCanManage(guild.id, session.user.id))) return json(res, 403, { error: 'sem acesso' });
        if (!verifyCsrf(session, req.headers['x-csrf-token'] as string | undefined)) return json(res, 403, { error: 'csrf' });
        await bodyJson(req);
        const cfg = await getGuildConfig(guild.id);
        if (cfg.modules['tickets'] === false) return json(res, 400, { error: t('ticketPublishError') });
        if (!cfg.ticketChannelId || !cfg.ticketTypes.length) return json(res, 400, { error: t('ticketPublishError') });
        const dg = client.guilds.cache.get(guild.id)!;
        const channel = dg.channels.cache.get(cfg.ticketChannelId);
        if (!channel || !channel.isTextBased() || channel.isDMBased()) return json(res, 400, { error: t('ticketPublishError') });
        const me = dg.members.me;
        const perms = me ? channel.permissionsFor(me) : null;
        if (!perms?.has(PermissionFlagsBits.ViewChannel) || !perms?.has(PermissionFlagsBits.SendMessages)) {
          return json(res, 400, { error: t('ticketWarnPerms', { perms: `${t('permViewChannel')}, ${t('permSendMessages')}` }) });
        }
        const payload = ticketPanelMessage(cfg, dg.name);
        let message = cfg.ticketMessageId
          ? await channel.messages.fetch(cfg.ticketMessageId).catch(() => null) : null;
        if (message && message.author.id !== client.user?.id) message = null;
        // Discord não tira a flag Components V2 editando: formato mudou, apaga e publica outra.
        const oldIsV2 = !!message?.flags?.has?.(MessageFlags.IsComponentsV2);
        if (message && oldIsV2 !== (cfg.ticketOpenMessage.format === 'container')) {
          await message.delete().catch(() => undefined);
          message = null;
        }
        if (message) await message.edit(payload as never);
        else message = await channel.send(payload as never);
        cfg.ticketMessageId = message.id;
        await saveGuildConfig(cfg);
        return json(res, 200, { ok: true, messageId: message.id, channelId: channel.id });
      }

      if (url.pathname === '/termos') return send(res, 200, termsPage(session), 'text/html; charset=utf-8', langHead);
      if (url.pathname === '/reembolso') return send(res, 200, refundPage(session), 'text/html; charset=utf-8', langHead);
      if (url.pathname === '/vip') {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        const guilds = session.guilds.filter((g) => canManage(g) && client.guilds.cache.has(g.id)).map((g) => ({ id: g.id, name: g.name }));
        return send(res, 200, vipPage({ session, guilds, configured: mpConfigured(mpCfg), environment: mpCfg.environment, csrf: session.csrf, preselectGuildId: url.searchParams.get('servidor') || undefined }), 'text/html; charset=utf-8', { ...langHead, 'Cache-Control': 'no-store' });
      }

      const vipPayMatch = url.pathname.match(/^\/vip\/pagamento\/([0-9a-f-]{36})$/i);
      if (vipPayMatch) {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        await expireStaleVipOrders();
        const order = await getVipOrder(vipPayMatch[1]);
        if (!order) return send(res, 404, messagePage('404', t('notFoundPage'), `<a class="btn" href="/vip">VIP</a>`, session, lang));
        if (order.buyerId !== session.user.id && !(await liveCanManage(order.guildId, session.user.id))) return send(res, 403, messagePage(t('noAccessTitle'), t('noAccess'), `<p class="muted">${t('noAccessDesc')}</p>`, session, lang));
        const guildName = session.guilds.find((g) => g.id === order.guildId)?.name || client.guilds.cache.get(order.guildId)?.name || order.guildId;
        return send(res, 200, vipPaymentPage({ session, csrf: session.csrf, guildName, order: { ...order, pixExpiresAt: clampPixExpiry(order.createdAt, order.pixExpiresAt) } }), 'text/html; charset=utf-8', { ...langHead, 'Cache-Control': 'no-store' });
      }
      if (url.pathname === '/meu-vip') {
        if (!session) return send(res, 302, '', 'text/plain', { Location: '/auth/login' });
        await expireStaleVipOrders();
        const { subscriptions, orders } = await listVipForBuyer(session.user.id);
        const nameOf = (id: string) => session.guilds.find((g) => g.id === id)?.name || client.guilds.cache.get(id)?.name || id;
        return send(res, 200, myVipPage({ session, subscriptions: subscriptions.map((x) => ({ ...x, guildName: nameOf(x.guildId) })), orders: orders.map((o) => ({ id: o.id, guildName: nameOf(o.guildId), plan: o.plan, amountCents: o.amountCents, status: o.status, createdAt: o.createdAt, vipExpiresAtAfter: o.vipExpiresAtAfter })) }), 'text/html; charset=utf-8', { ...langHead, 'Cache-Control': 'no-store' });
      }
      if (url.pathname === '/api/vip/orders' && req.method === 'POST') {
        if (!session) return json(res, 401, { error: 'login' });
        if (!verifyCsrf(session, req.headers['x-csrf-token'] as string | undefined)) return json(res, 403, { error: 'csrf' });
        if (!mpConfigured(mpCfg)) return json(res, 503, { error: 'Pagamento ainda não configurado.' });
        const body = await bodyJson(req);
        const guildId = String(body?.guildId || '');
        if (!isVipPlan(body?.plan)) return json(res, 400, { error: 'Plano inválido.' });
        if (body?.terms !== true) return json(res, 400, { error: 'Aceite os termos para continuar.' });
        const email = String(body?.email || '').trim().slice(0, 254);
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(res, 400, { error: 'Informe um e-mail válido para o Pix.' });
        const guild = session.guilds.find((g) => g.id === guildId);
        if (!guild || !canManage(guild) || !(await liveCanManage(guildId, session.user.id))) return json(res, 403, { error: 'Só quem gerencia o servidor pode comprar.' });
        const plan = VIP_PLANS[body.plan as 'prata'|'diamante'];
        const reserved = await reserveVipOrder({ id: randomUUID(), guildId, buyerId: session.user.id, plan: body.plan, amountCents: plan.amountCents, payerEmail: email, idempotencyKey: randomUUID() });
        if (!reserved) return json(res, 503, { error: 'Banco indisponível.' });
        let order = reserved.order;
        if (order.mpOrderId) return json(res, 200, vipOrderJson(order)); // pendente igual já existe: reaproveita
        if (!reserved.created) return json(res, 409, { error: 'Já existe um Pix sendo gerado. Aguarde alguns segundos.' });
        try {
          const mp = await createPixOrder(mpCfg, { orderId: order.id, guildId, plan: body.plan, payerEmail: email, idempotencyKey: order.idempotencyKey });
          const expires = pixExpiry(new Date(), mp.expiresAt); // teto 30min, MP devolve ~24h
          order = (await attachMpOrder(order.id, { mpOrderId: mp.id, mpPaymentId: mp.paymentId, qrCode: mp.qrCode, qrCodeBase64: mp.qrCodeBase64, pixExpiresAt: expires })) || order;
          order = await syncVipOrder(order, mp);
        } catch (e) {
          await failVipOrder(order.id);
          logger.error('VIP: falha ao criar Pix no Mercado Pago:', (e as Error)?.message);
          return json(res, 502, { error: 'O Mercado Pago não gerou o Pix agora. Tente de novo.' });
        }
        return json(res, 200, vipOrderJson(order));
      }
      const vipOrderMatch = url.pathname.match(/^\/api\/vip\/orders\/([0-9a-f-]{36})$/i);
      if (vipOrderMatch && req.method === 'GET') {
        if (!session) return json(res, 401, { error: 'login' });
        let order = await getVipOrder(vipOrderMatch[1]);
        if (!order) return json(res, 404, { error: 'pedido não encontrado' });
        if (order.buyerId !== session.user.id && !(await liveCanManage(order.guildId, session.user.id))) return json(res, 403, { error: 'sem acesso' });
        if (order.status === 'pending' && order.mpOrderId && mpConfigured(mpCfg)) {
          try { order = await syncVipOrder(order, await getMpOrder(mpCfg, order.mpOrderId)); }
          catch { /* mantém o status salvo; webhook ainda pode confirmar */ }
        }
        if (order.status === 'pending' && order.pixExpiresAt && order.pixExpiresAt < new Date()) { await expireStaleVipOrders(); order = (await getVipOrder(order.id)) || order; }
        return json(res, 200, vipOrderJson(order));
      }
      if (url.pathname === '/webhooks/mercado-pago') {
        if (req.method !== 'POST') return json(res, 405, { error: 'método' });
        if (!mpCfg.webhookSecret || !mpCfg.accessToken) return json(res, 503, { error: 'não configurado' });
        let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 20000) break; }
        let payload: any = {}; try { payload = JSON.parse(raw || '{}'); } catch { /* corpo vazio */ }
        const dataId = url.searchParams.get('data.id') || (payload?.data?.id ? String(payload.data.id) : undefined);
        const ok = verifyMpSignature({ signatureHeader: req.headers['x-signature'] as string | undefined, requestId: req.headers['x-request-id'] as string | undefined, dataId, secret: mpCfg.webhookSecret });
        if (!ok) return json(res, 401, { error: 'assinatura inválida' });
        const type = String(payload?.type || url.searchParams.get('type') || '');
        if (!dataId || (type && type !== 'orders' && type !== 'order' && type !== 'payment')) return json(res, 200, { ok: true, ignored: true });
        try {
          const mp = await getMpOrder(mpCfg, dataId);
          const order = (mp.externalReference ? await getVipOrder(mp.externalReference) : null) || (await getVipOrderByMpId(mp.id));
          if (!order) { logger.error('VIP webhook: pedido não encontrado para a order recebida'); return json(res, 200, { ok: true }); }
          await syncVipOrder(order, mp);
        } catch (e) {
          logger.error('VIP webhook: falha ao consultar order:', (e as Error)?.message);
          return json(res, 502, { error: 'tente de novo' }); // MP reenvia
        }
        return json(res, 200, { ok: true });
      }
      const rankMatch = url.pathname.match(/^\/ranking\/(\d+)$/);
      if (rankMatch) {
        const discordGuild = client.guilds.cache.get(rankMatch[1]);
        if (!discordGuild) return send(res, 404, messagePage('404', t('notFoundGuild'), `<p class="muted">${t('notFoundGuildDesc')}</p><a class="btn" href="/">${t('navHome')}</a>`, session, lang));
        return send(res, 200, rankingPage({ session, guildName: discordGuild.name, ranking: await getRanking(discordGuild.id), lang }), 'text/html; charset=utf-8', langHead);
      }
      return send(res, 404, messagePage('404', t('notFoundPage'), `<a class="btn" href="/">${t('navHome')}</a>`, session, lang));
    } catch (e: any) { if (e?.status) return send(res, e.status, 'Requisição inválida.', 'text/plain'); logger.error('Dashboard:', e); return send(res, 500, 'Erro interno.'); }
  });
  server.listen(env.port, () => logger.info(`Dashboard + health na porta ${env.port}.`));
  return server;
}
