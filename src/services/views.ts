// Páginas do site da Kurova (etapa 1 do site completo: visual + navegação).
// Tema: corvo de origami preto, monocromático preto/branco — sem rosa, sem roxo.
// Fundo animado diferente por página, ícones SVG próprios animados, pt-BR,
// responsivo, botão para desligar animações + prefers-reduced-motion.
// Sem dados falsos: status/servidores vêm do cliente real; módulos ainda não
// construídos aparecem marcados como "em construção" / "próxima etapa".
import type { Session, SessionGuild } from './auth.js';
import type { GuildConfig } from '../database/index.js';
import { MODULES } from '../database/index.js';
import { icon as ico, type IconName } from './icons.js';

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const SUPPORT_URL = 'https://discord.gg/Vvsh3cpQKz';

const CSS = `
:root{--bg:#070708;--panel:rgba(19,19,24,.86);--panel2:#1a1a21;--line:#2a2a33;--text:#f4f4f6;--muted:#b6b6c0;--accent:#ffffff;--accent2:#d4d4d8;--green:#22c55e;--red:#ef4444}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.55;overflow-x:hidden}
a{color:var(--accent2)}main{position:relative;z-index:1;max-width:1120px;margin:auto;padding:0 20px 72px;animation:pagein .45s ease both}
@keyframes pagein{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
body.leaving main{opacity:0;transform:translateY(-8px);transition:.18s ease}
.bg{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:radial-gradient(900px 500px at 82% -10%,rgba(255,255,255,.12),transparent 60%),radial-gradient(720px 440px at -12% 22%,rgba(255,255,255,.06),transparent 55%),var(--bg)}
.bg .moon{position:absolute;top:-90px;right:-60px;width:320px;height:320px;border-radius:50%;background:radial-gradient(circle at 38% 38%,#fff,#c9c9d1 55%,transparent 72%);opacity:.20;animation:moonglow 7s ease-in-out infinite alternate}
@keyframes moonglow{from{opacity:.14;transform:scale(1)}to{opacity:.26;transform:scale(1.06)}}
.bg .gridlines{position:absolute;inset:0;background:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:56px 56px;mask-image:radial-gradient(ellipse 90% 70% at 50% 0%,#000 30%,transparent 75%);animation:gridmove 26s linear infinite}
@keyframes gridmove{to{background-position:56px 56px,56px 56px}}
body[data-page="comandos"] .gridlines{background-size:34px 34px}
body[data-page="status"] .gridlines{display:none}
.bg .rings{position:absolute;top:16%;left:50%;width:520px;height:520px;margin-left:-260px;border-radius:50%;border:1px solid rgba(255,255,255,.16);display:none;animation:ringpulse 4.5s ease-out infinite}
.bg .rings::before,.bg .rings::after{content:"";position:absolute;inset:70px;border-radius:50%;border:1px solid rgba(255,255,255,.12)}
.bg .rings::after{inset:150px}
body[data-page="status"] .rings{display:block}
@keyframes ringpulse{0%{transform:scale(.82);opacity:.9}100%{transform:scale(1.18);opacity:.15}}
.feather{position:absolute;top:-6vh;color:rgba(255,255,255,.5);animation:fall linear infinite;will-change:transform}
@keyframes fall{0%{transform:translate3d(0,-6vh,0) rotate(0deg)}50%{transform:translate3d(4vw,52vh,0) rotate(190deg)}100%{transform:translate3d(-2vw,112vh,0) rotate(360deg)}}
body[data-page="faq"] .moon{right:auto;left:-80px;opacity:.28}
#loader{position:fixed;inset:0;z-index:50;background:var(--bg);display:grid;place-items:center;transition:opacity .35s ease}
#loader .spin{animation:spin 1.1s linear infinite;color:#fff}
#loader p{color:var(--muted);margin:10px 0 0;text-align:center;font-size:14px}
body.loaded #loader{opacity:0;pointer-events:none}
@keyframes spin{to{transform:rotate(360deg)}}
nav{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:20px 0}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;color:var(--text);text-decoration:none}
.logo .mark{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#3f3f46,#09090b);border:1px solid var(--line);display:grid;place-items:center;transition:.2s}
.logo:hover .mark{transform:rotate(-6deg) scale(1.06)}
.navlinks{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.navlinks a.link{color:var(--muted);text-decoration:none;font-weight:600;font-size:14.5px;padding:8px 12px;border-radius:10px;transition:.15s}
.navlinks a.link:hover,.navlinks a.link.active{color:var(--text);background:rgba(255,255,255,.08)}
.btn{display:inline-flex;align-items:center;gap:8px;background:var(--accent);color:#09090b;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700;border:0;cursor:pointer;font-size:15px;transition:transform .15s,background .15s,box-shadow .15s}
.btn:hover{background:var(--accent2);transform:translateY(-2px);box-shadow:0 8px 24px rgba(255,255,255,.14)}
.btn:active{transform:translateY(0) scale(.98)}
.btn.ghost{background:var(--panel2);color:var(--text);border:1px solid var(--line)}
.btn.ghost:hover{border-color:var(--accent);box-shadow:none}
.btn.small{padding:9px 16px;font-size:14px}
.animtoggle{background:none;border:1px solid var(--line);color:var(--muted);border-radius:10px;padding:8px 12px;cursor:pointer;font:inherit;font-size:13.5px;display:inline-flex;gap:7px;align-items:center;transition:.15s}
.animtoggle:hover{color:var(--text);border-color:var(--accent)}
.hero{padding:52px 0 36px;max-width:780px}
.eyebrow{color:var(--accent2);font-weight:700;letter-spacing:.1em;text-transform:uppercase;font-size:13px}
h1{font-size:clamp(36px,6vw,58px);line-height:1.08;margin:12px 0 16px}
.lead{color:var(--muted);font-size:clamp(16px,2.4vw,19px);margin:0 0 28px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.status{display:inline-flex;align-items:center;gap:9px;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:8px 16px;margin-top:26px;font-size:14px;color:var(--muted);backdrop-filter:blur(6px)}
.dot{width:10px;height:10px;border-radius:50%;background:var(--red);flex:none}
.dot.on{background:var(--green);box-shadow:0 0 10px var(--green);animation:dotpulse 2s ease-in-out infinite}
@keyframes dotpulse{50%{box-shadow:0 0 18px var(--green)}}
section{margin-top:56px}h2{font-size:clamp(24px,4vw,32px);margin:0 0 8px}
.sub{color:var(--muted);margin:0 0 24px;max-width:660px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px;backdrop-filter:blur(6px);transition:transform .18s,border-color .18s}
.card:hover{border-color:rgba(255,255,255,.5);transform:translateY(-3px)}
.card .ico{margin-bottom:12px;color:var(--text);display:flex}
.ico-svg{flex:none;vertical-align:-3px;transition:transform .2s}
.card:hover .ico-svg,.btn:hover .ico-svg{transform:scale(1.12) rotate(-4deg)}
.tag{display:inline-block;margin-top:12px;font-size:12px;font-weight:700;color:var(--accent2);background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.35);padding:3px 10px;border-radius:999px}
.card h3{margin:0 0 6px;font-size:17px}.card p{margin:0;color:var(--muted);font-size:14.5px}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px}
.step{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px}
.step b{color:var(--accent)}.step p{color:var(--muted);margin:6px 0 0;font-size:14.5px}
footer{border-top:1px solid var(--line);margin-top:64px;padding:26px 0 8px;color:var(--muted);font-size:14px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
.userchip{display:flex;align-items:center;gap:9px;color:var(--muted);font-size:14.5px}
.userchip img{width:32px;height:32px;border-radius:50%}
.search{width:100%;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:12px;padding:13px 16px;font-size:15px;margin:6px 0 22px}
.search:focus{outline:2px solid var(--accent);border-color:transparent}
.guild{display:flex;flex-direction:column;gap:12px}
.guild .top{display:flex;align-items:center;gap:14px;min-width:0}
.guild img.icon,.guild .fallback{width:56px;height:56px;border-radius:50%;flex:none;background:linear-gradient(135deg,#3f3f46,#09090b);display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff;object-fit:cover}
.guild .name{font-weight:700;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.guild .meta{color:var(--muted);font-size:13.5px}
.badge{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;align-self:flex-start;display:inline-flex;align-items:center;gap:6px}
.badge.ok{color:var(--green);background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.4)}
.badge.no{color:var(--muted);background:var(--panel2);border:1px solid var(--line)}
.empty{text-align:center;padding:48px 22px;color:var(--muted)}
input,textarea,select{width:100%;background:#0d0d11;color:var(--text);border:1px solid var(--line);border-radius:10px;padding:11px;margin:6px 0 14px;font:inherit}
label{font-size:14px;color:#d4d4da}
.switch{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.switch input{width:auto;margin:0;accent-color:var(--accent);transform:scale(1.25)}
.muted{color:var(--muted)}code{background:var(--panel2);padding:2px 7px;border-radius:6px;font-size:13px;word-break:break-all}
.notice{display:flex;gap:10px;align-items:flex-start;background:var(--panel);border:1px solid rgba(255,255,255,.35);border-radius:14px;padding:14px 16px;color:var(--muted);font-size:14.5px;margin:0 0 22px}
.notice .ico-svg{margin-top:2px;color:var(--text);animation:bob 2.4s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-3px)}}
details.faq{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin-bottom:10px}
details.faq summary{cursor:pointer;font-weight:700;list-style:none}
details.faq p{color:var(--muted);margin:10px 0 0}
.statgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}
.stat .big{font-size:34px;font-weight:800;line-height:1.1}
.stat .lbl{color:var(--muted);font-size:14px}
.panel{display:grid;grid-template-columns:230px 1fr;gap:18px;align-items:start;margin-top:8px}
.sidebar{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:14px;position:sticky;top:16px;backdrop-filter:blur(6px)}
.sidebar .gname{font-weight:800;padding:4px 8px 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sidebar a{display:flex;align-items:center;gap:10px;color:var(--muted);text-decoration:none;font-weight:600;font-size:14.5px;padding:10px 12px;border-radius:11px;transition:.15s}
.sidebar a:hover{color:var(--text);background:rgba(255,255,255,.07);transform:translateX(3px)}
.sidebar a.active{color:#09090b;background:var(--accent)}
.savebar{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:16px}
#msg{display:inline-flex;gap:7px;align-items:center;font-weight:600}
#msg.saved{color:var(--green)}#msg.saved .ico-svg{animation:pop .45s ease}
#msg.dirty{color:var(--accent2)}#msg.err{color:var(--red)}
@keyframes pop{0%{transform:scale(.4)}60%{transform:scale(1.35)}100%{transform:scale(1)}}
@media(max-width:760px){.panel{grid-template-columns:1fr}.sidebar{position:static;display:flex;flex-wrap:wrap;gap:6px}.sidebar .gname{width:100%}.sidebar a{padding:8px 11px}}
@media(max-width:560px){.hero{padding:34px 0 26px}.cta .btn{flex:1;justify-content:center}nav{padding:16px 0}.navlinks a.link{padding:7px 8px}}
body.no-anim *,body.no-anim *::before,body.no-anim *::after{animation:none!important;transition:none!important}
body.no-anim .feather,body.no-anim #loader{display:none!important}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.feather,#loader{display:none!important}}
`;

