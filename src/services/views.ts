// Páginas do site da Kurova. Tema geométrico low poly preto/branco/prata,
// como a logo: fundo #050505, cartões #101010, bordas #2a2a2a, texto
// #f5f5f5, Unbounded + Inter. Home redesenhada primeiro (aprovação do
// Vitor antes das outras páginas); CSS compartilhado só herda as cores.
// Verde só no indicador de online. Emojis facetados em emojis.ts.
// Botão para desligar animações + prefers-reduced-motion.
// Sem dados falsos: status/servidores vêm do cliente real; módulos ainda não
// construídos aparecem marcados como "em construção" / "próxima etapa".
import type { Session, SessionGuild } from './auth.js';
import type { GuildConfig, RankingRow } from '../database/index.js';
import { COMMANDS, MODULES } from '../database/index.js';
import { icon as ico, type IconName } from './icons.js';
import { kurovaEmoji, type KurovaEmoji } from './emojis.js';
import { KUROVA_LOGO, KUROVA_BANNER } from './logo.js';

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const SUPPORT_URL = 'https://discord.gg/Vvsh3cpQKz';

const CSS = `
:root{--bg:#050505;--panel:#101010;--panel2:#161616;--line:#2a2a2a;--text:#f5f5f5;--muted:#b8b8b8;--accent:#f5f5f5;--accent2:#c0c0c0;--silver:#c0c0c0;--green:#22c55e;--red:#d4d4d4}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--text);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;font-weight:600;line-height:1.55;overflow-x:hidden}
h1,h2,h3,.logo,.step b,.stat .big,.guild .name,.sidebar .gname{font-family:Unbounded,Inter,system-ui,sans-serif}
a{color:#f5f5f5}main{position:relative;z-index:1;max-width:1120px;margin:auto;padding:0 20px 72px;animation:pagein .45s ease both}
@keyframes pagein{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
body.leaving main{opacity:0;transform:translateY(-8px);transition:.18s ease}
.bg{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none;background:radial-gradient(900px 520px at 85% -10%,rgba(192,192,192,.34),transparent 60%),radial-gradient(760px 460px at -12% 24%,rgba(245,245,245,.20),transparent 55%),linear-gradient(180deg,#0a0a0a,#050505 55%,#050505)}
#loader{position:fixed;inset:0;z-index:50;background:var(--bg);display:grid;place-items:center;transition:opacity .35s ease}
#loader p{color:var(--muted);margin:10px 0 0;text-align:center;font-size:15px;font-family:Unbounded,Inter,sans-serif}
body.loaded #loader{opacity:0;pointer-events:none}
nav{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:nowrap;padding:20px 0}
.logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:25px;color:var(--text);text-decoration:none}
.logo .k-emoji{filter:drop-shadow(0 4px 12px rgba(245,245,245,.5))}
.navlinks{display:flex;gap:6px;align-items:center;flex-wrap:nowrap;white-space:nowrap}
.navlinks a.link{color:var(--muted);text-decoration:none;font-weight:800;font-size:14.5px;padding:8px 12px;border-radius:999px;transition:.15s}
.navlinks a.link:hover,.navlinks a.link.active{color:#fff;background:rgba(245,245,245,.22)}
.btn{display:inline-flex;align-items:center;gap:8px;background:linear-gradient(135deg,var(--accent),#e8e8e8);color:#050505;padding:12px 22px;border-radius:999px;text-decoration:none;font-weight:900;border:0;cursor:pointer;font-size:15px;font-family:Inter,sans-serif;box-shadow:0 6px 0 #3a3a3a,0 12px 26px rgba(245,245,245,.32);transition:transform .12s,box-shadow .12s}
.btn:hover{transform:translateY(-2px);box-shadow:0 8px 0 #3a3a3a,0 16px 32px rgba(245,245,245,.42)}
.btn:active{transform:translateY(4px);box-shadow:0 2px 0 #3a3a3a}
.btn.ghost{background:rgba(192,192,192,.16);color:var(--text);border:2px solid var(--line);box-shadow:0 6px 0 rgba(60,60,60,.85)}
.btn.ghost:hover{border-color:var(--accent2)}
.btn.ghost:active{box-shadow:0 2px 0 rgba(60,60,60,.85)}
.btn.small{padding:9px 16px;font-size:14px}
.animtoggle{background:rgba(192,192,192,.12);border:2px solid var(--line);color:var(--muted);border-radius:999px;padding:7px 13px;cursor:pointer;font:inherit;font-weight:800;font-size:13.5px;display:inline-flex;gap:7px;align-items:center;transition:.15s}
.animtoggle:hover{color:#fff;border-color:var(--accent)}
.hero{padding:44px 0 30px}
.hero-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:24px;align-items:center}
.mascot-wrap{display:grid;place-items:center}
.k-mascot{max-width:min(320px,72vw);height:auto;filter:drop-shadow(0 22px 38px rgba(245,245,245,.4));animation:mascotfloat 4.2s ease-in-out infinite}
@keyframes mascotfloat{50%{transform:translateY(-16px) rotate(-2deg)}}
.eyebrow{color:var(--accent);font-weight:900;letter-spacing:.12em;text-transform:uppercase;font-size:13px}
h1{font-size:clamp(36px,6vw,58px);line-height:1.06;margin:12px 0 16px}
.lead{color:var(--muted);font-size:clamp(16px,2.4vw,19px);margin:0 0 28px;max-width:700px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.status{display:inline-flex;align-items:center;gap:9px;background:var(--panel);border:2px solid var(--line);border-radius:999px;padding:8px 16px;margin-top:26px;font-size:14px;color:var(--muted);backdrop-filter:blur(6px)}
.dot{width:10px;height:10px;border-radius:50%;background:var(--red);flex:none}
.dot.on{background:var(--green);box-shadow:0 0 10px var(--green);animation:dotpulse 2s ease-in-out infinite}
@keyframes dotpulse{50%{box-shadow:0 0 18px var(--green)}}
section{margin-top:56px}h2{font-size:clamp(24px,4vw,32px);margin:0 0 8px}
.sub{color:var(--muted);margin:0 0 24px;max-width:660px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
.guildgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,330px));gap:14px}
.guild{padding:18px}.guild .btn{align-self:flex-start;padding:9px 16px;font-size:14.5px}.guild img.icon,.guild .fallback{width:44px;height:44px;font-size:17px}.guild .name{font-size:16px}
.card{background:var(--panel);border:2px solid var(--line);border-radius:24px;padding:24px;backdrop-filter:blur(8px);transition:transform .2s,border-color .2s,box-shadow .2s}
.card:hover{border-color:var(--accent);transform:translateY(-7px);box-shadow:0 18px 38px rgba(245,245,245,.28),0 0 0 4px rgba(192,192,192,.14)}
.card .ico{margin-bottom:12px;display:flex}
.ico-svg{flex:none;vertical-align:-3px;color:var(--accent2);transition:transform .2s}
.card:hover .ico-svg,.btn:hover .ico-svg{transform:scale(1.12) rotate(-4deg)}
.tag{display:inline-block;margin-top:12px;font-size:12px;font-weight:900;color:#e8e8e8;background:rgba(245,245,245,.18);border:2px solid rgba(245,245,245,.45);padding:3px 11px;border-radius:999px}
.card h3{margin:0 0 6px;font-size:19px}.card p{margin:0;color:var(--muted);font-size:14.5px}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px}
.step{background:var(--panel);border:2px solid var(--line);border-radius:24px;padding:22px;transition:transform .2s,box-shadow .2s}
.step:hover{transform:translateY(-6px);box-shadow:0 16px 34px rgba(192,192,192,.3)}
.step b{color:var(--accent);font-size:17px}.step p{color:var(--muted);margin:6px 0 0;font-size:14.5px}
.backbtn{display:inline-flex;align-items:center;gap:8px;background:#101010;border:2px solid #2a2a2a;border-radius:999px;padding:7px 14px;color:var(--text);text-decoration:none;font-weight:800;font-size:14px;transition:border-color .15s}
.backbtn:hover{border-color:#8a8a8a}
.backbtn .ico-svg{transition:transform .15s}
.backbtn:hover .ico-svg{transform:translateX(-3px)}
footer a{text-decoration:none}
footer a:hover{text-decoration:underline}
footer{border-top:2px solid var(--line);margin-top:64px;padding:26px 0 8px;color:var(--muted);font-size:14px;display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap}
.userchip{display:flex;align-items:center;gap:9px;color:var(--muted);font-size:14.5px;font-weight:800}
.userchip img{width:32px;height:32px;border-radius:50%;border:2px solid var(--accent)}
.search{width:100%;background:var(--panel);color:var(--text);border:2px solid var(--line);border-radius:999px;padding:13px 20px;font-size:15px;font-family:Inter,sans-serif;font-weight:700;margin:6px 0 22px}
.search:focus{outline:3px solid rgba(245,245,245,.55);border-color:transparent}
.guild{display:flex;flex-direction:column;gap:12px}
.guild .top{display:flex;align-items:center;gap:14px;min-width:0}
.guild img.icon,.guild .fallback{width:56px;height:56px;border-radius:50%;flex:none;background:linear-gradient(135deg,var(--accent),var(--accent2));display:grid;place-items:center;font-weight:800;font-size:20px;color:#fff;object-fit:cover}
.guild .name{font-weight:800;font-size:18px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.guild .meta{color:var(--muted);font-size:13.5px}
.badge{font-size:12px;font-weight:900;padding:3px 11px;border-radius:999px;align-self:flex-start;display:inline-flex;align-items:center;gap:6px}
.badge.ok{color:#050505;background:#e8e8e8;border:2px solid #c0c0c0}
.badge.no{color:var(--muted);background:var(--panel2);border:2px solid var(--line)}
.empty{text-align:center;padding:48px 22px;color:var(--muted)}
input,textarea,select{width:100%;background:#0d0d0d;color:var(--text);border:2px solid var(--line);border-radius:14px;padding:11px;margin:6px 0 14px;font:inherit;font-weight:600}
input:focus,textarea:focus,select:focus{outline:3px solid rgba(245,245,245,.5);border-color:transparent}
label{font-size:14px;color:#e8e8e8;font-weight:700}
.switch{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:2px solid rgba(192,192,192,.2)}
.switch input{appearance:none;-webkit-appearance:none;width:52px;height:29px;flex:none;margin:0;border-radius:999px;background:#2a2a2a;border:2px solid var(--line);position:relative;cursor:pointer;transition:.2s;padding:0}
.switch input::after{content:'';position:absolute;top:2px;left:2px;width:21px;height:21px;border-radius:50%;background:#8a8a8a;transition:.2s}
.switch input:checked{background:#f5f5f5;border-color:#f5f5f5}
.switch input:checked::after{left:25px;background:#050505}
.switch input:disabled{opacity:.45;cursor:not-allowed}
.switch.soon{opacity:.65}.soon-badge{font-size:11px;font-weight:900;border:2px solid var(--line);border-radius:999px;padding:2px 9px;color:var(--muted);margin-left:8px;vertical-align:2px}
.muted{color:var(--muted)}code{background:var(--panel2);padding:2px 7px;border-radius:6px;font-size:13px;word-break:break-all}
.notice{display:flex;gap:10px;align-items:flex-start;background:var(--panel);border:2px solid rgba(245,245,245,.45);border-radius:18px;padding:14px 16px;color:var(--muted);font-size:14.5px;margin:0 0 22px}
.notice .ico-svg{margin-top:2px;color:var(--accent);animation:bob 2.4s ease-in-out infinite}
@keyframes bob{50%{transform:translateY(-3px)}}
details.faq{background:var(--panel);border:2px solid var(--line);border-radius:18px;padding:16px 18px;margin-bottom:10px;transition:border-color .2s}
details.faq:hover{border-color:var(--accent)}
details.faq summary{cursor:pointer;font-weight:800;list-style:none;font-family:Unbounded,Inter,sans-serif;font-size:17px}
details.faq p{color:var(--muted);margin:10px 0 0}
.statgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.stat .big{font-size:34px;font-weight:800;line-height:1.1;color:#f5f5f5}
.stat .lbl{color:var(--muted);font-size:14px}
.panel{display:grid;grid-template-columns:230px 1fr;gap:18px;align-items:start;margin-top:8px}
.sidebar{background:var(--panel);border:2px solid var(--line);border-radius:24px;padding:14px;position:sticky;top:16px;backdrop-filter:blur(8px)}
.sidebar .gname{font-weight:800;padding:4px 8px 12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sidebar a{display:flex;align-items:center;gap:10px;color:var(--muted);text-decoration:none;font-weight:800;font-size:14.5px;padding:9px 12px;border-radius:14px;transition:.15s}
.sidebar a:hover{color:#fff;background:rgba(245,245,245,.18);transform:translateX(3px)}
.sidebar a.active{color:#050505;background:linear-gradient(135deg,var(--accent),#e8e8e8)}
.savebar{position:fixed;left:50%;bottom:18px;transform:translate(-50%,140%);z-index:60;display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;background:#101010;border:2px solid #f5f5f5;border-radius:18px;padding:12px 16px;box-shadow:0 18px 44px rgba(0,0,0,.7);transition:transform .25s;max-width:min(94vw,640px)}
.savebar.show{transform:translate(-50%,0)}
.savebar .btn{padding:9px 18px}
#msg{display:inline-flex;gap:7px;align-items:center;font-weight:800}
#msg.saved{color:#f5f5f5}#msg.saved .ico-svg{animation:pop .45s ease}
#msg.dirty{color:#f5f5f5}#msg.err{color:var(--red)}
@keyframes pop{0%{transform:scale(.4)}60%{transform:scale(1.35)}100%{transform:scale(1)}}
.preview{background:#1a1a1a;border-radius:14px;padding:14px 16px;margin:4px 0 16px;color:#e8e8e8;font-size:15px}
.preview .who{display:flex;align-items:center;gap:9px;margin-bottom:5px}
.preview .av{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--accent),var(--accent2));display:grid;place-items:center;color:#fff;flex:none;overflow:hidden}
.preview .bot{background:#3a3a3a;color:#fff;font-size:10px;font-weight:700;border-radius:4px;padding:1px 5px}
.preview .mention{background:rgba(192,192,192,.35);border-radius:4px;padding:0 3px;color:#f5f5f5}
.rankrow{display:flex;align-items:center;gap:12px;padding:10px 4px;border-bottom:2px solid rgba(192,192,192,.2)}
.rankrow .pos{font-weight:900;width:34px;color:var(--accent)}
.rankrow .who2{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:800}
.rankrow .meta2{color:var(--muted);font-size:13.5px;white-space:nowrap}
/* emojis da Kurova */
.k-emoji{flex:none;overflow:visible}
.k-flap{fill:#e8e8e8;stroke:#2a2a2a;stroke-width:2.6;stroke-linejoin:round;transform-origin:32px 18px;animation:flapopen 2.8s ease-in-out infinite}
.k-dash{stroke:#2a2a2a;stroke-width:2.4;stroke-dasharray:3 4;stroke-linecap:round}
.k-emoji--heart{animation:heartbeat 1.7s ease-in-out infinite;transform-origin:center}
@keyframes heartbeat{0%,100%{transform:scale(1)}18%{transform:scale(1.13)}34%{transform:scale(1.02)}48%{transform:scale(1.1)}}
.k-emoji--coin .k-spin{transform-box:fill-box;transform-origin:center;animation:coinspin 2.6s ease-in-out infinite}
@keyframes coinspin{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.14)}}
.k-emoji--star{animation:starjump 1.9s ease-in-out infinite;transform-origin:center}
@keyframes starjump{0%,100%{transform:translateY(0) rotate(0)}35%{transform:translateY(-9px) rotate(-7deg)}55%{transform:translateY(1px) rotate(3deg)}}
.k-emoji--shield{animation:shieldsway 2.8s ease-in-out infinite;transform-origin:50% 12%}
@keyframes shieldsway{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
@keyframes flapopen{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.42)}}
.k-emoji--envelope{animation:envbob 3s ease-in-out infinite}
@keyframes envbob{50%{transform:translateY(-5px)}}
.k-emoji--ticket{animation:ticketfloat 3.2s ease-in-out infinite}
@keyframes ticketfloat{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-8px) rotate(3deg)}}
@media(max-width:760px){.panel{grid-template-columns:1fr}.sidebar{position:static;display:flex;flex-wrap:nowrap;overflow-x:auto;gap:6px;padding:10px;scrollbar-width:none}.sidebar::-webkit-scrollbar{display:none}.sidebar .gname{display:none}.sidebar a{padding:8px 12px;white-space:nowrap;flex:none}.sidebar a:hover{transform:none}.hero-grid{grid-template-columns:1fr}.mascot-wrap{order:-1}.k-mascot{max-width:min(210px,58vw)}}
@media(max-width:560px){.hero{padding:30px 0 24px}.cta .btn{flex:1;justify-content:center}nav{padding:16px 0}.navlinks a.link{padding:7px 8px}}

:focus-visible{outline:3px solid var(--accent);outline-offset:2px;border-radius:8px}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.menu-btn{display:none;background:rgba(192,192,192,.16);border:2px solid var(--line);color:var(--text);border-radius:14px;padding:8px 12px;cursor:pointer;font:inherit;font-weight:900}
.filters{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 20px}
.filters button{background:rgba(192,192,192,.14);border:2px solid var(--line);color:var(--muted);border-radius:999px;padding:8px 16px;cursor:pointer;font:inherit;font-weight:900;transition:.15s}
.filters button:hover{color:#fff;border-color:var(--accent)}
.filters button.active{background:linear-gradient(135deg,var(--accent),#e8e8e8);color:#050505;border-color:transparent}
.copy-btn{margin-top:14px;background:rgba(192,192,192,.16);border:2px solid var(--line);color:var(--text);border-radius:999px;padding:7px 15px;cursor:pointer;font:inherit;font-weight:900;font-size:13.5px;transition:.15s}
.copy-btn:hover{border-color:var(--accent);transform:translateY(-2px)}
.copy-btn:active{transform:translateY(2px)}
.k-gear-spin{transform-box:fill-box;transform-origin:center;animation:gearspin 9s linear infinite}
@keyframes gearspin{to{transform:rotate(360deg)}}
.k-bell-swing{transform-box:fill-box;transform-origin:50% 8%;animation:bellswing 2.4s ease-in-out infinite}
@keyframes bellswing{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}
.k-checkmark{fill:none;stroke:#fff;stroke-width:5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;animation:checkmark 2.6s ease-in-out infinite}
@keyframes checkmark{0%{stroke-dashoffset:40}45%,100%{stroke-dashoffset:0}}
.k-emoji--check{animation:checkpop 2.6s ease-in-out infinite}
@keyframes checkpop{0%,100%{transform:scale(1)}18%{transform:scale(1.12)}}
#loader{animation:loaderhide .4s ease 1.7s forwards}
@keyframes loaderhide{to{opacity:0;visibility:hidden;pointer-events:none}}
@media(max-width:760px){.menu-btn{display:inline-flex;align-items:center;gap:7px}.navlinks{display:none;width:100%;flex-direction:column;align-items:stretch}.navlinks.open{display:flex}.navlinks a.link,.navlinks .btn,.navlinks .animtoggle{justify-content:center;text-align:center}}
body.no-anim *,body.no-anim *::before,body.no-anim *::after{animation:none!important;transition:none!important}
body.no-anim #loader{display:none!important}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}#loader{display:none!important}}

.user-menu{position:relative;flex:none}
.user-menu>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:8px;color:var(--text);font-weight:800;font-size:14.5px;padding:4px;border-radius:999px}
.user-menu>summary::-webkit-details-marker{display:none}
.user-menu>summary img,.user-menu .avatar-fallback{width:36px;height:36px;border-radius:50%;border:2px solid #c0c0c0;object-fit:cover;display:grid;place-items:center;background:#1c1c1c;color:#f5f5f5;font-weight:900}
.user-menu .caret{font-size:11px;color:var(--muted)}
.user-dropdown{position:absolute;right:0;top:calc(100% + 10px);z-index:40;min-width:210px;background:#101010;border:1px solid #2a2a2a;border-radius:10px;padding:8px;box-shadow:0 22px 44px rgba(0,0,0,.75)}
.user-dropdown .who{padding:8px 10px 10px;border-bottom:1px solid #2a2a2a;margin-bottom:6px;color:var(--muted);font-size:13px}
.user-dropdown .who b{display:block;color:var(--text);font-size:15px}
.user-dropdown a{display:flex;align-items:center;gap:9px;color:var(--text);text-decoration:none;font-weight:800;font-size:14.5px;padding:10px;border-radius:7px}
.user-dropdown a:hover{background:#f5f5f5;color:#050505}
footer .animtoggle{margin-left:auto}
.hero h1{font-size:clamp(30px,4.6vw,50px);max-width:11ch}
@media(max-width:860px){.navlinks a.link{padding:7px 7px;font-size:13.5px}.logo{font-size:21px}}
@media(max-width:760px){nav{flex-wrap:wrap}.navlinks{white-space:normal}.hero h1{font-size:clamp(28px,8.5vw,40px)}}

/* ===== tema geométrico low poly (home primeiro) ===== */
body{font-weight:400}
h1{letter-spacing:-.01em;text-transform:uppercase}
.eyebrow{color:var(--silver);letter-spacing:.28em}
.bg{background:radial-gradient(900px 520px at 85% -10%,rgba(192,192,192,.10),transparent 60%),linear-gradient(180deg,#0a0a0a,#050505 55%,#050505)}
body[data-page="home"] .bg{background:
  radial-gradient(1100px 620px at 82% -12%,rgba(220,220,220,.13),transparent 62%),
  radial-gradient(820px 520px at 8% 18%,rgba(192,192,192,.07),transparent 60%),
  linear-gradient(180deg,#0b0b0b 0%,#050505 46%,#030303 100%)}
.bg::before,.bg::after{content:"";position:absolute;pointer-events:none}
.bg::before{inset:0;background:
  linear-gradient(115deg,transparent 0 72%,rgba(245,245,245,.045) 72.2% 82%,transparent 82.2%),
  linear-gradient(245deg,transparent 0 78%,rgba(192,192,192,.05) 78.2% 88%,transparent 88.2%),
  linear-gradient(160deg,rgba(245,245,245,.035) 0 18%,transparent 18.2%)}
.bg::after{inset:0;background:radial-gradient(120% 90% at 50% 42%,transparent 55%,rgba(0,0,0,.72) 100%)}
.bg .fog{position:absolute;width:70vw;height:38vh;border-radius:50%;background:radial-gradient(ellipse,rgba(220,220,220,.055),transparent 70%);filter:blur(42px);animation:fogdrift 34s ease-in-out infinite alternate}
.bg .fog.f2{right:-18vw;top:38vh;animation-duration:34s}
.bg .fog.f1{left:-16vw;top:8vh}
@keyframes fogdrift{from{transform:translateX(0)}to{transform:translateX(7vw)}}
.bg svg.mesh{position:absolute;inset:0;width:100%;height:100%;opacity:.55;animation:meshdrift 55s ease-in-out infinite alternate}
body:not([data-page="home"]) .bg svg.mesh{opacity:.3}
@keyframes meshdrift{from{transform:translateY(0)}to{transform:translateY(-18px)}}
.logo img{width:40px;height:40px;display:block;object-fit:contain;background:transparent}
.logo .k-emoji{display:none}
.btn{border-radius:6px;background:#f5f5f5;color:#050505;box-shadow:0 5px 0 #5a5a5a,0 12px 26px rgba(245,245,245,.14)}
.btn:hover{box-shadow:0 7px 0 #5a5a5a,0 16px 34px rgba(245,245,245,.22)}
.btn:active{transform:translateY(4px);box-shadow:0 1px 0 #5a5a5a}
.btn.ghost{background:rgba(245,245,245,.04);color:var(--text);border:1px solid #3a3a3a;box-shadow:0 5px 0 #2a2a2a}
.btn.ghost:hover{border-color:#c0c0c0}
.card,.step{border-radius:6px;border:1px solid var(--line);background:rgba(16,16,16,.92)}
.card{transform-style:preserve-3d;will-change:transform}
.card:hover{border-color:#c0c0c0;box-shadow:0 18px 38px rgba(0,0,0,.7),0 0 0 1px rgba(245,245,245,.35),0 0 26px rgba(220,220,220,.16)}
.step:hover{box-shadow:0 16px 34px rgba(0,0,0,.7),0 0 22px rgba(220,220,220,.12)}
.tag{color:#050505;background:#e8e8e8;border:1px solid #c0c0c0;border-radius:4px}
.status{border:1px solid var(--line);border-radius:6px;background:rgba(16,16,16,.9)}
.navlinks a.link{border-radius:6px}
.navlinks a.link:hover,.navlinks a.link.active{color:#050505;background:#f5f5f5}
.animtoggle,.menu-btn{border-radius:6px;border:1px solid var(--line);background:rgba(245,245,245,.04)}
.hero-logo-wrap{position:relative;display:grid;place-items:center;padding:18px}
.hero-logo-wrap::before{content:"";position:absolute;inset:0;background:radial-gradient(340px 340px at var(--mx,50%) var(--my,50%),rgba(245,245,245,.20),transparent 65%);pointer-events:none;transition:background .12s}
.k-logo-hero{width:min(380px,78vw);height:auto;background:transparent;animation:logofloat 6s ease-in-out infinite;filter:drop-shadow(0 26px 44px rgba(0,0,0,.8))}
@keyframes logofloat{50%{transform:translateY(-14px)}}
.k-f1{fill:#f5f5f5}.k-f2{fill:#d9d9d9}.k-f3{fill:#bdbdbd}.k-f4{fill:#9e9e9e}.k-f5{fill:#2a2a2a}
.k-hole-poly{fill:#050505}
.k-dash{stroke:#2a2a2a}
.k-checkmark{stroke:#050505}
.k-flap{transform-origin:32px 18px;animation:flapopen 2.8s ease-in-out infinite}
.shard{position:fixed;z-index:60;pointer-events:none;color:#f5f5f5;animation:shardfall 1.7s ease-in forwards}
@keyframes shardfall{0%{transform:translateY(-5vh) rotate(0);opacity:0}12%{opacity:1}100%{transform:translateY(68vh) rotate(160deg);opacity:0}}
body.no-anim .shard,body.no-anim .bg .fog,body.no-anim .bg svg.mesh{display:none!important}
@media(prefers-reduced-motion:reduce){.shard,.bg .fog,.bg svg.mesh{display:none!important}}
@media(max-width:760px){.k-logo-hero{width:min(250px,68vw)}}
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
  var menuBtn=document.getElementById('menubtn'),navLinks=document.getElementById('navlinks');
  if(menuBtn&&navLinks)menuBtn.addEventListener('click',function(){var open=navLinks.classList.toggle('open');menuBtn.setAttribute('aria-expanded',open?'true':'false');});
  var userMenu=document.getElementById('usermenu');
  if(userMenu){document.addEventListener('click',function(e){if(!userMenu.contains(e.target))userMenu.removeAttribute('open');});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')userMenu.removeAttribute('open');});}
  var reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  var animOff=document.body.classList.contains('no-anim')||reduced;
  if(!animOff){
    var bg=document.querySelector('.bg'), mobile=window.innerWidth<640;
    if(bg){
      // fundo premium: linhas finas esparsas + facetas raríssimas nas bordas
      var W=1200, H=800, pts=[], svg='';
      var N=mobile?16:30;
      for(var i=0;i<N;i++){
        // pontos concentrados perto das bordas, centro limpo
        var edge=Math.random()<0.72, x, y;
        if(edge){var side=Math.floor(Math.random()*4);
          if(side===0){x=Math.random()*W;y=Math.random()*H*0.22;}
          else if(side===1){x=Math.random()*W;y=H-Math.random()*H*0.22;}
          else if(side===2){x=Math.random()*W*0.18;y=Math.random()*H;}
          else{x=W-Math.random()*W*0.18;y=Math.random()*H;}}
        else{x=W*0.2+Math.random()*W*0.6;y=H*0.2+Math.random()*H*0.6;}
        pts.push([x,y]);}
      for(var i2=0;i2<N;i2++)for(var j=i2+1;j<N;j++){
        var dx=pts[i2][0]-pts[j][0], dy=pts[i2][1]-pts[j][1], dist=Math.sqrt(dx*dx+dy*dy);
        if(dist<240)svg+='<line x1="'+pts[i2][0]+'" y1="'+pts[i2][1]+'" x2="'+pts[j][0]+'" y2="'+pts[j][1]+'" stroke="rgba(220,220,220,'+(0.16*(1-dist/240)).toFixed(3)+')" stroke-width="1"/>';}
      for(var k=0;k<pts.length;k++){
        if(Math.random()<0.5)svg+='<circle cx="'+pts[k][0]+'" cy="'+pts[k][1]+'" r="1.4" fill="rgba(245,245,245,.5)"/>';}
      // três facetas grandes e quase invisíveis nos cantos
      svg+='<polygon points="0,0 340,0 0,260" fill="rgba(245,245,245,.028)"/>';
      svg+='<polygon points="'+W+',0 '+W+',300 '+(W-380)+',0" fill="rgba(245,245,245,.035)"/>';
      svg+='<polygon points="'+W+','+H+' '+(W-420)+','+H+' '+W+','+(H-280)+'" fill="rgba(192,192,192,.03)"/>';
      var mesh=document.createElementNS('http://www.w3.org/2000/svg','svg');
      mesh.setAttribute('class','mesh');mesh.setAttribute('viewBox','0 0 '+W+' '+H);
      mesh.setAttribute('preserveAspectRatio','none');mesh.innerHTML=svg;bg.appendChild(mesh);
    }
    // brilho prateado seguindo o mouse atrás da logo do hero
    var wrap=document.getElementById('hero-logo-wrap');
    if(wrap&&window.matchMedia('(pointer:fine)').matches){
      wrap.addEventListener('mousemove',function(ev){
        if(document.body.classList.contains('no-anim'))return;
        var r=wrap.getBoundingClientRect();
        wrap.style.setProperty('--mx',((ev.clientX-r.left)/r.width*100)+'%');
        wrap.style.setProperty('--my',((ev.clientY-r.top)/r.height*100)+'%');},{passive:true});}
    // cartões inclinam com o mouse (só ponteiro fino)
    if(window.matchMedia('(pointer:fine)').matches){
      document.querySelectorAll('.card').forEach(function(card){
        card.addEventListener('mousemove',function(ev){
          if(document.body.classList.contains('no-anim'))return;
          var r=card.getBoundingClientRect();
          var dx=(ev.clientX-r.left)/r.width-.5, dy=(ev.clientY-r.top)/r.height-.5;
          card.style.transform='perspective(800px) rotateY('+(dx*7).toFixed(2)+'deg) rotateX('+(-dy*7).toFixed(2)+'deg) translateY(-5px)';});
        card.addEventListener('mouseleave',function(){card.style.transform='';});});}
  }
  window.kurovaHeartRain=function(){
    if(document.body.classList.contains('no-anim')||reduced)return;
    var n=window.innerWidth<640?14:26;
    for(var i=0;i<n;i++){var h=document.createElement('span');h.className='shard';
      var hs=14+Math.round(Math.random()*20);
      h.innerHTML='<svg width="'+hs+'" height="'+hs+'" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12,1 23,22 1,22"/></svg>';
      h.style.left=(Math.random()*100)+'vw';h.style.top='-4vh';
      h.style.color=Math.random()<0.6?'#f5f5f5':'#c0c0c0';
      h.style.animationDelay=(Math.random()*0.55)+'s';
      document.body.appendChild(h);
      (function(el){setTimeout(function(){el.remove()},2700);})(h);}
  };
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
    ? `<details class="user-menu" id="usermenu"><summary aria-label="Menu da conta de ${esc(session.user.username)}">${session.user.avatar ? `<img src="https://cdn.discordapp.com/avatars/${session.user.id}/${session.user.avatar}.png?size=64" alt="">` : `<span class="avatar-fallback">${esc(session.user.username.trim().charAt(0).toUpperCase() || '?')}</span>`}<span class="caret" aria-hidden="true">▾</span></summary>
       <div class="user-dropdown"><div class="who">Conta Discord<b>${esc(session.user.username)}</b></div>
       <a href="/dashboard">${ico('gear',16)}Meus servidores</a><a href="/auth/logout">${ico('info',16)}Sair</a></div></details>`
    : `<a class="btn small" href="/auth/login">${kurovaEmoji('heart',22)}Entrar com Discord</a>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — Kurova</title><meta name="description" content="Kurova, bot de Discord configurável pelo navegador: economia, níveis, moderação, boas-vindas e tickets.">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;900&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"><style>${CSS}</style><noscript><style>#loader{display:none!important}.navlinks{display:flex!important}</style></noscript></head><body data-page="${page}">
