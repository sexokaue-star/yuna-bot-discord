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
test('ajuda/ping: mesma função run gera container V2 sem accent', async () => {
  const client = new KurovaClient();
  let payload;
  await pingCmd.run({ userId: '1', guildId: null, reply: async (p) => { payload = p; } }, client);
  const json = payload.components[0].toJSON();
  assert.equal(json.type, 17);
  assert.equal(json.accent_color, undefined);
  let payload2;
  await ajudaCmd.run({ userId: '42', guildId: null, reply: async (p) => { payload2 = p; } }, client);
  const text = JSON.stringify(payload2.components[0].toJSON());
  assert.match(text, /Central da Kurova/);
  assert.match(text, /ajuda:42/);
  assert.match(text, /Escolha uma categoria/);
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
  for (const [lang, title, ph] of [['pt-BR','Central da Kurova','Escolha uma categoria'],['en-US','Kurova Central','Choose a category'],['es-ES','Central de Kurova','Elige una categoría']]) {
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
  assert.match(home, /Prefixo:\*\* `k!`/); assert.match(home, /Também funciona com `\/`/);
  assert.match(home, /Visão geral da Kurova/); assert.match(home, /Ajuda, ping, avatar, banner e userinfo do servidor/);
  assert.match(home, /"value":"utilidades"/); assert.match(home, /Utilidades/);
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'utilidades', cfg: cfgK }).toJSON());
  assert.match(util, /k!ajuda/); assert.match(util, /k!ping/); assert.match(util, /k!avatar/);
  const cfgNoUtil = { ...defaultConfig('1'), commandToggles: { ajuda: false, ping: false, avatar: false, banner: false, userinfo: false } };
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
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'utilidades', cfg: { ...defaultConfig('1'), prefix: 'k!' } }).toJSON());
  assert.match(util, /k!banner/);
});