const CLIENT_JS = `
(function(){
  var saved=null;try{saved=localStorage.getItem('kurova-anim')}catch(e){}
  if(saved==='off')document.body.classList.add('no-anim');
  var btn=document.getElementById('animtoggle');
  function syncBtn(){if(!btn)return;var off=document.body.classList.contains('no-anim');
    btn.setAttribute('aria-pressed',off?'true':'false');
    btn.querySelector('span').textContent=off?'Animações desligadas':'Animações ligadas';}
  if(btn)btn.addEventListener('click',function(){var off=document.body.classList.toggle('no-anim');
    try{localStorage.setItem('kurova-anim',off?'off':'on')}catch(e){}syncBtn();});
  syncBtn();
  var reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!document.body.classList.contains('no-anim')&&!reduced){
    var bg=document.querySelector('.bg');
    if(bg){var n=window.innerWidth<640?10:18;
      for(var i=0;i<n;i++){var f=document.createElement('span');f.className='feather';
        f.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5c-6 .8-11.5 4.6-14 11L3 21l1.6.5 1.7-3.4C12 16 19 10.5 20.5 3.5zM7.2 15.8c2.4-4.6 6.2-8 10.3-9.6-2.9 3.4-6.4 6.4-10.3 9.6z"/></svg>';
        f.style.left=(Math.random()*100)+'vw';f.style.opacity=(0.18+Math.random()*0.4).toFixed(2);
        f.style.animationDuration=(11+Math.random()*14)+'s';f.style.animationDelay=(-Math.random()*18)+'s';
        bg.appendChild(f);}}
  }
  requestAnimationFrame(function(){setTimeout(function(){document.body.classList.add('loaded')},220);});
  document.addEventListener('click',function(e){var a=e.target.closest?e.target.closest('a'):null;
    if(!a||a.target==='_blank'||document.body.classList.contains('no-anim'))return;
    var href=a.getAttribute('href');if(!href||href.charAt(0)!=='/'||href.indexOf('/auth/')===0)return;
    e.preventDefault();document.body.classList.add('leaving');
    setTimeout(function(){location.href=href},170);});
})();
`;

