import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Collection, SlashCommandBuilder } from 'discord.js';
import { loadCommands, loadEvents, findComponent } from '../dist/handlers/loader.js';
import { dispatchInteraction } from '../dist/handlers/interaction.js';
import { KurovaClient } from '../dist/structures/client.js';

test('loader carrega comando de subpasta e ignora inválido', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kurova-'));
  await mkdir(join(dir, 'util'));
  await writeFile(join(dir, 'util', 'ping.js'), "export default { data: { name: 'ping' }, execute: async () => {} };");
  await writeFile(join(dir, 'quebrado.js'), 'export default { nada: true };');
  const client = new KurovaClient();
  assert.equal(await loadCommands(client, dir), 1);
  assert.ok(client.commands.has('ping'));
});

test('loader de eventos registra once/on', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'kurova-'));
  await writeFile(join(dir, 'ready.js'), "export default { name: 'ready', once: true, execute: () => {} };");
  const client = new KurovaClient();
  assert.equal(await loadEvents(client, dir), 1);
  assert.equal(client.listenerCount('ready'), 1);
});

test('dispatch chama comando e trata erro sem vazar stack', async () => {
  const client = new KurovaClient();
  let called = false;
  client.commands.set('ok', { data: new SlashCommandBuilder().setName('ok').setDescription('ok'), execute: async () => { called = true; } });
  client.commands.set('boom', { data: new SlashCommandBuilder().setName('boom').setDescription('boom'), execute: async () => { throw new Error('segredo'); } });
  const base = { isChatInputCommand: () => true, isButton: () => false, isAnySelectMenu: () => false, isModalSubmit: () => false, isRepliable: () => true, replied: false, deferred: false };
  await dispatchInteraction(client, { ...base, commandName: 'ok', reply: async () => {} });
  assert.ok(called);
  let reply;
  await dispatchInteraction(client, { ...base, commandName: 'boom', reply: async (p) => { reply = p; } });
  assert.match(reply.content, /erro/i);
  assert.doesNotMatch(reply.content, /segredo/);
});

test('componente casa por prefixo do customId', () => {
  const map = new Collection([['ticket:', { prefix: 'ticket:', execute: async () => {} }]]);
  assert.ok(findComponent(map, 'ticket:abrir'));
  assert.equal(findComponent(map, 'loja:abrir'), undefined);
});

import { canManage, makeSession, readSession } from '../dist/services/auth.js';
import { sanitizeConfig, defaultConfig } from '../dist/database/index.js';
test('canManage só admin/manage/owner', () => {
  assert.equal(canManage({permissions:'8',owner:false}), true);
  assert.equal(canManage({permissions:'32',owner:false}), true);
  assert.equal(canManage({permissions:'0',owner:true}), true);
  assert.equal(canManage({permissions:'1024',owner:false}), false);
});
test('sessão assinada valida e rejeita adulterada', () => {
  const c = makeSession({user:{id:'1',username:'v',avatar:null},guilds:[],expires:Date.now()+10000}, 'segredo-teste');
  assert.equal(readSession(`kurova_session=${encodeURIComponent(c)}`, 'segredo-teste').user.id, '1');
  assert.equal(readSession(`kurova_session=${encodeURIComponent(c+'x')}`, 'segredo-teste'), null);
});
test('sanitizeConfig limpa ids e módulos', () => {
  const cfg = sanitizeConfig('123', {modules:{economia:false, hack:true}, welcomeChannelId:'abc', autoroleId:'123456789', welcomeMessage:' oi '});
  assert.equal(cfg.modules.economia, false); assert.equal(cfg.modules.hack, undefined);
  assert.equal(cfg.welcomeChannelId, null); assert.equal(cfg.autoroleId, '123456789'); assert.equal(cfg.welcomeMessage, 'oi');
  assert.equal(defaultConfig('1').modules.tickets, true);
});