<div id="loader" aria-hidden="true"><div><div style="display:flex;justify-content:center"><img src="${KUROVA_LOGO}" alt="" width="84" height="84" style="background:transparent"></div><p>Kurova</p></div></div>
<div class="bg" aria-hidden="true"><div class="fog f1"></div><div class="fog f2"></div></div>
<main>
<nav><a class="logo" href="/"><img src="${KUROVA_LOGO}" alt="Logo da Kurova" width="40" height="40">Kurova</a>
<button class="menu-btn" id="menubtn" type="button" aria-expanded="false" aria-controls="navlinks">${kurovaEmoji('bell',22)}Menu</button>
<div class="navlinks" id="navlinks">${link('/', 'Início', 'home')}${link('/comandos', 'Comandos', 'comandos')}${link('/status', 'Status', 'status')}${link('/faq', 'Perguntas frequentes', 'faq')}<a class="link" href="${SUPPORT_URL}" target="_blank" rel="noopener">Suporte</a>
${user}</div></nav>
${body}
<footer><span>Kurova — bot de Discord feito no Brasil.</span>
<span><a href="/">Início</a> · <a href="/comandos">Comandos</a> · <a href="/status">Status</a> · <a href="/faq">Perguntas frequentes</a> · <a href="${SUPPORT_URL}" target="_blank" rel="noopener">Suporte</a> · <a href="/dashboard">Dashboard</a></span>
<button class="animtoggle" id="animtoggle" type="button" aria-pressed="false" aria-label="Ligar ou desligar animações">${kurovaEmoji('star',22)}<span>Animações ligadas</span></button></footer>
</main><script>${CLIENT_JS}</script></body></html>`;
}

const FEATURES: Array<[KurovaEmoji, string, string, string]> = [
  ['coin', 'Economia', 'Saldo, daily, transferências, trabalhos e loja para movimentar seu servidor.', 'Em breve'],
  ['star', 'Níveis', 'XP por mensagem, aviso de level-up e ranking do servidor.', 'Funcionando'],
  ['shield', 'Moderação', 'Anti-spam, bloqueio de links/convites, palavras bloqueadas e canal de logs.', 'Funcionando'],
  ['envelope', 'Boas-vindas', 'Mensagem de entrada e saída no canal que você escolher, com a cara do servidor.', 'Funcionando'],
  ['ticket', 'Tickets', 'Suporte organizado com categorias, equipe e transcrição ao fechar.', 'Em breve'],
  ['heart', 'Dashboard web', 'Configure tudo pelo navegador, sem decorar comando: ligou, salvou, aplicou.', 'Você está aqui'],
];

export function homePage(opts: { online: boolean; guildCount: number; invite: string; session: Session | null }) {
  const { online, guildCount, invite, session } = opts;
  const features = FEATURES.map(
    ([icone, name, desc, tag]) => `<div class="card"><div class="ico">${kurovaEmoji(icone,64)}</div><h3>${name}</h3><p>${desc}</p><span class="tag">${tag}</span></div>`,
  ).join('');
  return layout('Início', `
  <div class="hero hero-grid">
    <div>
    <div class="eyebrow">Bot de Discord</div>
    <h1>A Kurova cuida<br>do seu servidor,<br>do seu jeito.</h1>
    <p class="lead">Níveis, moderação e boas-vindas em um bot só, configurável por este painel direto do navegador. Economia e tickets: <b>em breve</b>.</p>
    <div class="cta">
      ${session ? `<a class="btn" href="/dashboard">${ico('gear',17)}Abrir meu dashboard</a>` : `<a class="btn" href="/auth/login">${kurovaEmoji('heart',22)}Entrar com Discord</a>`}
      <a class="btn ghost" href="${invite}">${ico('plus',17)}Adicionar ao servidor</a>
    </div>
    <div class="status"><span class="dot${online ? ' on' : ''}"></span>${ico(online ? 'check' : 'clock',17)}${online ? `Online agora em ${guildCount} servidor${guildCount === 1 ? '' : 'es'}` : 'Offline / iniciando…'}</div>
    </div>
    <div class="mascot-wrap hero-logo-wrap" id="hero-logo-wrap"><img class="k-logo-hero" src="${KUROVA_LOGO}" alt="Kurova — cabeça geométrica low poly em preto, branco e prata" width="380" height="380"></div>
  </div>
  <section>
    <h2>O que a Kurova faz</h2>
    <p class="sub">Cada módulo pode ser ligado ou desligado por servidor. Economia e tickets estão marcados como “em breve”; o resto já funciona.</p>
    <div class="grid">${features}</div>
  </section>
  <section>
    <h2>Como funciona</h2>
    <p class="sub">Três passos e seu servidor está configurado.</p>
    <div class="steps">
      <div class="step"><div class="ico">${kurovaEmoji('heart',56)}</div><b>1. Entre com Discord</b><p>Login seguro pela conta oficial do Discord. A Kurova nunca vê sua senha.</p></div>
      <div class="step"><div class="ico">${kurovaEmoji('envelope',56)}</div><b>2. Escolha o servidor</b><p>Você só vê os servidores onde tem permissão de gerenciar. Se a Kurova não estiver lá, adiciona com um clique.</p></div>
      <div class="step"><div class="ico">${kurovaEmoji('gear',56)}</div><b>3. Configure e salve</b><p>Módulos, canais e mensagens salvos no banco e aplicados pelo bot na hora.</p></div>
    </div>
  </section>
  <section>
    <h2>Permissões pedidas ao adicionar</h2>
    <p class="sub">A Kurova <b>não</b> pede Administrador. Só o mínimo para funcionar:</p>
    <div class="grid">
      <div class="card"><div class="ico">${kurovaEmoji('envelope',48)}</div><h3>Ver canais e enviar mensagens</h3><p>Para boas-vindas, despedida, avisos de level-up e responder comandos.</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('shield',48)}</div><h3>Gerenciar mensagens</h3><p>Para a moderação apagar spam, links e palavras bloqueadas.</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('check',48)}</div><h3>Gerenciar cargos</h3><p>Para entregar o cargo automático a quem entra no servidor.</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('bell',48)}</div><h3>Embeds e histórico</h3><p>Para mensagens bonitas e ler o contexto recente dos canais.</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('gear',48)}</div><h3>Lista completa</h3><p>Ver canais · Enviar mensagens · Inserir links (embeds) · Ver histórico de mensagens · Gerenciar mensagens · Gerenciar cargos. Nada além disso, sem Administrador.</p></div>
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
       <div class="guildgrid" id="lista">${cards}</div>
       <p class="muted" id="sem-resultado" hidden>Nenhum servidor com esse nome.</p>
       <script>
       const busca=document.getElementById('busca'),cards=[...document.querySelectorAll('#lista .guild')],vazio=document.getElementById('sem-resultado');
       busca.addEventListener('input',()=>{const q=busca.value.trim().toLowerCase();let vis=0;
       for(const c of cards){const show=c.dataset.name.includes(q);c.style.display=show?'':'none';if(show)vis++;}
       vazio.hidden=vis>0;});
       </script>`
    : `<div class="card empty"><div style="display:flex;justify-content:center;margin-bottom:8px"><img src="${KUROVA_LOGO}" alt="" width="84" height="84" style="background:transparent"></div>
       <h3>Nenhum servidor para gerenciar</h3>
       <p>Você não tem permissão de “Gerenciar servidor” em nenhum servidor, ou a lista ainda não carregou.<br>
       Crie um servidor no Discord ou peça permissão a um administrador e entre de novo.</p>
       <p><a class="btn ghost" href="/auth/login">Entrar de novo</a></p></div>`;
  return layout('Meus servidores', `
  <div class="hero" style="padding:14px 0 6px">
    <div class="eyebrow">Dashboard</div>
    <h1 style="font-size:clamp(21px,3.4vw,28px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px">Seus servidores</h1>
    <p class="lead">Só aparecem os servidores onde você pode gerenciar. Escolha um para configurar a Kurova.</p>
  </div>
  ${body}`, session, 'servidores');
}

const ACTIVE_COMMANDS: Array<[KurovaEmoji, string, string]> = [
  ['heart', '/ajuda', 'Mostra os comandos e módulos ativos no servidor.'],
  ['star', '/ping', 'Mostra a latência da Kurova com o Discord.'],
];
const PLANNED: Array<[KurovaEmoji, string, string]> = [
  ['coin', 'Economia', 'Saldo, daily, semanal, transferir, trabalhar, loja e ranking de ricos.'],
  ['ticket', 'Tickets', 'Atendimento organizado com categorias e transcrição.'],
  ['star', 'Níveis e XP', 'Já funciona pelo painel: XP por mensagem, level-up e ranking.'],
  ['shield', 'Moderação', 'Já funciona pelo painel: anti-spam, anti-link, palavras bloqueadas e logs.'],
  ['envelope', 'Boas-vindas', 'Já funciona pelo painel: entrada, despedida e cargo automático.'],
];

export function commandsPage(session: Session | null, commandCount: number) {
  const card = (icone: KurovaEmoji, name: string, desc: string, tag: string, modulo: string) =>
    `<div class="card" data-modulo="${modulo}" data-name="${esc((name + ' ' + desc).toLowerCase())}"><div class="ico">${kurovaEmoji(icone,64)}</div><h3>${esc(name)}</h3><p>${desc}</p><span class="tag">${tag}</span>${name.startsWith('/') ? `<br><button class="copy-btn" type="button" data-copy="${esc(name)}">Copiar comando</button>` : ''}</div>`;
  const cards = ACTIVE_COMMANDS.map(([i, n, d]) => card(i, n, d, 'Ativo', 'utilidades')).join('')
    + PLANNED.map(([i, n, d]) => card(i, n, d, d.startsWith('Já funciona') ? 'Funcionando' : 'Em breve',
        n === 'Economia' ? 'economia' : n === 'Tickets' ? 'tickets' : n.startsWith('Níveis') ? 'niveis' : n === 'Moderação' ? 'moderacao' : 'boas-vindas')).join('');
  return layout('Comandos', `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Comandos</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">Comandos da Kurova</h1>
    <p class="lead">Comandos de barra (/) que já funcionam e módulos do painel. Economia e tickets: em breve.</p>
  </div>
  <div class="notice">${ico('info',20)}<span>Hoje a Kurova tem <b>${commandCount} comando${commandCount === 1 ? '' : 's'}</b> ativo${commandCount === 1 ? '' : 's'} no Discord. Cada servidor pode ligar/desligar cada um no painel. Economia e tickets chegam em breve, marcados abaixo.</span></div>
  <input class="search" id="busca" type="search" placeholder="Buscar comando ou módulo…" aria-label="Buscar comando ou módulo">
  <div class="filters" role="group" aria-label="Filtrar por módulo">
    ${[['todos','Todos'],['utilidades','Utilidades'],['economia','Economia'],['niveis','Níveis'],['moderacao','Moderação'],['boas-vindas','Boas-vindas'],['tickets','Tickets']].map(([v,l],i)=>`<button type="button" data-filter="${v}" class="${i===0?'active':''}">${l}</button>`).join('')}
  </div>
  <div class="guildgrid" id="lista">${cards}</div>
  <p class="muted" id="sem-resultado" hidden>Nada com esse nome.</p>
  <script>
  const busca=document.getElementById('busca'),cards=[...document.querySelectorAll('#lista .card')],vazio=document.getElementById('sem-resultado');
  let filtro='todos';
  function aplicar(){const q=busca.value.trim().toLowerCase();let vis=0;
  for(const c of cards){const show=c.dataset.name.includes(q)&&(filtro==='todos'||c.dataset.modulo===filtro);c.style.display=show?'':'none';if(show)vis++;}
  vazio.hidden=vis>0;}
  busca.addEventListener('input',aplicar);
  document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{
    document.querySelectorAll('[data-filter]').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');filtro=b.dataset.filter;aplicar();}));
  document.querySelectorAll('[data-copy]').forEach(b=>b.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent='Copiado!';}
    catch(e){b.textContent=b.dataset.copy;}
    setTimeout(()=>b.textContent='Copiar comando',1600);}));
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
    <p class="lead">Dados reais, lidos do bot neste instante — atualize a página para ver de novo.</p><p class="muted">Atualizado em ${new Date().toLocaleString('pt-BR',{timeZone:'America/Recife'})} (horário de Recife).</p>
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
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${kurovaEmoji('ticket',24)}Servidor de suporte</a></section>`,
    opts.session, 'status');
}

export function faqPage(session: Session | null) {
  const qa: Array<[string, string]> = [
    ['Como adiciono a Kurova no meu servidor?',
     'Clique em “Adicionar ao servidor” na página inicial, escolha o servidor (você precisa poder gerenciar ele) e autorize. Depois entre no dashboard para configurar.'],
    ['Preciso pagar para usar?',
     'Não. Tudo que existe hoje na Kurova é gratuito. Se um dia houver algo pago, vai estar explicado aqui antes.'],
    ['Quais comandos ela tem hoje?',
     '/ajuda e /ping, além dos módulos que funcionam pelo painel: boas-vindas, despedida, cargo automático, moderação (anti-spam, anti-link, palavras bloqueadas) e níveis com ranking. Economia e tickets chegam em breve.'],
    ['Como ligo o XP e vejo o ranking?',
     'No painel do servidor, seção Níveis e XP: ligue o módulo, escolha o XP por mensagem e o canal de level-up. O ranking aparece na mesma seção e na página pública de ranking do servidor.'],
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
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${kurovaEmoji('ticket',24)}Servidor de suporte</a></section>`,
    session, 'faq');
}