export type PageKind = 'home' | 'comandos' | 'status' | 'faq' | 'servidores' | 'painel' | 'simples';

export function layout(title: string, body: string, session?: Session | null, page: PageKind = 'simples') {
  const link = (href: string, label: string, kind: PageKind) =>
    `<a class="link${page === kind ? ' active' : ''}" href="${href}">${label}</a>`;
  const user = session
    ? `<span class="userchip">${session.user.avatar ? `<img src="https://cdn.discordapp.com/avatars/${session.user.id}/${session.user.avatar}.png?size=64" alt="">` : ''}${esc(session.user.username)}</span>
       <a class="btn ghost small" href="/dashboard">${ico('gear',15)}Meus servidores</a><a class="btn ghost small" href="/auth/logout">Sair</a>`
    : `<a class="btn small" href="/auth/login">${ico('heart',17)}Entrar com Discord</a>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — Kurova</title><meta name="description" content="Kurova, bot de Discord configurável pelo navegador: economia, níveis, moderação, boas-vindas e tickets.">
<style>${CSS}</style></head><body data-page="${page}">
<div id="loader" aria-hidden="true"><div><div class="spin" style="display:flex;justify-content:center">${ico('loading',44)}</div><p>A Kurova está chegando…</p></div></div>
<div class="bg" aria-hidden="true"><div class="moon"></div><div class="gridlines"></div><div class="rings"></div></div>
<main>
<nav><a class="logo" href="/"><span class="mark">${ico('heart',20)}</span>Kurova</a>
<div class="navlinks">${link('/', 'Início', 'home')}${link('/comandos', 'Comandos', 'comandos')}${link('/status', 'Status', 'status')}${link('/faq', 'Perguntas frequentes', 'faq')}<a class="link" href="${SUPPORT_URL}" target="_blank" rel="noopener">Suporte</a>
<button class="animtoggle" id="animtoggle" type="button" aria-pressed="false">${ico('star',15)}<span>Animações ligadas</span></button>${user}</div></nav>
${body}
<footer><span>Kurova — bot de Discord em construção, feito no Brasil.</span>
<span><a href="/">Início</a> · <a href="/comandos">Comandos</a> · <a href="/status">Status</a> · <a href="/faq">Perguntas frequentes</a> · <a href="${SUPPORT_URL}" target="_blank" rel="noopener">Suporte</a> · <a href="/dashboard">Dashboard</a></span></footer>
</main><script>${CLIENT_JS}</script></body></html>`;
}