import { verifyCsrf } from '../dist/services/auth.js';
import { homePage, guildsPage } from '../dist/services/views.js';
test('CSRF aceita token da sessão e rejeita outro', () => {
  const c = makeSession({user:{id:'2',username:'v',avatar:null},guilds:[],expires:Date.now()+10000}, 'segredo-teste');
  const s = readSession(`kurova_session=${encodeURIComponent(c)}`, 'segredo-teste');
  assert.ok(s.csrf.length > 10);
  assert.equal(verifyCsrf(s, s.csrf), true);
  assert.equal(verifyCsrf(s, 'token-errado-do-mesmo-tamanho!!'), false);
  assert.equal(verifyCsrf(s, undefined), false);
});
test('home mostra status real, tema geométrico da Kurova e botões', () => {
  const html = homePage({online:true, guildCount:2, invite:'https://discord.com/oauth2/authorize?x=1', session:null});
  assert.match(html, /Online agora em 2 servidores/);
  assert.match(html, /Entrar com Discord/); assert.match(html, /Adicionar ao servidor/);
  assert.match(html, /#050505/); assert.match(html, /#101010/); assert.match(html, /#2a2a2a/); assert.match(html, /#f5f5f5/); assert.match(html, /Unbounded/); assert.match(html, /Inter/); assert.doesNotMatch(html, /#ff6fae|#a98bff|#120c1f|Baloo|Nunito/); assert.match(html, /k-logo-hero/); assert.match(html, /data:image\/webp;base64/); assert.match(html, /Economia/); assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}]/u);
  assert.match(homePage({online:false, guildCount:0, invite:'x', session:null}), /Offline/);
});
test('seleção só lista gerenciáveis com botão certo', () => {
  const session = {user:{id:'1',username:'v',avatar:null},guilds:[],expires:1,csrf:'x'};
  const manageable = [
    {id:'111',name:'Com Bot',icon:null,permissions:'32',owner:false},
    {id:'222',name:'Sem Bot',icon:'abc',permissions:'8',owner:false},
  ];
  const html = guildsPage({session, manageable, presentIds:new Set(['111']), invite:'https://invite'});
  assert.match(html, /Com Bot/); assert.match(html, /Abrir painel/);
  assert.match(html, /Sem Bot/); assert.match(html, /Adicionar Kurova/);
  assert.ok(html.indexOf('Com Bot') < html.indexOf('Sem Bot'));
});

import { commandsPage, statusPage, faqPage, panelPage } from '../dist/services/views.js';
test('páginas novas: comandos honesto, status real, faq, tema geométrico', () => {
  const cmd = commandsPage(null, 3);
  assert.match(cmd, /3 comandos/); assert.match(cmd, /Em breve/); assert.match(cmd, /Buscar comando ou módulo/);
  assert.match(cmd, /\/ajuda/); assert.match(cmd, /\/ping/); assert.match(cmd, /\/avatar/); assert.match(cmd, /Funcionando/);
  const st = statusPage({session:null, online:true, guildCount:2, uptimeMs:3661000, pingMs:42, commandCount:2});
  assert.match(st, /Online/); assert.match(st, /42 ms/); assert.match(st, /1h 1min/);
  assert.match(faqPage(null), /Perguntas frequentes/);
  for (const html of [cmd, st, faqPage(null)]) {
    assert.match(html, /#050505/); assert.doesNotMatch(html, /#ff6fae|#a98bff/);
    assert.match(html, /animtoggle/); assert.match(html, /prefers-reduced-motion/);
    assert.match(html, /data-page=/); assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}]/u);
  }
});
test('painel tem menu lateral e seções funcionais', () => {
  const session = {user:{id:'1',username:'v',avatar:null},guilds:[],expires:1,csrf:'tok'};
  const guild = {id:'111',name:'Servidor X',icon:null,permissions:'32',owner:true};
  const cfg = defaultConfig('111');
  const geral = panelPage({session, guild, cfg, section:'geral'});
  for (const label of ['Geral','Boas-vindas','Moderação','Cargo automático','Níveis e XP','Comandos']) assert.match(geral, new RegExp(label));
  assert.match(geral, /id="mod-economia"/); assert.match(geral, /Salvar/); assert.match(geral, /Você tem alterações não salvas/);
  const channels=[{id:'222',name:'geral'}]; const roles=[{id:'333',name:'Membro'}];
  assert.match(panelPage({session, guild, cfg, section:'moderacao', channels, roles}), /Anti-spam/);
  assert.doesNotMatch(panelPage({session, guild, cfg, section:'moderacao', channels, roles}), /Próxima etapa/);
  const bv = panelPage({session, guild, cfg, section:'boas-vindas', channels, roles});
  assert.match(bv, /welcomeChannelId/); assert.match(bv, /#geral/); assert.match(bv, /previewWelcome/);
  assert.match(panelPage({session, guild, cfg, section:'autorole', channels, roles}), /@Membro/);
  assert.match(panelPage({session, guild, cfg, section:'comandos', channels, roles}), /cmd-ajuda/);
  assert.match(panelPage({session, guild, cfg, section:'niveis', channels, roles, ranking:[{userId:'9',username:'Vitor',xp:120,level:1,messages:8}]}), /Vitor/);
  assert.match(panelPage({session, guild, cfg, section:'geral', channels, roles}), /logChannelId/);
});

import { checkMessage, isSpam, resetSpam, renderTemplate, xpReady } from '../dist/services/guildLogic.js';
import { levelForXp, xpForLevel } from '../dist/database/index.js';
import { rankingPage, setupPage } from '../dist/services/views.js';
test('moderação: anti-link, palavra bloqueada, módulo desligado', () => {
  const cfg = { ...defaultConfig('1'), antiLink: true, blockedWords: ['spamword'] };
  assert.equal(checkMessage(cfg, 'entra discord.gg/abc'), 'link');
  assert.equal(checkMessage(cfg, 'isso tem SPAMWORD aqui'), 'palavra');
  assert.equal(checkMessage(cfg, 'mensagem normal'), null);
  cfg.modules.moderacao = false;
  assert.equal(checkMessage(cfg, 'discord.gg/abc'), null);
});
test('anti-spam por janela e cooldown de XP', () => {
  resetSpam();
  let spammed = false;
  for (let i = 0; i < 6; i++) spammed = isSpam('g', 'u', 1000 + i * 100);
  assert.equal(spammed, true);
  assert.equal(isSpam('g', 'outro', 1000), false);
  assert.equal(xpReady('g2', 'u2', 0), true);
  assert.equal(xpReady('g2', 'u2', 30000), false);
  assert.equal(xpReady('g2', 'u2', 61000), true);
});
test('template boas-vindas e curva de nível', () => {
  assert.equal(renderTemplate('Oi {usuario}, bem-vindo ao {servidor} ({membros})', { usuario: '<@1>', servidor: 'X', membros: 42 }), 'Oi <@1>, bem-vindo ao X (42)');
  assert.equal(xpForLevel(1), 100); assert.equal(levelForXp(99), 0); assert.equal(levelForXp(100), 1); assert.equal(levelForXp(1000), 4);
});
test('sanitizeConfig etapa 3: prefixo, palavras, xp, toggles', () => {
  const cfg = sanitizeConfig('123', { prefix: '!!', language: 'xx', antiSpam: true, antiLink: 'sim', blockedWords: 'Foo\nbar, foo', xpPerMessage: 999, commandToggles: { ping: false, hack: false }, logChannelId: '123456789' });
  assert.equal(cfg.prefix, '!!'); assert.equal(cfg.language, 'pt-BR');
  assert.equal(cfg.antiSpam, true); assert.equal(cfg.antiLink, false);
  assert.deepEqual(cfg.blockedWords, ['foo', 'bar']);
  assert.equal(cfg.xpPerMessage, 100);
  assert.equal(cfg.commandToggles.ping, false); assert.equal(cfg.commandToggles.ajuda, true);
  assert.equal(cfg.commandToggles.hack, undefined);
  assert.equal(cfg.logChannelId, '123456789');
});
test('setup page lista os 2 passos e ranking mostra dados', () => {
  const setup = setupPage('https://kurova.onrender.com/auth/callback');
  assert.match(setup, /DISCORD_CLIENT_SECRET/); assert.match(setup, /auth\/callback/); assert.match(setup, /Redirects/);
  const rank = rankingPage({ session: null, guildName: 'Servidor X', ranking: [{ userId: '9', username: 'Vitor', xp: 120, level: 1, messages: 8 }] });
  assert.match(rank, /Vitor/); assert.match(rank, /120 XP/);
  assert.match(setup + rank, /#050505/); assert.doesNotMatch(setup + rank, /#ff6fae|#a98bff/);
});

import { kurovaEmoji, heartMascot } from '../dist/services/emojis.js';
test('9 emojis animados da Kurova aparecem e mexem', () => {
  const home = homePage({online:true, guildCount:2, invite:'x', session:null});
  for (const name of ['heart','coin','star','shield','envelope','ticket','gear','bell','check']) {
    assert.match(kurovaEmoji(name, 64), new RegExp(`k-emoji--${name}`));
    assert.match(kurovaEmoji(name, 64), /width="64"/);
    assert.match(home, new RegExp(`k-emoji--${name}`));
  }
  for (const anim of ['heartbeat','coinspin','starjump','shieldsway','flapopen','ticketfloat','gearspin','bellswing','checkmark','logofloat','fogdrift','meshdrift'])
    assert.match(home, new RegExp(`@keyframes ${anim}`));
  assert.match(home, /k-logo-hero/); assert.match(heartMascot(), /k-f1/); assert.doesNotMatch(home, /k-pupils|k-face/);
  assert.match(home, /hero-logo-wrap/); assert.match(home, /class="fog/); assert.match(home, /mesh/);
  assert.doesNotMatch(home, /rise-heart|star-dot|class="moon"/);
  assert.doesNotMatch(home, /[\u{1F300}-\u{1FAFF}]/u);
});

test('spec expandida: cards, filtros, copiar, permissoes, menu mobile', () => {
  const home = homePage({online:true, guildCount:2, invite:'https://discord.com/oauth2/authorize?permissions=268528640', session:null});
  assert.match(home, /#101010/); assert.match(home, /não<\/b> pede Administrador/);
  assert.match(home, /Gerenciar mensagens/); assert.match(home, /menubtn/); assert.match(home, /loaderhide/);
  assert.doesNotMatch(home, /promessa vazia|sem fingir/);
  const cmd = commandsPage(null, 2);
  assert.match(cmd, /data-filter="economia"/); assert.match(cmd, /data-copy="\/ajuda"/); assert.match(cmd, /Copiar comando/);
  assert.match(cmd, /Em breve/); assert.doesNotMatch(cmd, /promessa vazia|sem fingir/);
  const st = statusPage({session:null, online:true, guildCount:2, uptimeMs:1000, pingMs:30, commandCount:2});
  assert.match(st, /Atualizado em/); assert.match(st, /30 ms/);
});

test('ajustes: logo original, menu uma linha, avatar, rodapé, título 3 linhas', () => {
  const session = {user:{id:'1',username:'vitor',avatar:'abc'},guilds:[],expires:1,csrf:'x'};
  const home = homePage({online:true, guildCount:2, invite:'https://discord.com/oauth2/authorize?permissions=268528640', session});
  assert.match(home, /flex-wrap:nowrap/);
  assert.match(home, /id="usermenu"/);
  const dd = home.slice(home.indexOf('user-dropdown'));
  assert.match(dd, /Meus servidores/); assert.match(dd, /Sair/);
  // animtoggle só no rodapé, com texto visível
  assert.equal((home.match(/id="animtoggle"/g) || []).length, 1);
  assert.ok(home.indexOf('id="animtoggle"') > home.indexOf('<footer>'));
  assert.match(home, /<span>Animações ligadas<\/span>/);
  assert.doesNotMatch(home, /sr-only">Animações/);
  // título em 3 linhas
  assert.match(home, /<h1>A Kurova cuida<br>do seu servidor,<br>do seu jeito\.<\/h1>/);
  // topo marca economia/tickets em breve; sem promessa vazia; sem K solto em Economia
  assert.match(home, /Economia e tickets: <b>em breve<\/b>/);
  assert.doesNotMatch(home, /promessa vazia/);
  assert.doesNotMatch(home, />K<\/h3>|>K\s*Economia|Economia\s*K</);
  // convite permissões mínimas listadas, sem permissions=8
  assert.doesNotMatch(home, /permissions=8(?!\d)/);
  for (const perm of ['Ver canais','Enviar mensagens','Gerenciar mensagens','Gerenciar cargos','histórico'])
    assert.match(home, new RegExp(perm));
  // logo sem quadrado: sem border-radius na logo/hero
  assert.doesNotMatch(home, /k-logo-hero\{[^}]*border-radius/);
});

import { validatePrefix } from '../dist/database/index.js';
import { parsePrefixCommand, isMentionOnly } from '../dist/services/prefix.js';
import ajudaCmd from '../dist/commands/utilidades/ajuda.js';
import pingCmd from '../dist/commands/utilidades/ping.js';
test('prefixo: validação 1-5 sem espaços', () => {
  assert.equal(validatePrefix('!'), '!');
  assert.equal(validatePrefix('k!'), 'k!');
  assert.equal(validatePrefix('12345'), '12345');
  assert.equal(validatePrefix('123456'), null);
  assert.equal(validatePrefix(''), null);
  assert.equal(validatePrefix('a b'), null);
  assert.equal(validatePrefix(' !'), null);
  assert.equal(validatePrefix(null), null);
  assert.equal(sanitizeConfig('1', { prefix: 'k?' }).prefix, 'k?');
  assert.equal(sanitizeConfig('1', { prefix: 'com espaço' }).prefix, '!');
  assert.equal(defaultConfig('1').prefix, '!');
});
test('prefixo: parse de comando e menção sozinha', () => {
  assert.deepEqual(parsePrefixCommand('!ajuda', '!'), { name: 'ajuda', args: [] });
  assert.deepEqual(parsePrefixCommand('k!PING agora', 'k!'), { name: 'ping', args: ['agora'] });
  assert.equal(parsePrefixCommand('ajuda', '!'), null);
  assert.equal(parsePrefixCommand('!', '!'), null);
  assert.equal(parsePrefixCommand('! ajuda', '!')?.name, 'ajuda');
  assert.equal(isMentionOnly('<@123>', '123'), true);
  assert.equal(isMentionOnly('<@!123>', '123'), true);
  assert.equal(isMentionOnly('<@123> oi', '123'), false);
  assert.equal(isMentionOnly('<@999>', '123'), false);
});
test('ajuda/ping: mesma função run gera container V2', async () => {
  const client = new KurovaClient();
  let payload;
  await pingCmd.run({ userId: '1', guildId: null, reply: async (p) => { payload = p; } }, client);
  const json = payload.components[0].toJSON();
  assert.equal(json.type, 17);
  assert.equal(json.accent_color, undefined);
  let payload2;
  await ajudaCmd.run({ userId: '42', guildId: null, reply: async (p) => { payload2 = p; } }, client);
  const text = JSON.stringify(payload2.components[0].toJSON());
  assert.match(text, /◆ Central da Kurova/);
  assert.match(text, /ajuda:42:inicio/);
  assert.equal(payload2.components[0].toJSON().accent_color, 0x000000);
});
test('painel geral mostra campo prefixo com exemplo', () => {
  const session = {user:{id:'1',username:'v',avatar:null},guilds:[],expires:1,csrf:'tok'};
  const guild = {id:'111',name:'Servidor X',icon:null,permissions:'32',owner:true};
  const cfg = { ...defaultConfig('111'), prefix: 'k!' };
  const html = panelPage({session, guild, cfg, section:'geral'});
  assert.match(html, /id="prefix" value="k!"/);
  assert.match(html, /prefixExample/);
  assert.match(html, /k!ajuda/);
  assert.match(html, /1 a 5 caracteres, sem espaços/);
  assert.doesNotMatch(html, /type="hidden" id="prefix"/);
});

import { t, normalizeLocale, descriptionLocalizations, LOCALES } from '../dist/locales/index.js';
import ptBR from '../dist/locales/pt-BR.js';
import enUS from '../dist/locales/en-US.js';
import esES from '../dist/locales/es-ES.js';
import { centralContainer, pingContainer } from '../dist/services/central.js';
test('idiomas: três arquivos completos, mesmas chaves', () => {
  assert.deepEqual(LOCALES, ['pt-BR', 'en-US', 'es-ES']);
  const keys = Object.keys(ptBR).sort();
  assert.deepEqual(Object.keys(enUS).sort(), keys);
  assert.deepEqual(Object.keys(esES).sort(), keys);
  for (const table of [ptBR, enUS, esES])
    for (const v of Object.values(table)) assert.ok(v.trim().length > 0);
});
test('idiomas: tradução, variáveis e fallback pt-BR', () => {
  assert.equal(t('pt-BR', 'button.panel'), 'Abrir painel');
  assert.equal(t('en-US', 'button.panel'), 'Open dashboard');
  assert.equal(t('es-ES', 'button.panel'), 'Abrir panel');
  assert.match(t('en-US', 'prefix.mention', { prefix: 'k!' }), /k!ajuda/);
  assert.equal(normalizeLocale('es-ES'), 'es-ES');
  assert.equal(normalizeLocale('fr-FR'), 'pt-BR');
  assert.equal(normalizeLocale(null), 'pt-BR');
  assert.equal(t('xx', 'button.support'), 'Suporte');
  assert.equal(t('en-US', 'chave.que.nao.existe'), 'chave.que.nao.existe');
  assert.equal(sanitizeConfig('1', { language: 'es-ES' }).language, 'es-ES');
  assert.equal(sanitizeConfig('1', { language: 'en-US' }).language, 'en-US');
  assert.equal(defaultConfig('1').language, 'pt-BR');
});
test('idiomas: central/ping e descrições slash nos três', () => {
  for (const [lang, title, ph] of [['pt-BR','Central da Kurova','Início'],['en-US','Kurova Central','Home'],['es-ES','Central de Kurova','Inicio']]) {
    const cfg = { ...defaultConfig('1'), language: lang };
    const text = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', cfg }).toJSON());
    assert.match(text, new RegExp(title)); assert.match(text, new RegExp(ph));
    const ping = JSON.stringify(pingContainer({ avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', pingMs: 42, cfg }).toJSON());
    assert.match(ping, /42 ms/);
  }
  // visual /ajuda: sem coração, prefixo real, descrições, utilidades
  const cfgK = { ...defaultConfig('1'), prefix: 'k!' };
  const home = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', cfg: cfgK }).toJSON());
  assert.doesNotMatch(home, /heart|♥|🖤/);
  assert.match(home, /Prefixo: `k!`/); assert.match(home, /Também funciona com `\/`/);
  assert.match(home, /Sistemas/); assert.doesNotMatch(home, /"label":"VIP"/);
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'comandos', cfg: cfgK }).toJSON());
  assert.match(util, /"value":"utilidades"/); assert.match(util, /Utilidades/);
  assert.match(util, /k!ajuda/); assert.match(util, /k!ping/); assert.match(util, /k!avatar/);
  const cfgNoUtil = { ...defaultConfig('1'), commandToggles: { ajuda: false, ping: false, avatar: false, banner: false } };
  const homeNoUtil = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', cfg: cfgNoUtil }).toJSON());
  assert.doesNotMatch(homeNoUtil.split('Módulos ativos:')[1].split('"')[0], /Utilidades/);
  for (const [lang, pref, slash] of [['en-US','Prefix:','Also works with'],['es-ES','Prefijo:','También funciona con']]) {
    const txt = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', cfg: { ...defaultConfig('1'), language: lang, prefix: 'k!' } }).toJSON());
    assert.match(txt, new RegExp(pref)); assert.match(txt, new RegExp(slash));
  }
  const loc = descriptionLocalizations('slash.ajuda.description');
  assert.deepEqual(Object.keys(loc).sort(), ['en-US', 'es-ES', 'pt-BR']);
  assert.match(ajudaCmd.data.toJSON().description_localizations['es-ES'], /Central de Kurova/);
  assert.match(pingCmd.data.toJSON().description_localizations['en-US'], /latency/);
});
test('painel geral oferece os três idiomas', () => {
  const session = {user:{id:'1',username:'v',avatar:null},guilds:[],expires:1,csrf:'tok'};
  const guild = {id:'111',name:'Servidor X',icon:null,permissions:'32',owner:true};
  const cfg = { ...defaultConfig('111'), language: 'es-ES' };
  const html = panelPage({session, guild, cfg, section:'geral'});
  assert.match(html, /value="es-ES" selected/);
  assert.match(html, /Español/);
});
test('idioma do site: seletor, cookie e páginas nos três idiomas', async () => {
  const { st, resolveSiteLang } = await import('../dist/locales/site/index.js');
  const pt = (await import('../dist/locales/site/pt-BR.js')).default;
  const en = (await import('../dist/locales/site/en-US.js')).default;
  const es = (await import('../dist/locales/site/es-ES.js')).default;
  assert.deepEqual(Object.keys(en).sort(), Object.keys(pt).sort());
  assert.deepEqual(Object.keys(es).sort(), Object.keys(pt).sort());
  assert.equal(st('en-US', 'navHome'), 'Home');
  assert.equal(st('xx', 'navHome'), 'Início');
  assert.deepEqual(resolveSiteLang('es-ES', 'kurova_lang=en-US'), { lang: 'es-ES', setCookie: true });
  assert.deepEqual(resolveSiteLang(null, 'a=1; kurova_lang=en-US'), { lang: 'en-US', setCookie: false });
  assert.deepEqual(resolveSiteLang(null, null), { lang: 'pt-BR', setCookie: false });
  const homeEn = homePage({online:true, guildCount:2, invite:'x', session:null, lang:'en-US'});
  assert.match(homeEn, /<html lang="en-US">/); assert.doesNotMatch(homeEn, /<select class="langsel"/);
  assert.match(homeEn, /id="langbtn"[^>]*aria-haspopup="menu"[^>]*aria-expanded="false"/);
  assert.match(homeEn, /id="langlist" role="menu"[^>]*hidden/);
  assert.match(homeEn, /data-lang="pt-BR"[^>]*>.*Português/); assert.match(homeEn, /data-lang="en-US"[^>]*>.*English/); assert.match(homeEn, /data-lang="es-ES"[^>]*>.*Español/);
  assert.match(homeEn, /aria-checked="true" data-lang="en-US"|data-lang="en-US"[^>]*aria-checked="true"|aria-checked="true"[^>]*data-lang="en-US"/);
  assert.match(homeEn, /\.lang-list\{[^}]*background:#101010;border:1px solid #2a2a2a;border-radius:10px/);
  assert.match(homeEn, /select\{color-scheme:dark\}/);
  assert.match(homeEn, /Escape/);
  assert.match(homeEn, /Online now in 2 servers/); assert.match(homeEn, /What Kurova does/);
  assert.doesNotMatch(homeEn, /O que a Kurova faz/);
  assert.match(commandsPage(null, 2, 'es-ES'), /Comandos de Kurova/);
  assert.match(statusPage({session:null, online:true, guildCount:2, uptimeMs:1000, pingMs:30, commandCount:2, lang:'en-US'}), /How Kurova is doing/);
  assert.match(faqPage(null, 'es-ES'), /Preguntas frecuentes/);
  const session = {user:{id:'1',username:'v',avatar:null},guilds:[],expires:1,csrf:'tok'};
  const guild = {id:'111',name:'Servidor X',icon:null,permissions:'32',owner:true};
  const cfg = defaultConfig('111');
  const panelEn = panelPage({session, guild, cfg, section:'geral', lang:'en-US'});
  assert.match(panelEn, /Server modules/); assert.match(panelEn, /id="prefix"/); assert.match(panelEn, /id="language"/);
  assert.match(panelEn, /You have unsaved changes/);
  // idioma do site não muda o idioma do bot salvo na config
  assert.equal(cfg.language, 'pt-BR');
});

// --- Segurança (revisão 2026-12-29) ---
test('autorole seguro: cargo com poder é recusado', async () => {
  const { isSafeAutorole } = await import('../dist/services/guildLogic.js');
  const { PermissionFlagsBits } = await import('discord.js');
  assert.equal(isSafeAutorole(0n), true);
  assert.equal(isSafeAutorole(PermissionFlagsBits.SendMessages), true);
  assert.equal(isSafeAutorole(PermissionFlagsBits.Administrator), false);
  assert.equal(isSafeAutorole(PermissionFlagsBits.ManageRoles), false);
  assert.equal(isSafeAutorole(PermissionFlagsBits.MentionEveryone), false);
  assert.equal(isSafeAutorole(PermissionFlagsBits.BanMembers), false);
});
test('safeJson não deixa fechar script (nome de servidor malicioso)', async () => {
  const { safeJson, panelPage } = await import('../dist/services/views.js');
  assert.ok(!safeJson('</script><script>alert(1)').includes('</script>'));
});
test('canManage com permissão malformada não quebra', async () => {
  const { canManage } = await import('../dist/services/auth.js');
  assert.equal(canManage({ id:'1', name:'x', icon:null, permissions:'lixo', owner:false }), false);
});
test('dashboard: logout POST+CSRF, headers, IDs do servidor, permissão ao vivo', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/services/dashboard.ts', import.meta.url), 'utf8');
  assert.match(src, /req\.method !== 'POST'.*verifyCsrf/s);
  assert.match(src, /Content-Security-Policy/);
  assert.match(src, /liveCanManage/);
  assert.match(src, /canal inválido/);
  assert.match(src, /isSafeAutorole\(role\.permissions/);
  const add = await readFile(new URL('../src/events/guildMemberAdd.ts', import.meta.url), 'utf8');
  assert.match(add, /allowedMentions: \{ parse: \[\], users: \[member\.id\], roles: \[\] \}/);
});

import avatarCmd, { avatarContainer } from '../dist/commands/utilidades/avatar.js';
test('avatar: 4096, formatos, menu global/servidor, pedido por, i18n e toggle', () => {
  const mkUser = (avatar) => ({ id: '111111111111111111', displayName: 'Vitor', username: 'vitor', avatar,
    displayAvatarURL: ({ size, extension }) => `https://cdn.discordapp.com/avatars/111/${avatar}.${extension}?size=${size}` });
  // sem avatar de servidor: sem menu, sem GIF, sem subtítulo
  for (const [lang, title, req] of [['pt-BR','Avatar de Vitor','Pedido por Vitor'],['en-US',"Vitor's avatar",'Requested by Vitor'],['es-ES','Avatar de Vitor','Pedido por Vitor']]) {
    const json = avatarContainer({ user: mkUser('abc'), lang, requesterId: '2', requesterName: 'Vitor' }).toJSON();
    assert.equal(json.type, 17); assert.equal(json.accent_color, undefined);
    const text = JSON.stringify(json);
    assert.match(text, new RegExp(title.replace("'", "\\'"))); assert.match(text, new RegExp(req));
    assert.match(text, /size=4096/); assert.doesNotMatch(text, /tamanho grande|large size|Abrir imagem|Open image/);
    assert.ok(json.components.some((c) => c.type === 12)); // MediaGallery
    for (const f of ['PNG','JPG','WEBP']) assert.match(text, new RegExp(`"label":"${f}"`));
    assert.doesNotMatch(text, /"label":"GIF"/);
    assert.ok(!json.components.some((c) => JSON.stringify(c).includes('avatar:2:'))); // sem menu
  }
  // com avatar de servidor animado: menu presente, GIF, troca de view muda URL
  const base = { user: mkUser('abc'), lang: 'pt-BR', requesterId: '2', requesterName: 'Vitor', guildId: '999', guildAvatarHash: 'a_xyz' };
  const guildView = JSON.stringify(avatarContainer(base).toJSON());
  assert.match(guildView, /avatar:2:111111111111111111:999/);
  assert.match(guildView, /Deste servidor/); assert.match(guildView, /"label":"GIF"/);
  assert.match(guildView, /guilds\/999\/users\/111111111111111111\/avatars\/a_xyz\.gif\?size=4096/);
  const globalView = JSON.stringify(avatarContainer({ ...base, view: 'global' }).toJSON());
  assert.match(globalView, /avatars\/111\/abc\.png\?size=4096/);
  assert.doesNotMatch(globalView, /"label":"GIF"/); // global não animado
  const data = avatarCmd.data.toJSON();
  assert.equal(data.name, 'avatar');
  assert.equal(data.options[0].name, 'membro'); assert.equal(data.options[0].required, false);
  assert.match(data.description_localizations['en-US'], /avatar/);
  assert.equal(defaultConfig('1').commandToggles.avatar, true);
  assert.equal(sanitizeConfig('1', { commandToggles: { avatar: false } }).commandToggles.avatar, false);
});

import bannerCmd, { bannerContainer } from '../dist/commands/utilidades/banner.js';
test('banner: container V2 sem accent, MediaGallery, botão, sem banner, i18n e toggle', () => {
  const mk = (banner) => ({ id: '111111111111111111', displayName: 'Vitor', username: 'vitor', banner,
    bannerURL: ({ size, extension }) => banner ? `https://cdn.discordapp.com/banners/111/${banner}.${extension}?size=${size}` : null });
  for (const [lang, title, open, none] of [
    ['pt-BR','Banner de Vitor','Abrir imagem','Esse usuário não tem banner.'],
    ['en-US',"Vitor's banner",'Open image','This user has no banner.'],
    ['es-ES','Banner de Vitor','Abrir imagen','Este usuario no tiene banner.']]) {
    const json = bannerContainer(mk('abc'), lang).toJSON();
    assert.equal(json.type, 17); assert.equal(json.accent_color, undefined);
    const text = JSON.stringify(json);
    assert.match(text, new RegExp(title.replace("'","\\'"))); assert.match(text, new RegExp(open));
    assert.match(text, /banners\/111\/abc\.png\?size=4096/);
    assert.ok(json.components.some((c) => c.type === 12)); // MediaGallery
    const empty = JSON.stringify(bannerContainer(mk(null), lang).toJSON());
    assert.match(empty, new RegExp(none.replace('.','\\.')));
    assert.doesNotMatch(empty, /MediaGallery|banners\//);
  }
  // animado usa gif
  assert.match(JSON.stringify(bannerContainer(mk('a_xyz'), 'pt-BR').toJSON()), /a_xyz\.gif\?size=4096/);
  const data = bannerCmd.data.toJSON();
  assert.equal(data.name, 'banner');
  assert.equal(data.options[0].name, 'membro'); assert.equal(data.options[0].required, false);
  assert.match(data.description_localizations['en-US'], /banner/);
  assert.equal(defaultConfig('1').commandToggles.banner, true);
  assert.equal(sanitizeConfig('1', { commandToggles: { banner: false } }).commandToggles.banner, false);
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'comandos', cfg: { ...defaultConfig('1'), prefix: 'k!' } }).toJSON());
  assert.match(util, /k!banner/);
});

test('userinfo removido: só ajuda, ping, avatar e banner', async () => {
  const { COMMANDS } = await import('../dist/database/index.js');
  assert.deepEqual([...COMMANDS], ['ajuda', 'ping', 'avatar', 'banner']);
  assert.equal(defaultConfig('1').commandToggles.userinfo, undefined);
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'comandos', cfg: { ...defaultConfig('1'), prefix: 'k!' } }).toJSON());
  assert.doesNotMatch(util, /userinfo/);
});

test('tickets etapa 1: config, tipos até 5, painel e container de abertura', async () => {
  const { sanitizeTicketTypes, DEFAULT_TICKET_TYPES } = await import('../dist/database/index.js');
  assert.equal(DEFAULT_TICKET_TYPES.length, 3);
  const many = sanitizeTicketTypes([
    { name: ' A ', description: 'x'.repeat(150) }, { name: 'a', description: 'dup' },
    { name: 'B' }, { name: 'C' }, { name: 'D' }, { name: 'E' }, { name: 'F' }, { name: '' },
  ]);
  assert.equal(many.length, 5);
  assert.equal(many[0].name, 'A'); assert.equal(many[0].description.length, 100);
  assert.deepEqual(sanitizeTicketTypes('lixo'), DEFAULT_TICKET_TYPES);
  const cfg = sanitizeConfig('123', {
    ticketChannelId: '111111111', ticketCategoryId: '222222222',
    ticketStaffRoleId: '333333333', ticketLogChannelId: '444444444',
    ticketMessage: ' Abre aí ', ticketTypes: [{ name: 'Suporte', description: 'Ajuda' }],
    ticketMessageId: 'abc',
  });
  assert.equal(cfg.ticketChannelId, '111111111');
  assert.equal(cfg.ticketCategoryId, '222222222');
  assert.equal(cfg.ticketStaffRoleId, '333333333');
  assert.equal(cfg.ticketLogChannelId, '444444444');
  assert.equal(cfg.ticketMessage, 'Abre aí');
  assert.deepEqual(cfg.ticketTypes, [{ name: 'Suporte', description: 'Ajuda' }]);
  assert.equal(cfg.ticketMessageId, null);
  // painel: seção tickets com toggle, selects, tipos e Publicar
  const { panelPage } = await import('../dist/services/views.js');
  const session = { user: { id: '9', username: 'Vitor', avatar: null }, guilds: [], csrf: 'x', expires: Date.now() + 1e6 };
  const guild = { id: '123', name: 'Teste', icon: null, permissions: '8', owner: true };
  const html = panelPage({ session, guild, cfg, section: 'tickets',
    channels: [{ id: '111111111', name: 'abrir-ticket' }, { id: '444444444', name: 'logs' }],
    categories: [{ id: '222222222', name: 'Tickets' }],
    staffRoles: [{ id: '333333333', name: 'Equipe' }],
    ticketWarnings: ['Gerenciar canais'] });
  for (const needle of ['mod-tickets', 'ticketChannelId', 'ticketCategoryId', 'ticketStaffRoleId',
    'ticketLogChannelId', 'ticketOpenText', 'ticketTypeName0', 'ticketTypeDesc4',
    'ticketPublishBtn', 'Publicar', 'Gerenciar canais', 'Suporte']) assert.match(html, new RegExp(needle));
  const htmlEn = panelPage({ session, guild, cfg, section: 'tickets', lang: 'en-US' });
  assert.match(htmlEn, /Support tickets/); assert.match(htmlEn, /Publish/);
  // container de abertura V2 sem accent, menu ticket:open com os tipos
  const { ticketPanelContainer } = await import('../dist/services/tickets.js');
  for (const [lang, title] of [['pt-BR', 'Tickets de suporte'], ['en-US', 'Support tickets'], ['es-ES', 'Tickets de soporte']]) {
    const json = ticketPanelContainer(sanitizeConfig('123', { language: lang, ticketMessage:'Abre aí', ticketTypes:[{name:'Suporte',description:'Ajuda'}] })).toJSON();
    assert.equal(json.type, 17); assert.equal(json.accent_color, undefined);
    const text = JSON.stringify(json);
    assert.match(text, new RegExp(title)); assert.match(text, /ticket:open/); assert.match(text, /Suporte/);
  }
});

test('tickets etapa 2+3: boas-vindas configurável, botões, menções e i18n', async () => {
  const { ticketWelcomeContainer, ticketWelcomeMessage, ticketWelcomeSnapshot, sanitizeMentions, applyTicketVars, buildTranscript, parseButtonEmoji } = await import('../dist/services/tickets.js');
  const { sanitizeButtonEmoji } = await import('../dist/database/index.js');
  for (const [lang, claim, close, title] of [['pt-BR','Assumir','Fechar','Atendimento'],['en-US','Claim','Close','Support'],['es-ES','Asumir','Cerrar','Atención']]) {
    const cfg = sanitizeConfig('123', { language: lang });
    const json = ticketWelcomeContainer(cfg, { authorId:'111', typeName:'Dúvida', subject:'Ajuda', description:'Preciso de ajuda', guildName:'Teste' }).toJSON();
    assert.equal(json.type, 17); assert.equal(json.accent_color, undefined);
    const text = JSON.stringify(json);
    assert.match(text, /ticket:claim/); assert.match(text, /ticket:close/);
    assert.match(text, new RegExp(claim)); assert.match(text, new RegExp(close));
    assert.match(text, new RegExp(title)); assert.match(text, /◆/);
    assert.match(text, /> Preciso de ajuda/);
    assert.match(text, /\*\*Ajuda\*\*/); assert.match(text, /-# Aberto por|-# Opened by|-# Abierto por/);
    assert.doesNotMatch(text, /Ticket de/); assert.match(text, /"style":2/); assert.doesNotMatch(text, /"disabled":true/);
  }
  // customizado + título vazio + variáveis + menções neutralizadas
  const cfg = sanitizeConfig('123', {
    ticketWelcomeTitle: '', ticketWelcomeText: 'Oi {usuario} @everyone <@&999> {servidor}',
    ticketClaimLabel: 'Pegar', ticketClaimEmoji: '🙋', ticketCloseEmoji: 'lixo',
    ticketClaimedText: 'Com {atendente}',
  });
  assert.equal(cfg.ticketWelcomeTitle, '');
  assert.equal(cfg.ticketClaimEmoji, '🙋'); assert.equal(cfg.ticketCloseEmoji, null);
  assert.equal(sanitizeButtonEmoji('<:ok:123456789>'), '<:ok:123456789>');
  assert.deepEqual(parseButtonEmoji('<:ok:123456789>'), { animated:false, name:'ok', id:'123456789' });
  assert.deepEqual(parseButtonEmoji('<a:spin:123456789>'), { animated:true, name:'spin', id:'123456789' });
  assert.equal(parseButtonEmoji('🙋'), '🙋'); assert.equal(parseButtonEmoji('lixo'), null);
  const emojiJson = JSON.stringify(ticketWelcomeContainer(sanitizeConfig('123',{ticketClaimEmoji:'<a:spin:123456789>',ticketCloseEmoji:'<:ok:987654321>'}),{authorId:'111',typeName:'Bug',subject:'x',description:'y'}).toJSON());
  assert.match(emojiJson, /"id":"123456789","name":"spin","animated":true/);
  assert.match(emojiJson, /"id":"987654321","name":"ok","animated":false/);
  const text = JSON.stringify(ticketWelcomeContainer(cfg, {
    authorId:'111', typeName:'Bug', subject:'@here erro', description:'<@&555> quebrou', guildName:'Srv',
  }).toJSON());
  assert.doesNotMatch(text, /Atendimento/);
  assert.match(text, /Pegar/); assert.match(text, /@\\u200beveryone|@\u200beveryone/);
  assert.doesNotMatch(text, /<@&999>/); assert.doesNotMatch(text, /<@&555>/);
  assert.equal(sanitizeMentions('@everyone <@&1>'), '@\u200beveryone <@&\u200b1>');
  assert.equal(applyTicketVars('{assunto}', {usuario:'',tipo:'',assunto:'{usuario}',descricao:'',atendente:'',servidor:''}), '{usuario}');
  // assumido: botão cinza desativado "Assumido" + status configurado
  const claimedJson = ticketWelcomeContainer(cfg, { authorId:'111', typeName:'Bug', subject:'Erro', description:'x', claimedBy:'222', guildName:'Srv' }).toJSON();
  const claimed = JSON.stringify(claimedJson);
  assert.match(claimed, /Com 222/); assert.doesNotMatch(claimed, /<@222>/); assert.match(claimed, /Assumido/);
  assert.match(claimed, /"disabled":true/); assert.match(claimed, /"style":2/); assert.match(claimed, /"style":4/);
  // estilo embed preto vs container, snapshot mantém estilo
  const embedCfg = sanitizeConfig('123', { ticketStyle:'embed', ticketWelcomeText:'Oi @everyone' });
  assert.equal(embedCfg.ticketStyle, 'embed');
  assert.equal(sanitizeConfig('123', { ticketStyle:'lixo' }).ticketStyle, 'container');
  assert.equal(ticketWelcomeSnapshot(embedCfg).ticketStyle, 'embed');
  const em = ticketWelcomeMessage(embedCfg, { authorId:'111', typeName:'Bug', subject:'@here erro', description:'<@&555> x', guildName:'Srv' });
  assert.equal(em.embeds[0].toJSON().color, 0);
  assert.equal(em.flags, undefined);
  const emJson = JSON.stringify(em.embeds[0].toJSON()) + JSON.stringify(em.components[0].toJSON());
  assert.doesNotMatch(emJson, /<@&555>/); assert.match(emJson, /ticket:claim/); assert.match(emJson, /ticket:close/);
  const cm = ticketWelcomeMessage(sanitizeConfig('123', {}), { authorId:'111', typeName:'Bug', subject:'x', description:'y' });
  assert.ok(cm.flags); assert.equal(cm.embeds, undefined);
  // transcrição
  const file = buildTranscript('Cabeçalho', [{ authorTag:'a#1', createdAt:new Date(0), content:'oi', attachments:['https://x/y.png'] }]);
  assert.equal(file.name, 'transcricao.txt');
  // painel: campos, variáveis, prévia, restaurar
  const { panelPage } = await import('../dist/services/views.js');
  const session = { user: { id: '9', username: 'Vitor', avatar: null }, guilds: [], csrf: 'x', expires: Date.now() + 1e6 };
  const guild = { id: '123', name: 'Teste', icon: null, permissions: '8', owner: true };
  const html = panelPage({ session, guild, cfg: sanitizeConfig('123', {}), section: 'tickets' });
  for (const needle of ['ticketOpenFormat','ticketOpenColor','ticketOpenNoColor','ticketOpenTitle','ticketOpenText','ticketOpenPreview',
    'ticketInsideFormat','ticketInsideColor','ticketInsideNoColor','ticketInsideTitle','ticketInsideText','ticketInsidePreview',
    'ticketTranscriptNotice','ticketClaimedText','ticketCloseConfirmText','ticketClaimLabel','ticketCloseEmoji','ticketRestoreBtn',
    'ticketSaveBtn','ticketPublishBtn','ticketAddTypeBtn','ticketTypeCard4','Configuração','Mensagens','Tipos','Mensagem de abertura',
    'Restaurar padrão','tk-subject','{usuario}','{atendente}','◆ Atendimento','cdn.discordapp.com/emojis/'])
    assert.match(html, new RegExp(needle.replace(/[{}]/g, '\\$&')));
  for (const key of ['tickets.modal.title','tickets.alreadyOpen','tickets.created','tickets.staffOnly','tickets.defaultTitle','tickets.defaultCloseConfirm','tickets.closedDm'])
    for (const lang of ['pt-BR','en-US','es-ES']) assert.notEqual(t(lang, key, {type:'X',channel:'#x',user:'@x'}), key);
});

test('ticket-message: parseConfig, buildTicketMessage e migração', async () => {
  const { parseConfig, buildTicketMessage } = await import('../dist/services/ticket-message.js');
  const { ticketPanelMessage } = await import('../dist/services/tickets.js');
  assert.deepEqual(parseConfig({ format:'embed', color:'#AABBCC', title:' Oi ', text:' texto ' }),
    { format:'embed', color:'#aabbcc', title:'Oi', text:'texto' });
  assert.equal(parseConfig({ format:'container', color:null, title:'', text:'' }).color, null);
  assert.equal(parseConfig({ format:'container', color:'', title:'', text:'' }).color, null);
  assert.throws(() => parseConfig({ format:'lixo' }), /formato/);
  assert.throws(() => parseConfig({ format:'embed', color:'red' }), /cor/);
  assert.throws(() => parseConfig({ format:'embed', color:'#12345' }), /cor/);
  const vars = { usuario:'2nqx', tipo:'Bug', assunto:'Erro', descricao:'x', atendente:'Equipe', servidor:'Srv' };
  const cont = buildTicketMessage({ format:'container', color:'#112233', title:'Oi {usuario}', text:'@everyone {servidor}' }, vars);
  assert.ok(cont.flags); assert.equal(cont.components[0].toJSON().accent_color, 0x112233);
  assert.doesNotMatch(JSON.stringify(cont.components[0].toJSON()), /@everyone|<@2nqx>/);
  const emb = buildTicketMessage({ format:'embed', color:null, title:'', text:'Oi {usuario}' }, vars);
  assert.equal(emb.flags, undefined); assert.equal(emb.embeds[0].toJSON().color, undefined);
  assert.equal(emb.embeds[0].toJSON().title, undefined);
  assert.match(emb.embeds[0].toJSON().description, /Oi 2nqx/);
  // migração dos campos antigos + configs separadas salvas
  const legacy = sanitizeConfig('123', { ticketMessage:'Texto antigo', ticketStyle:'embed', ticketWelcomeTitle:'Título antigo', ticketWelcomeText:'Boas-vindas antigas' });
  assert.equal(legacy.ticketOpenMessage.text, 'Texto antigo');
  assert.equal(legacy.ticketInsideMessage.format, 'embed');
  assert.equal(legacy.ticketInsideMessage.color, '#000000');
  assert.equal(legacy.ticketInsideMessage.title, 'Título antigo');
  const sep = sanitizeConfig('123', {
    ticketOpenMessage:{ format:'embed', color:'#ff0000', title:'Abertura', text:'Escolha' },
    ticketInsideMessage:{ format:'container', color:null, title:'', text:'Dentro {usuario}' },
  });
  assert.equal(sep.ticketOpenMessage.format, 'embed'); assert.equal(sep.ticketInsideMessage.format, 'container');
  assert.equal(sep.ticketInsideMessage.title, '');
  const panel = ticketPanelMessage(sep, 'Srv');
  assert.equal(panel.flags, undefined); assert.equal(panel.embeds[0].toJSON().color, 0xff0000);
  assert.match(JSON.stringify(panel.components[0].toJSON()), /ticket:open/);
});

import { createHmac } from 'node:crypto';
import { VIP_PLANS, verifyMpSignature, parseMpOrder, mpOrderState, mpOrderMatches, nextVipExpiry, createPixOrder, mpErrorDetail, pixExpiry, clampPixExpiry } from '../dist/services/vip.js';
import { vipPage, vipPaymentPage, myVipPage, termsPage, refundPage } from '../dist/services/views.js';
test('VIP: preços só no servidor, Prata 7,90 e Diamante 14,90 por 30 dias', () => {
  assert.equal(VIP_PLANS.prata.amountCents, 790);
  assert.equal(VIP_PLANS.diamante.amountCents, 1490);
  assert.equal(VIP_PLANS.prata.days, 30);
});
test('VIP: assinatura do webhook valida e rejeita adulterada', () => {
  const secret = 'segredo-webhook-teste';
  const manifest = 'id:ord123;request-id:req-1;ts:1704908010;';
  const v1 = createHmac('sha256', secret).update(manifest).digest('hex');
  const header = `ts=1704908010,v1=${v1}`;
  assert.equal(verifyMpSignature({ signatureHeader: header, requestId: 'req-1', dataId: 'ORD123', secret }), true);
  assert.equal(verifyMpSignature({ signatureHeader: header, requestId: 'req-2', dataId: 'ORD123', secret }), false);
  assert.equal(verifyMpSignature({ signatureHeader: header, requestId: 'req-1', dataId: 'ORD999', secret }), false);
  assert.equal(verifyMpSignature({ signatureHeader: undefined, requestId: 'req-1', dataId: 'ORD123', secret }), false);
  assert.equal(verifyMpSignature({ signatureHeader: header, requestId: 'req-1', dataId: 'ORD123', secret: undefined }), false);
});
test('VIP: parse da order Pix e estados', () => {
  const o = parseMpOrder({ id: 'ORD1', status: 'action_required', status_detail: 'waiting_transfer', external_reference: 'pedido-1', total_amount: '7.90', transactions: { payments: [{ id: 'PAY1', amount: '7.90', status: 'action_required', payment_method: { id: 'pix', qr_code: 'copia-cola', qr_code_base64: 'aW1n' } }] } });
  assert.equal(o.qrCode, 'copia-cola'); assert.equal(o.totalCents, 790);
  assert.equal(mpOrderState(o), 'pending');
  assert.equal(mpOrderState({ ...o, status: 'processed', statusDetail: 'accredited', paymentStatus: 'approved' }), 'approved');
  assert.equal(mpOrderState({ ...o, status: 'expired', statusDetail: 'expired' }), 'expired');
});
test('VIP: conferência referência/valor/servidor antes de liberar', () => {
  const order = { id: 'pedido-1', guildId: '111', plan: 'prata', amountCents: 790 };
  const base = parseMpOrder({ id: 'ORD1', status: 'processed', external_reference: 'pedido-1', total_amount: '7.90', metadata: { guild_id: '111', plan: 'prata' }, transactions: { payments: [] } });
  assert.equal(mpOrderMatches(base, order), true);
  assert.equal(mpOrderMatches({ ...base, totalCents: 1490 }, order), false);
  assert.equal(mpOrderMatches({ ...base, externalReference: 'outro' }, order), false);
  assert.equal(mpOrderMatches({ ...base, metadata: { guild_id: '222', plan: 'prata' } }, order), false);
});
test('VIP: mesmo plano soma dias, vencido recomeça', () => {
  const now = new Date('2026-12-29T00:00:00Z');
  const active = { plan: 'prata', expiresAt: new Date('2027-01-10T00:00:00Z') };
  assert.equal(nextVipExpiry(now, active, 'prata').toISOString(), '2027-02-09T00:00:00.000Z');
  assert.equal(nextVipExpiry(now, { plan: 'prata', expiresAt: new Date('2026-12-01T00:00:00Z') }, 'prata').toISOString(), '2027-01-28T00:00:00.000Z');
  assert.equal(nextVipExpiry(now, null, 'diamante').toISOString(), '2027-01-28T00:00:00.000Z');
});
test('VIP: criação Pix manda valor do servidor, idempotência e payload mínimo oficial', async () => {
  let seen;
  const fakeFetch = async (url, init) => { seen = { url, init }; return { ok: true, json: async () => ({ id: 'ORD1', status: 'action_required', external_reference: 'p1', total_amount: '14.90', transactions: { payments: [{ id: 'PAY1', payment_method: { qr_code: 'cc', qr_code_base64: 'aW1n' } }] } }) }; };
  const cfg = { accessToken: 'token-teste', webhookSecret: 's', environment: 'test', simulateApproved: true };
  const o = await createPixOrder(cfg, { orderId: 'p1', guildId: '111', plan: 'diamante', payerEmail: 'a@b.com', idempotencyKey: 'idem-1' }, fakeFetch);
  const body = JSON.parse(seen.init.body);
  assert.equal(seen.url, 'https://api.mercadopago.com/v1/orders');
  assert.equal(seen.init.headers['X-Idempotency-Key'], 'idem-1');
  assert.equal(body.total_amount, '14.90');
  // Payload mínimo oficial: sem expiration_time (modo manual),
  // description nem metadata, que o MP recusava com 400.
  assert.deepEqual(Object.keys(body).sort(), ['external_reference', 'payer', 'processing_mode', 'total_amount', 'transactions', 'type']);
  assert.equal(body.processing_mode, 'automatic');
  assert.equal(body.payer.first_name, 'APRO'); // simulação só em teste
  assert.equal(o.qrCode, 'cc');
  const prod = { ...cfg, environment: 'production' };
  await createPixOrder(prod, { orderId: 'p1', guildId: '111', plan: 'prata', payerEmail: 'a@b.com', idempotencyKey: 'idem-2' }, fakeFetch);
  assert.equal(JSON.parse(seen.init.body).payer.first_name, undefined);
});
test('VIP: erro do MP capturado sanitizado (errors[], cause, error_description)', async () => {
  assert.match(mpErrorDetail({ errors: [{ code: 'bad_request', message: 'payer email invalido a@b.com' }] }), /bad_request.*payer email invalido \[e-mail\]/);
  assert.match(mpErrorDetail({ cause: [{ code: 4390, description: 'payer forbidden' }] }), /4390.*payer forbidden/);
  assert.match(mpErrorDetail({ error: 'invalid_token', error_description: 'token APP_USR-1234567890abcdef' }), /invalid_token/);
  assert.match(mpErrorDetail({ error: 'invalid_token', error_description: 'token APP_USR-1234567890abcdef' }), /\[token\]/);
  assert.doesNotMatch(mpErrorDetail({ message: 'x'.repeat(80) }), /x{40}/);
  const cfg = { accessToken: 'token-teste', webhookSecret: 's', environment: 'test', simulateApproved: false };
  const failFetch = async () => ({ ok: false, status: 400, json: async () => ({ errors: [{ code: 'invalid', message: 'campo payer' }] }) });
  await assert.rejects(
    createPixOrder(cfg, { orderId: 'p1', guildId: '111', plan: 'prata', payerEmail: 'a@b.com', idempotencyKey: 'idem-3' }, failFetch),
    /Mercado Pago respondeu 400: invalid \| campo payer/,
  );
});
test('VIP: telas de pagamento, meu VIP, termos e reembolso', () => {
  const session = { user: { id: '1', username: 'v', avatar: null }, guilds: [], expires: Date.now() + 10000, csrf: 'csrf-teste' };
  const html = vipPage({ session, guilds: [{ id: '111', name: 'Servidor <x>' }], configured: false, environment: 'test', csrf: 'csrf-teste' });
  assert.match(html, /R\$ 7,90/); assert.match(html, /R\$ 14,90/);
  assert.match(html, /\/vip\/pagamento\//); // gerar redireciona pra tela separada
  const pay = vipPaymentPage({ session, csrf: 'csrf-teste', guildName: 'Servidor <x>', order: { id: '11111111-1111-4111-8111-111111111111', guildId: '111', plan: 'prata', amountCents: 790, status: 'pending', qrCode: 'copia<cola', qrCodeBase64: 'aW1n', pixExpiresAt: new Date(Date.now()+1800000), payerEmail: 'a@b.com' } });
  assert.match(pay, /Tempo para pagar/); assert.match(pay, /Math\.min\(1800/); // contador nunca passa de 30:00
  const now=new Date(); assert.equal(pixExpiry(now,new Date(now.getTime()+864e5).toISOString()).getTime(),now.getTime()+1800000); // MP 24h -> teto 30min
  assert.equal(clampPixExpiry(now,new Date(now.getTime()+864e5)).getTime(),now.getTime()+1800000);
  const approved=vipPaymentPage({ session, csrf:'csrf-teste', guildName:'S', order:{ id:'11111111-1111-4111-8111-111111111111', guildId:'111', plan:'prata', amountCents:790, status:'approved', qrCode:'x', qrCodeBase64:'aW1n', pixExpiresAt:new Date(Date.now()+864e5), payerEmail:'a@b.com' } });
  assert.match(approved,/id="vip-pay-box" hidden/); assert.match(approved,/Pagamento aprovado/); assert.match(pay, /id="vip-countdown"/); assert.match(pay, /Copiar código/); assert.match(pay, /Gerar outro Pix/);
  assert.match(pay, /\/meu-vip/); assert.match(pay, /copia&lt;cola/); assert.doesNotMatch(pay, /copia<cola/);
  assert.match(html, /id="vip-error" class="vip-error" role="alert" hidden/); // erro destacado, não muted
  assert.match(html, /\.vip-error\{[^}]*border:2px solid #ff5a5a/);
  assert.match(html, /Servidor &lt;x&gt;/); assert.doesNotMatch(html, /Servidor <x>/);
  assert.match(myVipPage({ session, subscriptions: [], orders: [] }), /Meu VIP/);
  assert.match(termsPage(session), /Termos do VIP/);
  assert.match(refundPage(session), /Reembolso/);
});
test('VIP: rotas com login, CSRF, permissão e webhook assinado', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../src/services/dashboard.ts', import.meta.url), 'utf8');
  assert.match(src, /\/webhooks\/mercado-pago/);
  assert.match(src, /pagamento/);
  assert.match(src, /verifyMpSignature/);
  assert.match(src, /liveCanManage\(guildId, session\.user\.id\)/);
  assert.match(src, /verifyCsrf\(session, req\.headers\['x-csrf-token'\]/);
  const db = await readFile(new URL('../src/database/index.ts', import.meta.url), 'utf8');
  assert.match(db, /vip_orders_one_pending/);
  assert.match(db, /granted_at/);
  assert.doesNotMatch(src, /console\.log\(.*mpAccessToken/);
});
test('central nova: botões inline, ativo azul, sistemas/site/vip', () => {
  const cfg = { ...defaultConfig('111'), prefix: 'k!', ticketChannelId: '999', autoroleId: '888' };
  const av = 'https://cdn.discordapp.com/embed/avatars/0.png';
  const home = centralContainer({ userId: '1', avatarUrl: av, cfg }).toJSON();
  assert.equal(home.accent_color, 0x000000);
  assert.ok(home.components.length <= 10);
  const row = home.components.find((c) => c.type === 1);
  assert.deepEqual(row.components.map((b) => b.label), ['Início', 'Comandos', 'Sistemas', 'Site']);
  assert.equal(row.components[0].style, 1); // ativo azul
  assert.equal(row.components[1].style, 2); // cinza
  const sis = JSON.stringify(centralContainer({ userId: '1', avatarUrl: av, category: 'sistemas', cfg }).toJSON());
  for (const name of ['Tickets', 'Moderação', 'Boas-vindas', 'Cargo automático', 'Níveis e XP']) assert.match(sis, new RegExp(name));
  assert.match(sis, /configurado/);
  const site = JSON.stringify(centralContainer({ userId: '1', avatarUrl: av, category: 'site', cfg }).toJSON());
  assert.match(site, /\/dashboard/); assert.match(site, /\/status/); assert.match(site, /discord\.gg/);
  const vip = JSON.stringify(centralContainer({ userId: '1', avatarUrl: av, category: 'vip', cfg, vip: { configured: true, plan: 'prata', expiresAt: new Date(Date.now() + 864e5) } }).toJSON());
  assert.match(vip, /R\$ 7,90/); assert.match(vip, /R\$ 14,90/); assert.match(vip, /\/vip\?servidor=111/);
  assert.match(vip, /"label":"VIP"/);
});