export const PANEL_SECTIONS = [
  ['geral', 'gear', 'Geral'],
  ['boas-vindas', 'envelope', 'Boas-vindas'],
  ['moderacao', 'shield', 'Moderação'],
  ['autorole', 'ico:userplus', 'Cargo automático'],
  ['niveis', 'star', 'Níveis e XP'],
  ['comandos', 'coin', 'Comandos'],
] as const;
export type PanelSection = typeof PANEL_SECTIONS[number][0];

const MODULE_LABEL: Record<string, string> = {
  economia: 'Economia', niveis: 'Níveis', moderacao: 'Moderação',
  'boas-vindas': 'Boas-vindas', tickets: 'Tickets', sugestoes: 'Sugestões', utilidades: 'Utilidades',
};

export interface ChannelOption { id: string; name: string }
export interface RoleOption { id: string; name: string }

export function panelPage(opts: {
  session: Session; guild: SessionGuild; cfg: GuildConfig; section: PanelSection;
  channels?: ChannelOption[]; roles?: RoleOption[]; ranking?: RankingRow[];
}) {
  const { session, guild, cfg, section } = opts;
  const channels = opts.channels || [];
  const roles = opts.roles || [];
  const ranking = opts.ranking || [];
  const sidebar = PANEL_SECTIONS.map(([id, icone, label]) =>
    `<a href="/dashboard/${guild.id}?secao=${id}" class="${section === id ? 'active' : ''}">${icone.startsWith('ico:') ? ico(icone.slice(4) as never,22) : kurovaEmoji(icone as KurovaEmoji,26)}${label}</a>`).join('')
    + `<a href="/ranking/${guild.id}">${ico('trophy',18)}Ranking público</a>`;
  const channelSelect = (id: string, label: string, value: string | null) => `
    <label>${label}<select id="${id}">
      <option value="">— nenhum —</option>
      ${channels.map((c) => `<option value="${c.id}" ${value === c.id ? 'selected' : ''}>#${esc(c.name)}</option>`).join('')}
      ${value && !channels.some((c) => c.id === value) ? `<option value="${esc(value)}" selected>canal atual (${esc(value)})</option>` : ''}
    </select></label>`;
  const preview = (id: string, fallback: string) => `
    <div class="preview" aria-label="Prévia no estilo do Discord">
      <div class="who"><span class="av">${kurovaEmoji('heart',30)}</span><b>Kurova</b><span class="bot">BOT</span></div>
      <div id="${id}">${esc(fallback)}</div>
    </div>`;
  let content = '';
  if (section === 'geral') {
    const SOON = ['economia', 'tickets', 'sugestoes'];
    const switches = MODULES.map((m) => SOON.includes(m)
      ? `<div class="switch soon"><span>${MODULE_LABEL[m] || m}<span class="soon-badge">Em breve</span></span><input type="checkbox" id="mod-${m}" disabled ${cfg.modules[m] ? 'checked' : ''}></div>`
      : `<div class="switch"><span>${MODULE_LABEL[m] || m}</span><input type="checkbox" id="mod-${m}" ${cfg.modules[m] ? 'checked' : ''}></div>`).join('');
    content = `<div class="card"><h2 style="font-size:22px">Geral</h2>
      <label>Prefixo dos comandos
        <span style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input id="prefix" value="${esc(cfg.prefix)}" maxlength="5" pattern="\\S{1,5}" autocomplete="off" spellcheck="false" style="width:110px;margin:6px 0 4px" aria-describedby="prefixHint">
          <span class="muted">Exemplo: <code id="prefixExample">${esc(cfg.prefix)}ajuda</code></span>
        </span>
      </label>
      <p class="muted" id="prefixHint" style="margin:0 0 14px">De 1 a 5 caracteres, sem espaços. Vale na hora ao salvar, sem reiniciar o bot.</p>
      <script>
      (function(){var el=document.getElementById('prefix'),ex=document.getElementById('prefixExample'),hint=document.getElementById('prefixHint');
      el.addEventListener('input',function(){var v=el.value;ex.textContent=(v||'!')+'ajuda';
        var ok=v.length>=1&&v.length<=5&&!/\\s/.test(v);
        el.style.borderColor=ok?'':'#e5484d';
        hint.textContent=ok?'De 1 a 5 caracteres, sem espaços. Vale na hora ao salvar, sem reiniciar o bot.':'Prefixo inválido: use de 1 a 5 caracteres, sem espaços.';});})();
      </script>
      <label>Idioma<select id="language">
        <option value="pt-BR" ${cfg.language !== 'en-US' && cfg.language !== 'es-ES' ? 'selected' : ''}>Português (Brasil)</option>
        <option value="en-US" ${cfg.language === 'en-US' ? 'selected' : ''}>English (US)</option>
        <option value="es-ES" ${cfg.language === 'es-ES' ? 'selected' : ''}>Español</option>
      </select></label>
      ${channelSelect('logChannelId', 'Canal de logs da moderação', cfg.logChannelId)}
      <h3 style="margin:18px 0 4px">Módulos do servidor</h3>
      <p class="muted">Ligue ou desligue cada módulo. Economia, tickets e sugestões estão em breve.</p>${switches}</div>`;
  } else if (section === 'boas-vindas') {
    content = `<div class="card"><h2 style="font-size:22px">Boas-vindas e despedida</h2>
      <p class="muted">Use <code>{usuario}</code>, <code>{servidor}</code> e <code>{membros}</code> nas mensagens. A prévia atualiza enquanto você digita.</p>
      ${channelSelect('welcomeChannelId', 'Canal de boas-vindas', cfg.welcomeChannelId)}
      <label>Mensagem de boas-vindas<textarea id="welcomeMessage" maxlength="500" placeholder="Bem-vindo(a), {usuario}, ao {servidor}!">${esc(cfg.welcomeMessage || '')}</textarea></label>
      ${preview('previewWelcome', '')}
      ${channelSelect('goodbyeChannelId', 'Canal de despedida', cfg.goodbyeChannelId)}
      <label>Mensagem de despedida<textarea id="goodbyeMessage" maxlength="500" placeholder="{usuario} saiu do {servidor}.">${esc(cfg.goodbyeMessage || '')}</textarea></label>
      ${preview('previewGoodbye', '')}</div>
      <script>
      function renderPrev(textareaId, previewId, fallback){
        var ta=document.getElementById(textareaId), pv=document.getElementById(previewId);
        function draw(){var t=(ta.value||fallback)
          .replaceAll('{usuario}','@NovoMembro').replaceAll('{servidor}',${JSON.stringify(guild.name)}).replaceAll('{membros}','128');
          pv.textContent='';
          t.split('@NovoMembro').forEach(function(part,i,arr){pv.appendChild(document.createTextNode(part));
            if(i<arr.length-1){var m=document.createElement('span');m.className='mention';m.textContent='@NovoMembro';pv.appendChild(m);}});}
        ta.addEventListener('input',draw);draw();
      }
      renderPrev('welcomeMessage','previewWelcome','Bem-vindo(a), {usuario}, ao {servidor}!');
      renderPrev('goodbyeMessage','previewGoodbye','{usuario} saiu do {servidor}.');
      </script>`;
  } else if (section === 'moderacao') {
    content = `<div class="card"><h2 style="font-size:22px">Moderação</h2>
      <p class="muted">Vale na hora para quem não tem permissão de gerenciar o servidor. Mensagens removidas são registradas no canal de logs (seção Geral). O módulo Moderação precisa estar ligado em Geral.</p>
      <div class="switch"><span>Anti-spam (mais de 5 mensagens em 5 segundos)</span><input type="checkbox" id="antiSpam" ${cfg.antiSpam ? 'checked' : ''}></div>
      <div class="switch"><span>Anti-link / anti-convite (bloqueia links e convites)</span><input type="checkbox" id="antiLink" ${cfg.antiLink ? 'checked' : ''}></div>
      <label style="display:block;margin-top:14px">Palavras bloqueadas (uma por linha)<textarea id="blockedWords" rows="5" placeholder="palavra1&#10;palavra2">${esc(cfg.blockedWords.join('\n'))}</textarea></label></div>`;
  } else if (section === 'autorole') {
    content = `<div class="card"><h2 style="font-size:22px">Cargo automático</h2>
      <p class="muted">Cargo entregue automaticamente a quem entra no servidor. A Kurova precisa ter permissão de gerenciar cargos e estar acima dele na hierarquia.</p>
      <label>Cargo ao entrar<select id="autoroleId">
        <option value="">— nenhum —</option>
        ${roles.map((r) => `<option value="${r.id}" ${cfg.autoroleId === r.id ? 'selected' : ''}>@${esc(r.name)}</option>`).join('')}
        ${cfg.autoroleId && !roles.some((r) => r.id === cfg.autoroleId) ? `<option value="${esc(cfg.autoroleId)}" selected>cargo atual (${esc(cfg.autoroleId)})</option>` : ''}
      </select></label></div>`;
  } else if (section === 'niveis') {
    const rows = ranking.length
      ? ranking.map((r, i) => `<div class="rankrow"><span class="pos">${i + 1}º</span><span class="who2">${esc(r.username || r.userId)}</span><span class="meta2">nível ${r.level} · ${r.xp} XP · ${r.messages} msg</span></div>`).join('')
      : '<p class="muted">Ninguém ganhou XP ainda neste servidor. Ligue o módulo Níveis em Geral e converse no servidor — o ranking aparece aqui.</p>';
    content = `<div class="card"><h2 style="font-size:22px">Níveis e XP</h2>
      <p class="muted">XP por mensagem com cooldown de 1 minuto por pessoa. O módulo Níveis precisa estar ligado em Geral.</p>
      <label>XP por mensagem (1 a 100)<input id="xpPerMessage" type="number" min="1" max="100" value="${cfg.xpPerMessage}"></label>
      ${channelSelect('levelUpChannelId', 'Canal do aviso de level-up (vazio = mesmo canal da mensagem)', cfg.levelUpChannelId)}
      <h3 style="margin:20px 0 6px">${ico('trophy',18)} Ranking do servidor</h3>${rows}
      <p style="margin-top:14px"><a class="btn ghost small" href="/ranking/${guild.id}">${ico('trophy',15)}Abrir ranking público</a></p></div>`;
  } else {
    const switches = COMMANDS.map((c) =>
      `<div class="switch"><span><code>/${c}</code></span><input type="checkbox" id="cmd-${c}" ${cfg.commandToggles[c] !== false ? 'checked' : ''}></div>`).join('');
    content = `<div class="card"><h2 style="font-size:22px">Comandos</h2>
      <p class="muted">Ligue ou desligue cada comando neste servidor. Comando desligado responde avisando que está desligado aqui. O módulo Utilidades também precisa estar ligado em Geral.</p>${switches}</div>`;
  }
  // Campos ocultos com o restante da config: salvar uma seção não apaga as outras.
  const hiddenVal = (id: string, value: string) => `<input type="hidden" id="${id}" value="${esc(value)}">`;
  const hidden = [
    section !== 'geral' ? hiddenVal('prefix', cfg.prefix) + hiddenVal('language', cfg.language) + hiddenVal('logChannelId', cfg.logChannelId || '') : '',
    section !== 'boas-vindas' ? hiddenVal('welcomeChannelId', cfg.welcomeChannelId || '') + hiddenVal('welcomeMessage', cfg.welcomeMessage || '') + hiddenVal('goodbyeChannelId', cfg.goodbyeChannelId || '') + hiddenVal('goodbyeMessage', cfg.goodbyeMessage || '') : '',
    section !== 'autorole' ? hiddenVal('autoroleId', cfg.autoroleId || '') : '',
    section !== 'moderacao' ? `<input type="hidden" id="antiSpam" data-checked="${cfg.antiSpam ? '1' : ''}"><input type="hidden" id="antiLink" data-checked="${cfg.antiLink ? '1' : ''}">` + hiddenVal('blockedWords', cfg.blockedWords.join('\n')) : '',
    section !== 'niveis' ? hiddenVal('xpPerMessage', String(cfg.xpPerMessage)) + hiddenVal('levelUpChannelId', cfg.levelUpChannelId || '') : '',
    section !== 'geral' ? MODULES.map((m) => `<input type="hidden" id="mod-${m}" data-checked="${cfg.modules[m] ? '1' : ''}">`).join('') : '',
    section !== 'comandos' ? COMMANDS.map((c) => `<input type="hidden" id="cmd-${c}" data-checked="${cfg.commandToggles[c] !== false ? '1' : ''}">`).join('') : '',
  ].join('');
  const saveScript = `<script>
  const modules=${JSON.stringify(MODULES)}, commands=${JSON.stringify(COMMANDS)};
  const msg=document.getElementById('msg');let dirty=false;
  function markDirty(){if(!dirty){dirty=true;msg.className='dirty';msg.textContent='Você tem alterações não salvas';document.getElementById('savebar').classList.add('show');}}
  document.querySelectorAll('input,textarea,select').forEach(el=>el.addEventListener('input',markDirty));
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();}});
  function val(id){const el=document.getElementById(id);return el?el.value:'';}
  function on(id){const el=document.getElementById(id);if(!el)return false;return el.type==='checkbox'?el.checked:el.dataset.checked==='1';}
  async function save(){const pfx=val('prefix');
    if(!(pfx.length>=1&&pfx.length<=5&&!/\\s/.test(pfx))){msg.className='err';msg.textContent='Prefixo inválido: use de 1 a 5 caracteres, sem espaços.';document.getElementById('savebar').classList.add('show');const pe=document.getElementById('prefix');if(pe)pe.focus();return;}
    const btn=document.getElementById('savebtn');btn.disabled=true;
    msg.className='';msg.textContent='Salvando…';
    const body={modules:{},commandToggles:{},prefix:val('prefix'),language:val('language'),logChannelId:val('logChannelId'),
      welcomeChannelId:val('welcomeChannelId'),welcomeMessage:val('welcomeMessage'),
      goodbyeChannelId:val('goodbyeChannelId'),goodbyeMessage:val('goodbyeMessage'),autoroleId:val('autoroleId'),
      antiSpam:on('antiSpam'),antiLink:on('antiLink'),blockedWords:val('blockedWords'),
      xpPerMessage:Number(val('xpPerMessage')),levelUpChannelId:val('levelUpChannelId')};
    modules.forEach(m=>body.modules[m]=on('mod-'+m));
    commands.forEach(c=>body.commandToggles[c]=on('cmd-'+c));
    try{const r=await fetch('/api/guilds/${guild.id}/config',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':'${session.csrf}'},body:JSON.stringify(body)});
      if(r.ok){dirty=false;msg.className='saved';msg.innerHTML='${ico('check',18)}Salvo e aplicado.';if(window.kurovaHeartRain)window.kurovaHeartRain();setTimeout(()=>document.getElementById('savebar').classList.remove('show'),2600);}
      else{let m='Erro ao salvar. Tente de novo.';try{const j=await r.json();if(j&&j.error)m=j.error;}catch(_){}msg.className='err';msg.textContent=m;}}
    catch(e){msg.className='err';msg.textContent='Erro de conexão ao salvar.';}
    btn.disabled=false;}
  </script>`;
  return layout(guild.name, `
  <p style="margin:10px 0 0"><a class="backbtn" href="/dashboard">${ico('arrowleft',16)}Meus servidores</a></p>
  <div class="hero" style="padding:6px 0 10px"><div class="eyebrow">Painel do servidor</div>
  <h1 style="font-size:clamp(20px,3.2vw,27px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px">${esc(guild.name)}</h1></div>
  <div class="panel">
    <aside class="sidebar"><div class="gname">${esc(guild.name)}</div>${sidebar}</aside>
    <div>${content}${hidden}
    <div class="savebar" id="savebar"><span id="msg" role="status">Você tem alterações não salvas</span><button class="btn ghost" type="button" onclick="location.reload()">Descartar</button><button class="btn" id="savebtn" onclick="save()">${ico('check',17)}Salvar</button></div>
    </div>
  </div>${saveScript}`, session, 'painel');
}

export function rankingPage(opts: { session: Session | null; guildName: string; ranking: RankingRow[] }) {
  const rows = opts.ranking.length
    ? opts.ranking.map((r, i) => `<div class="rankrow"><span class="pos">${i + 1}º</span><span class="who2">${esc(r.username || r.userId)}</span><span class="meta2">nível ${r.level} · ${r.xp} XP · ${r.messages} mensagens</span></div>`).join('')
    : '<p class="muted">Ninguém ganhou XP ainda neste servidor.</p>';
  return layout(`Ranking — ${opts.guildName}`, `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Ranking de níveis</div>
    <h1 style="font-size:clamp(30px,5vw,44px)">${esc(opts.guildName)}</h1>
    <p class="lead">Quem mais conversa no servidor, direto do banco da Kurova.</p>
  </div>
  <div class="card"><h2 style="font-size:22px">${ico('trophy',20)} Top do servidor</h2>${rows}</div>`,
    opts.session, 'status');
}

export function setupPage(redirectUri: string) {
  return layout('Configuração pendente', `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">Login com Discord</div>
    <h1 style="font-size:clamp(30px,5vw,44px)">Quase lá: faltam 2 passos do dono</h1>
    <p class="lead">O login já está construído, mas o Discord só libera depois destas duas configurações. Sem elas, não fingimos que o login funciona.</p>
  </div>
  <div class="card">
    <h3>1. Redirect URI no portal do Discord</h3>
    <p>Discord Developer Portal → aplicativo da Kurova → <b>OAuth2</b> → <b>Redirects</b> → adicionar exatamente:</p>
    <p><code>${esc(redirectUri)}</code></p>
    <h3 style="margin-top:22px">2. Client secret no Render</h3>
    <p>No mesmo portal, em <b>OAuth2</b>, copie o <b>Client Secret</b>. Depois, no Render → serviço <b>kurova</b> → <b>Environment</b>, adicione a variável:</p>
    <p><code>DISCORD_CLIENT_SECRET</code> <span class="muted">(valor colado só lá — nunca no chat, nunca no código)</span></p>
    <p class="muted">Salvar a variável reinicia o serviço e o login passa a funcionar sem mudar código. As sessões ficam salvas no banco, então restart não desloga mais.</p>
    <p><a class="btn" href="/">${kurovaEmoji('heart',24)}Voltar ao início</a></p>
  </div>`, null);
}

export function messagePage(title: string, heading: string, html: string, session?: Session | null) {
  return layout(title, `<div class="hero"><h1 style="font-size:clamp(28px,5vw,40px)">${esc(heading)}</h1>
  <div class="card">${html}</div></div>`, session);
}