const FEATURES: Array<[IconName, string, string, string]> = [
  ['coin', 'Economia', 'Saldo, daily, transferências, trabalhos e loja para movimentar seu servidor.', 'Em construção'],
  ['star', 'Níveis', 'XP por mensagem, rank do servidor e cargos automáticos por nível.', 'Em construção'],
  ['shield', 'Moderação', 'Anti-spam, bloqueio de convites, palavras proibidas e logs de moderação.', 'Em construção'],
  ['wave', 'Boas-vindas', 'Mensagem de entrada e saída no canal que você escolher, com a cara do servidor.', 'Configurável no painel'],
  ['ticket', 'Tickets', 'Suporte organizado com categorias, equipe e transcrição ao fechar.', 'Em construção'],
  ['gear', 'Dashboard web', 'Configure tudo pelo navegador, sem decorar comando: ligou, salvou, aplicou.', 'Você está aqui'],
];

export function homePage(opts: { online: boolean; guildCount: number; invite: string; session: Session | null }) {
  const { online, guildCount, invite, session } = opts;
  const features = FEATURES.map(
    ([icone, name, desc, tag]) => `<div class="card"><div class="ico">${ico(icone,30)}</div><h3>${name}</h3><p>${desc}</p><span class="tag">${tag}</span></div>`,
  ).join('');
  return layout('Início', `
  <div class="hero">
    <div class="eyebrow">Bot de Discord</div>
    <h1>A Kurova cuida do seu servidor, do seu jeito.</h1>
    <p class="lead">Economia, níveis, moderação, boas-vindas e tickets em um bot só — e tudo configurável por este painel, direto do navegador, sem precisar decorar comando nenhum.</p>
    <div class="cta">
      ${session ? `<a class="btn" href="/dashboard">${ico('gear',17)}Abrir meu dashboard</a>` : `<a class="btn" href="/auth/login">${ico('heart',17)}Entrar com Discord</a>`}
      <a class="btn ghost" href="${invite}">${ico('plus',17)}Adicionar ao servidor</a>
    </div>
    <div class="status"><span class="dot${online ? ' on' : ''}"></span>${ico(online ? 'check' : 'clock',17)}${online ? `Online agora em ${guildCount} servidor${guildCount === 1 ? '' : 'es'}` : 'Offline / iniciando…'}</div>
  </div>
  <section>
    <h2>O que a Kurova faz</h2>
    <p class="sub">Cada módulo pode ser ligado ou desligado por servidor. O que ainda está em construção está marcado — nada aqui é promessa vazia.</p>
    <div class="grid">${features}</div>
  </section>
  <section>
    <h2>Como funciona</h2>
    <p class="sub">Três passos e seu servidor está configurado.</p>
    <div class="steps">
      <div class="step"><b>1. Entre com Discord</b><p>Login seguro pela conta oficial do Discord. A Kurova nunca vê sua senha.</p></div>
      <div class="step"><b>2. Escolha o servidor</b><p>Você só vê os servidores onde tem permissão de gerenciar. Se a Kurova não estiver lá, adiciona com um clique.</p></div>
      <div class="step"><b>3. Configure e salve</b><p>Módulos, canais e mensagens salvos no banco e aplicados pelo bot na hora.</p></div>
    </div>
  </section>`, session, 'home');
}