import userinfoCmd, { loadingEmbed, errorEmbed, userinfoPayload, MENU_VIEWS, badgeNames, checkBoostAcrossGuilds, relativeAge, formatDate, parseGuildTag, EMBED_COLOR } from '../dist/commands/utilidades/userinfo.js';
test('userinfo: carregamento, resultado, erro, i18n e toggle', async () => {
  for (const [lang, loading, err] of [
    ['pt-BR', /Buscando informações de Vitor\.\.\./, /Não consegui buscar/],
    ['en-US', /Fetching information for Vitor\.\.\./, /couldn't fetch/],
    ['es-ES', /Buscando información de Vitor\.\.\./, /No pude buscar/]]) {
    const lj = loadingEmbed('Vitor', lang).toJSON();
    assert.equal(lj.color, 0x000000);
    assert.match(JSON.stringify(lj), loading);
    assert.match(JSON.stringify(lj), /kurova_loading/);
    assert.match(JSON.stringify(errorEmbed(lang).toJSON()), err);
  }
  const user = { id: '111111111111111111', username: 'vitor', displayName: 'Vitor', bot: false,
    createdAt: new Date('2020-01-01T00:00:00Z'), displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/111/abc.png?size=256' };
  const member = { displayName: 'Vitor', premiumSince: new Date('2026-01-01T00:00:00Z'), joinedAt: new Date('2024-01-01T00:00:00Z'),
    displayAvatarURL: () => 'https://cdn.discordapp.com/avatars/111/abc.png?size=256',
    guild: { id: '999' },
    roles: { cache: new Map([['999', { id: '999', name: '@everyone', position: 0 }],
      ['1', { id: '1', name: 'Membro', position: 1 }]]) } };
  const richUser = { ...user, flags: { toArray: () => ['ActiveDeveloper', 'HypeSquadOnlineHouse1', 'Spammer'] },
    primaryGuild: { tag: 'KUR', identityEnabled: true }, hexAccentColor: '#a98bff', banner: 'abc',
    bannerURL: () => null, avatar: 'abc' };
  assert.deepEqual(badgeNames(richUser, member), ['Active Developer', 'HypeSquad Bravery', 'Nitro (?)', 'Server Booster']);
  assert.match(relativeAge(new Date('2021-05-27T00:00:00Z'), 'pt-BR', new Date('2026-12-28T00:00:00Z')), /5 anos 7 meses/);
  const base = { user: richUser, member, xp: { xp: 250, level: 3 }, lang: 'pt-BR',
    requesterId: user.id, requesterName: 'Vitor', guildId: '999', views: 18 };
  const payload = userinfoPayload(base);
  const json = payload.embeds[0].toJSON();
  assert.equal(json.color, 0x000000); assert.equal(json.author.name, 'Vitor');
  assert.ok(json.thumbnail.url); assert.equal(json.footer.text.includes('Visualizações: 18'), true);
  const text = JSON.stringify({ content: payload.content, embed: json, components: payload.components.map((c) => c.toJSON()) });
  assert.match(text, /Vitor/); assert.match(text, /111111111111111111/);
  assert.match(text, /Menção/); assert.match(text, /<@111111111111111111>/);
  assert.match(text, /Insígnias/); assert.match(text, /<:badge_activedev:1587318580658049166>/); assert.match(text, /<:badge_bravery:1587318593572573376>/); assert.match(text, /<:badge_nitro:1587321078902947870>/); assert.match(text, /<:badge_booster:1587321089032454165>/);
  assert.doesNotMatch(text, /Active Developer|HypeSquad Bravery|Nitro \(\?\)|Server Booster/); // só imagem, sem nome
  assert.doesNotMatch(text, /✦ \*\*Insígnias\*\*/);
  assert.match(text, /Conta criada em/); assert.match(text, /Entrou no servidor em/);
  assert.match(text, /Comando executado por: Vitor \| Visualizações: 18/);
  assert.match(text, /Mais informações\./);
  assert.deepEqual(MENU_VIEWS, ['avatar', 'banner', 'boostEvolution', 'nitroEvolution', 'guildTag', 'colors', 'oldNames', 'oldAvatars', 'oldBanners', 'lastMessages', 'lastCall', 'servers', 'viewHistory']);
  assert.doesNotMatch(text, /"label":"(Cargos|Nível e XP|Perfil)"/);
  for (const opt of ['Nomes anteriores', 'Ícones antigos', 'Banners antigos', 'Últimas mensagens', 'Última call', 'Servidores', 'Histórico de visualizações']) {
    assert.match(text, new RegExp(opt));
  }
  assert.doesNotMatch(text, /privou o perfil/);
  assert.doesNotMatch(text, /Histórico próprio da Kurova/); // nota de privacidade fora da vista principal
  assert.match(text, /`vitor`/); assert.match(text, /`111111111111111111`/);
  assert.match(text, /-# .*Informações de perfil como \*\*bio\*\*/); assert.match(text, /-# .*histórico da Kurova começa agora/); assert.ok(json.timestamp);
  assert.doesNotMatch(text, /quinta-feira|segunda-feira/); // data sem dia da semana
  assert.equal(formatDate(new Date('2021-05-27T14:48:00Z'), 'pt-BR'), '27 de maio de 2021, às 11:48');
  assert.deepEqual(badgeNames({ flags: null, publicFlags: { toArray: () => ['HypeSquadOnlineHouse3'] } }), ['HypeSquad Balance']);
  assert.deepEqual(badgeNames({ flags: { toArray: () => ['ActiveDeveloper'] }, publicFlags: { toArray: () => ['ActiveDeveloper'] }, avatar: 'a_anim', banner: null }, { premiumSince: new Date() }), ['Active Developer', 'Nitro (?)', 'Server Booster']);
  assert.deepEqual(badgeNames({ flags: { toArray: () => [] }, avatar: 'static', banner: 'static_banner' }), ['Nitro (?)']);
  // Booster em OUTRO servidor da Kurova (não o atual) também conta
  assert.deepEqual(badgeNames({ flags: { toArray: () => [] }, avatar: 'static', banner: null }, { premiumSince: null }, true), ['Server Booster']);
  const fakeGuild = (name, cached, fetched) => ({ name, members: {
    cache: new Map(cached ? [[user.id, cached]] : []),
    fetch: async () => { if (fetched) return fetched; throw new Error('Unknown Member'); } } });
  const boostingMember = { premiumSince: new Date('2026-06-01T00:00:00Z') };
  const plainMember = { premiumSince: null };
  // atual sem boost, outro servidor (cache) com boost
  let check = await checkBoostAcrossGuilds({ guilds: { cache: new Map([
    ['1', fakeGuild('Atual', plainMember)], ['2', fakeGuild('Outro', boostingMember)]]) } }, user.id);
  assert.equal(check.boosting, true); assert.deepEqual(check.servers, ['Atual', 'Outro']);
  // boost só aparece via fetch (membro fora do cache)
  check = await checkBoostAcrossGuilds({ guilds: { cache: new Map([
    ['1', fakeGuild('Atual', plainMember)], ['2', fakeGuild('Longe', null, boostingMember)],
    ['3', fakeGuild('SemEle', null, null)]]) } }, user.id);
  assert.equal(check.boosting, true); assert.deepEqual(check.servers, ['Atual', 'Longe']);
  // sem boost em nenhum servidor da Kurova
  check = await checkBoostAcrossGuilds({ guilds: { cache: new Map([
    ['1', fakeGuild('Atual', plainMember)], ['2', fakeGuild('Outro', plainMember)]]) } }, user.id);
  assert.equal(check.boosting, false);
  // container: membro atual sem premiumSince + boosting=true mostra badge com emoji original
  const crossText = JSON.stringify(userinfoPayload({
    ...base, member: { ...member, premiumSince: null }, boosting: true }).embeds[0].toJSON());
  assert.match(crossText, /<:badge_booster:\d+>/); assert.doesNotMatch(crossText, /Server Booster/);
  const noBadgeText = JSON.stringify(userinfoPayload({
    ...base, user: { ...user, flags: { toArray: () => [] }, avatar: 'static', banner: null },
    member: { ...member, premiumSince: null }, boosting: false }).embeds[0].toJSON());
  assert.match(noBadgeText, /Nenhuma insígnia pública\./);
  const menu = payload.components[0].toJSON().components[0];
  const userSelect = payload.components[1].toJSON().components[0];
  assert.equal(userSelect.type, 5); assert.equal(userSelect.placeholder, 'Ver informações de outros membros no servidor.');
  assert.equal(menu.placeholder, 'Mais informações.');
  assert.deepEqual(menu.options.map((o) => o.label),
    ['Avatar', 'Banner', 'Evolução do Impulso', 'Evolução do Nitro', 'Tag de servidor', 'Cores do perfil', 'Nomes anteriores', 'Ícones antigos', 'Banners antigos', 'Últimas mensagens', 'Última call', 'Servidores', 'Histórico de visualizações']);
  assert.equal(menu.options.some((o) => o.default), false); // placeholder visível, não "Perfil"
  assert.ok(menu.options.every((o) => o.emoji?.id));
  const hist = { entries: [
      { kind: 'username', value: 'vitor_antigo', guildId: '', detectedAt: new Date('2026-01-01T00:00:00Z') },
      { kind: 'avatar', value: 'oldhash', guildId: '', detectedAt: new Date() },
      { kind: 'banner', value: 'a_oldbanner', guildId: '', detectedAt: new Date() }],
    activity: [{ guildId: '999', guildName: 'Suporte', lastMessageAt: new Date(), lastMessageChannel: 'geral',
      lastVoiceAt: new Date(), lastVoiceChannel: 'Call 1' }],
    viewLog: [{ viewerId: '222', viewerName: 'Maria', viewedAt: new Date() }] };
  const hb = { ...base, history: hist, servers: ['Kurova Suporte'] };
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'oldNames' }).embeds[0].toJSON()), /vitor\\\\_antigo/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'oldAvatars' }).embeds[0].toJSON()), /avatars\/111111111111111111\/oldhash\.png/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'oldBanners' }).embeds[0].toJSON()), /banners\/111111111111111111\/a_oldbanner\.gif/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'lastMessages' }).embeds[0].toJSON()), /#geral \(Suporte\)/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'lastCall' }).embeds[0].toJSON()), /#Call 1 \(Suporte\)/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'servers' }).embeds[0].toJSON()), /Kurova Suporte/);
  assert.match(JSON.stringify(userinfoPayload({ ...hb, view: 'viewHistory' }).embeds[0].toJSON()), /Maria/);
  assert.match(JSON.stringify(userinfoPayload({ ...base, view: 'oldNames' }).embeds[0].toJSON()), /histórico da Kurova começa agora/);
  // vistas do menu
  assert.match(JSON.stringify(userinfoPayload({ ...base, view: 'guildTag' }).embeds[0].toJSON()), /KUR/);
  const tagFull = userinfoPayload({ ...base, view: 'guildTag', tagGuild: { id: '1170244061760868403', name: 'Advanced', iconUrl: 'https://cdn.discordapp.com/icons/1/a.png', memberCount: 14879, boostCount: 25, boostTier: 3, description: 'Filmes e séries' } });
  assert.match(JSON.stringify(tagFull.embeds[0].toJSON()), /Advanced \(1170244061760868403\)/);
  assert.match(JSON.stringify(tagFull.embeds[0].toJSON()), /14\.879|14,879/);
  assert.match(JSON.stringify(tagFull.embeds[0].toJSON()), /25 \(Nível 3\)/);
  assert.match(JSON.stringify(userinfoPayload({ ...base, view: 'colors' }).embeds[0].toJSON()), /#A98BFF/);
  // Barra preta em TODAS as views (cores inclusive: HEX só no texto)
  assert.equal(EMBED_COLOR, 0x000000);
  for (const view of ['profile', ...MENU_VIEWS]) {
    assert.equal(userinfoPayload({ ...hb, view }).embeds[0].toJSON().color, 0x000000, view);
  }
  assert.equal(errorEmbed('pt-BR').toJSON().color, 0x000000);
  // Tag de servidor do payload cru: primary_guild/clan, sem identity_enabled
  assert.deepEqual(parseGuildTag({ primary_guild: { tag: 'GOAT', identity_guild_id: '1170244061760868403', identity_enabled: false, badge: 'x' } }),
    { tag: 'GOAT', guildId: '1170244061760868403', badge: 'x' });
  assert.deepEqual(parseGuildTag({ clan: { tag: 'GOAT', identity_guild_id: '1170244061760868403' } }),
    { tag: 'GOAT', guildId: '1170244061760868403', badge: null });
  assert.equal(parseGuildTag({ primary_guild: { tag: '', identity_guild_id: '1' } }), null);
  assert.equal(parseGuildTag({}), null); assert.equal(parseGuildTag(null), null);
  // identityEnabled false no objeto parseado não esconde mais a tag
  const tagOff = userinfoPayload({ ...base, view: 'guildTag',
    user: { ...richUser, primaryGuild: { tag: 'GOAT', identityEnabled: false, identityGuildId: '1170244061760868403' } } });
  assert.match(JSON.stringify(tagOff.embeds[0].toJSON()), /GOAT/);
  assert.match(JSON.stringify(tagOff.embeds[0].toJSON()), /1170244061760868403/);
  // guildTag vindo do REST cru tem prioridade
  const tagRaw = userinfoPayload({ ...base, view: 'guildTag',
    guildTag: { tag: 'GOAT', guildId: '1170244061760868403' },
    user: { ...richUser, primaryGuild: null } });
  assert.match(JSON.stringify(tagRaw.embeds[0].toJSON()), /GOAT/);
  const avatarView = userinfoPayload({ ...base, view: 'avatar' });
  assert.match(JSON.stringify(avatarView.embeds[0].toJSON()), /avatars\/111\/abc\.png/);
  assert.match(JSON.stringify(avatarView.components.map((c) => c.toJSON())), /Abrir no navegador/);
  assert.match(JSON.stringify(userinfoPayload({ ...base, lang: 'en-US' }).components.map((c) => c.toJSON())), /More information\./);
  assert.match(JSON.stringify(userinfoPayload({ ...base, lang: 'es-ES' }).components.map((c) => c.toJSON())), /Más información\./);
  // run: carregamento primeiro, depois edita a mesma mensagem (sem espera)
  const calls = [];
  const fakeClient = { users: { fetch: async () => user }, guilds: { cache: new Map() } };
  await userinfoCmd.run({ userId: user.id, guildId: null, targetUser: user,
    reply: async ({ embeds }) => { calls.push(['reply', JSON.stringify(embeds[0].toJSON())]);
      return { edit: async ({ embeds: next }) => calls.push(['edit', JSON.stringify(next[0].toJSON())]) }; } },
    fakeClient);
  assert.equal(calls[0][0], 'reply'); assert.match(calls[0][1], /Buscando informações/);
  assert.equal(calls[1][0], 'edit'); assert.match(calls[1][1], /Conta criada em/); assert.match(calls[1][1], /Visualizações: 1/);
  // erro: troca o carregamento por aviso, não fica preso
  const calls2 = [];
  await userinfoCmd.run({ userId: user.id, guildId: null, targetUser: user,
    reply: async () => ({ edit: async ({ embeds }) => calls2.push(JSON.stringify(embeds[0].toJSON())) }) },
    { users: { fetch: async () => { throw new Error('x'); } }, guilds: { cache: new Map() } });
  assert.match(calls2[0], /Não consegui buscar/);
  const data = userinfoCmd.data.toJSON();
  assert.equal(data.name, 'userinfo'); assert.equal(data.options[0].name, 'membro');
  assert.match(data.description_localizations['en-US'], /information/);
  assert.equal(defaultConfig('1').commandToggles.userinfo, true);
  assert.equal(sanitizeConfig('1', { commandToggles: { userinfo: false } }).commandToggles.userinfo, false);
  const util = JSON.stringify(centralContainer({ userId: '1', avatarUrl: 'https://cdn.discordapp.com/embed/avatars/0.png', category: 'utilidades', cfg: { ...defaultConfig('1'), prefix: 'k!' } }).toJSON());
  assert.match(util, /k!userinfo/);
});