export function guildsPage(opts: {
  session: Session;
  manageable: SessionGuild[];
  presentIds: Set<string>;
  invite: string;
}) {
  const { session, manageable, presentIds, invite } = opts;
  const sorted = [...manageable].sort((a, b) =>
    Number(presentIds.has(b.id)) - Number(presentIds.has(a.id)) || a.name.localeCompare(b.name, 'pt-BR'));
  const cards = sorted.map((g) => {
    const present = presentIds.has(g.id);
    const icon = g.icon
      ? `<img class="icon" src="https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128" alt="">`
      : `<span class="fallback">${esc(g.name.trim().charAt(0).toUpperCase() || '?')}</span>`;
    return `<div class="card guild" data-name="${esc(g.name.toLowerCase())}">
      <span class="badge ${present ? 'ok' : 'no'}">${ico(present ? 'check' : 'info',14)}${present ? 'Kurova neste servidor' : 'Kurova ainda não está aqui'}</span>
      <div class="top">${icon}<div style="min-width:0"><div class="name">${esc(g.name)}</div>
      <div class="meta">${g.owner ? 'Você é o dono' : 'Você gerencia este servidor'}</div></div></div>
      ${present
        ? `<a class="btn" href="/dashboard/${g.id}">${ico('gear',17)}Abrir painel</a>`
        : `<a class="btn ghost" href="${invite}&guild_id=${g.id}&disable_guild_select=true">${ico('plus',17)}Adicionar Kurova</a>`}
    </div>`;
  }).join('');
  const body = manageable.length
    ? `<input class="search" id="busca" type="search" placeholder="Buscar servidor…" aria-label="Buscar servidor">
       <div class="grid" id="lista">${cards}</div>
       <p class="muted" id="sem-resultado" hidden>Nenhum servidor com esse nome.</p>
       <script>
       const busca=document.getElementById('busca'),cards=[...document.querySelectorAll('#lista .guild')],vazio=document.getElementById('sem-resultado');
       busca.addEventListener('input',()=>{const q=busca.value.trim().toLowerCase();let vis=0;
       for(const c of cards){const show=c.dataset.name.includes(q);c.style.display=show?'':'none';if(show)vis++;}
       vazio.hidden=vis>0;});
       </script>`
    : `<div class="card empty"><div style="display:flex;justify-content:center;margin-bottom:8px">${ico('heart',44)}</div>
       <h3>Nenhum servidor para gerenciar</h3>
       <p>Você não tem permissão de “Gerenciar servidor” em nenhum servidor, ou a lista ainda não carregou.<br>
       Crie um servidor no Discord ou peça permissão a um administrador e entre de novo.</p>
       <p><a class="btn ghost" href="/auth/login">Entrar de novo</a></p></div>`;
  return layout('Meus servidores', `
  <div class="hero" style="padding:36px 0 8px">
    <div class="eyebrow">Dashboard</div>
    <h1 style="font-size:clamp(30px,5vw,42px)">Seus servidores</h1>
    <p class="lead">Só aparecem os servidores onde você pode gerenciar. Escolha um para configurar a Kurova.</p>
  </div>
  ${body}`, session, 'servidores');
}

const PLANNED: Array<[IconName, string, string]> = [
  ['coin', 'Economia', 'Saldo, daily, semanal, transferir, trabalhar, loja e ranking de ricos.'],
  ['star', 'Níveis e XP', 'XP por mensagem, rank do servidor e cargo automático por nível.'],
  ['shield', 'Moderação', 'Ban, kick, mute, clear, anti-spam, anti-link e palavras bloqueadas.'],
  ['wave', 'Boas-vindas', 'Mensagem de entrada e despedida configurável pelo painel.'],
  ['ticket', 'Tickets', 'Atendimento organizado com categorias e transcrição.'],
  ['gear', 'Utilidades', 'Ajuda, ping, informações de usuário e do servidor.'],
];

export function commandsPage(session: Session | null, commandCount: number) {
  const cards = PLANNED.map(([icone, name, desc]) =>
    `<div class="card" data-name="${esc((name + ' ' + desc).toLowerCase())}"><div class="ico">${ico(icone,30)}</div><h3>${name}</h3><p>${desc}</p><span class="tag">Em construção</span></div>`).join('');
  return layout('Comandos', `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Comandos</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">Comandos da Kurova</h1>
    <p class="lead">A Kurova foi reiniciada do zero e está sendo reconstruída módulo a módulo.</p>
  </div>
  <div class="notice">${ico('info',20)}<span><b>Sendo honesta:</b> hoje a Kurova tem <b>${commandCount} comando${commandCount === 1 ? '' : 's'}</b> ativo${commandCount === 1 ? '' : 's'} no Discord. A lista abaixo é o que está planejado e em construção — nenhum comando falso aqui. Quando um módulo ficar pronto, ele aparece nesta página como ativo.</span></div>
  <input class="search" id="busca" type="search" placeholder="Buscar módulo…" aria-label="Buscar módulo">
  <div class="grid" id="lista">${cards}</div>
  <p class="muted" id="sem-resultado" hidden>Nenhum módulo com esse nome.</p>
  <script>
  const busca=document.getElementById('busca'),cards=[...document.querySelectorAll('#lista .card')],vazio=document.getElementById('sem-resultado');
  busca.addEventListener('input',()=>{const q=busca.value.trim().toLowerCase();let vis=0;
  for(const c of cards){const show=c.dataset.name.includes(q);c.style.display=show?'':'none';if(show)vis++;}
  vazio.hidden=vis>0;});
  </script>`, session, 'comandos');
}

export function statusPage(opts: {
  session: Session | null; online: boolean; guildCount: number;
  uptimeMs: number | null; pingMs: number | null; commandCount: number;
}) {
  const fmtUptime = (ms: number | null) => {
    if (ms == null) return '—';
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d}d ${h}h ${m}min` : h ? `${h}h ${m}min` : `${m}min ${s % 60}s`;
  };
  const stat = (icone: IconName, big: string, lbl: string) =>
    `<div class="card stat"><div class="ico">${ico(icone,26)}</div><div class="big">${esc(big)}</div><div class="lbl">${lbl}</div></div>`;
  return layout('Status', `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Status</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">Como a Kurova está agora</h1>
    <p class="lead">Dados reais, lidos do bot neste instante — atualize a página para ver de novo.</p>
    <div class="status" style="margin-top:4px"><span class="dot${opts.online ? ' on' : ''}"></span>${ico(opts.online ? 'check' : 'error',17)}${opts.online ? 'Online' : 'Offline / iniciando'}</div>
  </div>
  <div class="statgrid">
    ${stat('heart', String(opts.guildCount), `servidor${opts.guildCount === 1 ? '' : 'es'} com a Kurova`)}
    ${stat('clock', fmtUptime(opts.uptimeMs), 'tempo online sem reiniciar')}
    ${stat('fire', opts.pingMs != null && opts.pingMs >= 0 ? `${Math.round(opts.pingMs)} ms` : '—', 'latência com o Discord')}
    ${stat('gear', String(opts.commandCount), 'comandos ativos hoje')}
  </div>
  <section><h2>Algo fora do ar?</h2>
  <p class="sub">Se a Kurova não responder no seu servidor, chama a gente no servidor de suporte.</p>
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${ico('ticket',17)}Servidor de suporte</a></section>`,
    opts.session, 'status');
}

export function faqPage(session: Session | null) {
  const qa: Array<[string, string]> = [
    ['Como adiciono a Kurova no meu servidor?',
     'Clique em “Adicionar ao servidor” na página inicial, escolha o servidor (você precisa poder gerenciar ele) e autorize. Depois entre no dashboard para configurar.'],
    ['Preciso pagar para usar?',
     'Não. A Kurova está em construção e tudo que existe hoje é gratuito. Se um dia houver algo pago, vai estar explicado aqui antes.'],
    ['Por que ela ainda não tem comandos?',
     'Ela foi reiniciada do zero para ser reconstruída direito: base nova, dashboard novo e módulos um de cada vez, testados. A página de comandos mostra o que está em construção, sem fingir que já funciona.'],
    ['Quem pode configurar meu servidor no painel?',
     'Só quem tem permissão de “Gerenciar servidor” (ou é dono/administrador). O painel confere isso no servidor em toda leitura e alteração.'],
    ['A Kurova vê minha senha do Discord?',
     'Nunca. O login é feito na página oficial do Discord (OAuth2) e a Kurova só recebe seu nome, avatar e a lista de servidores que você gerencia.'],
    ['Onde peço ajuda ou sugiro uma função?',
     `No servidor de suporte: ${SUPPORT_URL} — sugestões são bem-vindas e entram na fila dos módulos.`],
  ];
  const items = qa.map(([q, a]) => `<details class="faq"><summary>${ico('info',16)} ${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  return layout('Perguntas frequentes', `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Ajuda</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">Perguntas frequentes</h1>
    <p class="lead">Respostas diretas, sem enrolação.</p>
  </div>${items}
  <section><h2>Não achou sua dúvida?</h2>
  <p class="sub">Chama no suporte que a gente responde por lá.</p>
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${ico('ticket',17)}Servidor de suporte</a></section>`,
    session, 'faq');
}

export const PANEL_SECTIONS = [
  ['geral', 'gear', 'Geral'],
  ['boas-vindas', 'wave', 'Boas-vindas'],
  ['moderacao', 'shield', 'Moderação'],
  ['autorole', 'crown', 'Cargo automático'],
  ['niveis', 'star', 'Níveis e XP'],
  ['comandos', 'sword', 'Comandos'],
] as const;
export type PanelSection = typeof PANEL_SECTIONS[number][0];

const MODULE_LABEL: Record<string, string> = {
  economia: 'Economia', niveis: 'Níveis', moderacao: 'Moderação',
  'boas-vindas': 'Boas-vindas', tickets: 'Tickets', sugestoes: 'Sugestões', utilidades: 'Utilidades',
};

export function panelPage(opts: {
  session: Session; guild: SessionGuild; cfg: GuildConfig; section: PanelSection;
}) {
  const { session, guild, cfg, section } = opts;
  const sidebar = PANEL_SECTIONS.map(([id, icone, label]) =>
    `<a href="/dashboard/${guild.id}?secao=${id}" class="${section === id ? 'active' : ''}">${ico(icone as IconName,18)}${label}</a>`).join('');
  const soon = (titulo: string, texto: string) => `
    <div class="card"><div class="ico">${ico('clock',30)}</div><h3>${titulo}</h3>
    <p>${texto}</p><span class="tag">Próxima etapa</span></div>`;
  let content = '';
  if (section === 'geral') {
    const switches = MODULES.map((m) =>
      `<div class="switch"><span>${MODULE_LABEL[m] || m}</span><input type="checkbox" id="mod-${m}" ${cfg.modules[m] ? 'checked' : ''}></div>`).join('');
    content = `<div class="card"><h2 style="font-size:22px">Módulos do servidor</h2>
      <p class="muted">Ligue ou desligue cada módulo. Prefixo e idioma entram na etapa de configurações.</p>${switches}</div>`;
  } else if (section === 'boas-vindas') {
    content = `<div class="card"><h2 style="font-size:22px">Boas-vindas e despedida</h2>
      <p class="muted">Por enquanto os canais são pelo ID (clique com o botão direito no canal no Discord → Copiar ID). A lista de canais do servidor vem na etapa de configurações.</p>
      <label>ID do canal de boas-vindas<input id="welcomeChannelId" value="${esc(cfg.welcomeChannelId || '')}"></label>
      <label>Mensagem de boas-vindas<textarea id="welcomeMessage" maxlength="500">${esc(cfg.welcomeMessage || '')}</textarea></label>
      <label>ID do canal de despedida<input id="goodbyeChannelId" value="${esc(cfg.goodbyeChannelId || '')}"></label>
      <label>Mensagem de despedida<textarea id="goodbyeMessage" maxlength="500">${esc(cfg.goodbyeMessage || '')}</textarea></label></div>`;
  } else if (section === 'autorole') {
    content = `<div class="card"><h2 style="font-size:22px">Cargo automático</h2>
      <p class="muted">Cargo entregue a quem entra no servidor. Por enquanto pelo ID do cargo; a lista de cargos vem na etapa de configurações.</p>
      <label>ID do cargo automático<input id="autoroleId" value="${esc(cfg.autoroleId || '')}"></label></div>`;
  } else if (section === 'moderacao') {
    content = soon('Moderação', 'Anti-spam, anti-link, palavras bloqueadas e canal de logs serão configurados aqui. O módulo já pode ser ligado/desligado em Geral.');
  } else if (section === 'niveis') {
    content = soon('Níveis e XP', 'XP por mensagem, ranking do servidor e cargos por nível serão configurados aqui. O módulo já pode ser ligado/desligado em Geral.');
  } else {
    content = soon('Comandos', 'Ligar e desligar cada comando do servidor será feito aqui, quando os comandos existirem. Hoje a Kurova tem 0 comandos ativos.');
  }
  const editable = section === 'geral' || section === 'boas-vindas' || section === 'autorole';
  const hidden = editable ? `
    ${section !== 'boas-vindas' ? `<input type="hidden" id="welcomeChannelId" value="${esc(cfg.welcomeChannelId || '')}"><input type="hidden" id="welcomeMessage" value="${esc(cfg.welcomeMessage || '')}"><input type="hidden" id="goodbyeChannelId" value="${esc(cfg.goodbyeChannelId || '')}"><input type="hidden" id="goodbyeMessage" value="${esc(cfg.goodbyeMessage || '')}">` : ''}
    ${section !== 'autorole' ? `<input type="hidden" id="autoroleId" value="${esc(cfg.autoroleId || '')}">` : ''}
    ${section !== 'geral' ? MODULES.map((m) => `<input type="hidden" id="mod-${m}" data-checked="${cfg.modules[m] ? '1' : ''}">`).join('') : ''}` : '';
  const saveScript = editable ? `<script>
  const modules=${JSON.stringify(MODULES)};
  const msg=document.getElementById('msg');let dirty=false;
  function markDirty(){if(!dirty){dirty=true;msg.className='dirty';msg.textContent='Alterações não salvas.';}}
  document.querySelectorAll('input,textarea').forEach(el=>el.addEventListener('input',markDirty));
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();}});
  function val(id){const el=document.getElementById(id);return el?el.value:'';}
  function modOn(m){const el=document.getElementById('mod-'+m);if(!el)return true;return el.type==='checkbox'?el.checked:el.dataset.checked==='1';}
  async function save(){const btn=document.getElementById('savebtn');btn.disabled=true;
    msg.className='';msg.textContent='Salvando…';
    const body={modules:{},welcomeChannelId:val('welcomeChannelId'),welcomeMessage:val('welcomeMessage'),goodbyeChannelId:val('goodbyeChannelId'),goodbyeMessage:val('goodbyeMessage'),autoroleId:val('autoroleId')};
    modules.forEach(m=>body.modules[m]=modOn(m));
    try{const r=await fetch('/api/guilds/${guild.id}/config',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':'${session.csrf}'},body:JSON.stringify(body)});
      if(r.ok){dirty=false;msg.className='saved';msg.innerHTML='${ico('check',18)}Salvo.';}
      else{msg.className='err';msg.textContent='Erro ao salvar. Tente de novo.';}}
    catch(e){msg.className='err';msg.textContent='Erro de conexão ao salvar.';}
    btn.disabled=false;}
  </script>` : '';
  return layout(guild.name, `
  <p style="margin:18px 0 0"><a href="/dashboard">← Meus servidores</a></p>
  <div class="hero" style="padding:14px 0 18px"><div class="eyebrow">Painel do servidor</div>
  <h1 style="font-size:clamp(28px,5vw,40px);margin-bottom:4px">${esc(guild.name)}</h1></div>
  <div class="panel">
    <aside class="sidebar"><div class="gname">${esc(guild.name)}</div>${sidebar}</aside>
    <div>${content}${hidden}
    ${editable ? `<div class="savebar"><button class="btn" id="savebtn" onclick="save()">${ico('check',17)}Salvar</button><span id="msg" role="status"></span></div>` : ''}
    </div>
  </div>${saveScript}`, session, 'painel');
}

export function messagePage(title: string, heading: string, html: string, session?: Session | null) {
  return layout(title, `<div class="hero"><h1 style="font-size:clamp(28px,5vw,40px)">${esc(heading)}</h1>
  <div class="card">${html}</div></div>`, session);
}
