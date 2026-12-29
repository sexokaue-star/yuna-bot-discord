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
import { st, type Locale } from '../locales/site/index.js';
import { t as bt } from '../locales/index.js';

export const safeJson = (v: unknown) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export const SUPPORT_URL = 'https://discord.gg/Vvsh3cpQKz';

const CSS = `
:root{color-scheme:dark;--bg:#050505;--panel:#101010;--panel2:#161616;--line:#2a2a2a;--text:#f5f5f5;--muted:#b8b8b8;--accent:#f5f5f5;--accent2:#c0c0c0;--silver:#c0c0c0;--green:#22c55e;--red:#d4d4d4}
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
input,textarea,select{color-scheme:dark;width:100%;background:#0d0d0d;color:var(--text);border:2px solid var(--line);border-radius:14px;padding:11px;margin:6px 0 14px;font:inherit;font-weight:600}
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
.tkprev{background:#2b2d31;border:1px solid #1e1f22;border-radius:8px;padding:14px 16px;margin:4px 0 16px;color:#dbdee1;font-size:15px;white-space:pre-wrap;word-break:break-word}
.tkprev .tk-title{font-size:20px;font-weight:800;color:#f2f3f5}
.tkprev .tk-small{font-size:12px;color:#b5bac1}
.tkprev .tk-subject{font-weight:700;color:#f2f3f5}
.tkprev .tk-quote{border-left:4px solid #4e5058;padding-left:10px;margin:6px 0}
.tkprev .tk-sep{border-top:1px solid #3f4147;margin:10px 0}
.tkprev .tk-btns{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
.tkprev .tk-btn{border-radius:4px;padding:6px 14px;font-weight:600;color:#fff;background:#4e5058}
.tkprev .tk-btn.red{background:#da373c}
.tkprev.embed{border-left:4px solid #2b2d31;background:#2b2d31}.tk-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:start}.tk-grid>label{min-width:0}.tk-btnrow{grid-template-columns:1fr 160px}.tk-typecard{border:1px solid var(--line);border-radius:12px;padding:6px 14px;margin:10px 0}.tk-select{border:1px solid #1e1f22;background:#1e1f22;border-radius:6px;padding:9px 12px;margin-top:10px;color:#b5bac1}@media(max-width:640px){.tk-grid{grid-template-columns:1fr}}.tkprev .tk-btn{display:inline-flex;align-items:center;gap:6px}.tkprev .tk-btn img{width:18px;height:18px;object-fit:contain}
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
.user-dropdown a,.user-dropdown .logout-btn{display:flex;align-items:center;gap:9px;color:var(--text);text-decoration:none;font-weight:800;font-size:14.5px;padding:10px;border-radius:7px}
.user-dropdown a:hover{background:#f5f5f5;color:#050505}
footer .animtoggle{margin-left:auto}
select{color-scheme:dark}
.lang-menu{position:relative;flex:none}
.lang-btn{display:inline-flex;align-items:center;gap:7px;background:rgba(245,245,245,.04);border:1px solid var(--line);border-radius:6px;color:var(--muted);padding:7px 10px;cursor:pointer;font:inherit;font-weight:800;font-size:13.5px;transition:.15s}
.lang-btn:hover,.lang-btn[aria-expanded="true"]{color:#fff;border-color:#c0c0c0}
.lang-btn .ico-svg{color:var(--silver)}
.lang-btn .caret{font-size:10px;transition:transform .15s}
.lang-btn[aria-expanded="true"] .caret{transform:rotate(180deg)}
.lang-list{position:absolute;right:0;top:calc(100% + 8px);z-index:45;min-width:190px;background:#101010;border:1px solid #2a2a2a;border-radius:10px;padding:6px;box-shadow:0 22px 44px rgba(0,0,0,.78)}
.lang-list[hidden]{display:none}
.lang-opt{display:flex;align-items:center;gap:9px;width:100%;background:transparent;border:0;border-radius:7px;color:var(--text);padding:10px;cursor:pointer;font:inherit;font-weight:800;font-size:14.5px;text-align:left;transition:.12s}
.lang-opt:hover,.lang-opt:focus-visible{background:#f5f5f5;color:#050505;outline:none}
.lang-opt .check{width:18px;flex:none;display:grid;place-items:center;visibility:hidden}
.lang-opt[aria-checked="true"] .check{visibility:visible}
.lang-opt:hover .ico-svg,.lang-opt:focus-visible .ico-svg{color:#050505}
@media(max-width:760px){.lang-menu{align-self:center}.lang-list{right:50%;transform:translateX(50%)}}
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
.bg::before{inset:0;background:radial-gradient(520px 520px at var(--mx,50%) var(--my,38%),rgba(220,220,220,.10),transparent 65%)}
.bg::after{inset:0;background:radial-gradient(120% 90% at 50% 42%,transparent 55%,rgba(0,0,0,.72) 100%)}
.bg .fog{position:absolute;width:70vw;height:38vh;border-radius:50%;background:radial-gradient(ellipse,rgba(220,220,220,.055),transparent 70%);filter:blur(42px);animation:fogdrift 34s ease-in-out infinite alternate}
.bg .fog.f2{right:-18vw;top:38vh;animation-duration:34s}
.bg .fog.f1{left:-16vw;top:8vh}
@keyframes fogdrift{from{transform:translateX(0)}to{transform:translateX(7vw)}}
.bg svg.mesh{position:absolute;inset:0;width:100%;height:100%;opacity:.55;animation:meshdrift 90s ease-in-out infinite alternate}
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

/* ===== upgrade visual: cursor, brilho, sidebar, editor ===== */
.btn{position:relative;overflow:hidden}
.btn::after{content:"";position:absolute;top:0;bottom:0;left:-80%;width:55%;background:linear-gradient(105deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-18deg);transition:left .55s ease;pointer-events:none}
.btn:hover::after{left:130%}
.btn:active{transform:translateY(4px) scale(.98)}
.card{transition:transform .25s ease,border-color .25s ease,box-shadow .25s ease}
.card:hover{transform:translateY(-4px)}
.sidebar a{position:relative;overflow:hidden;z-index:0}
.sidebar a::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(245,245,245,.20),rgba(192,192,192,.06));transform:translateX(-101%);transition:transform .3s ease;z-index:-1}
.sidebar a:hover::before,.sidebar a.active::before{transform:translateX(0)}
.tk-editor-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:start}
.tk-editor-grid .preview{position:sticky;top:16px;margin:0}
.tk-actions{position:sticky;bottom:12px;z-index:40;display:flex;gap:12px;align-items:center;flex-wrap:wrap;background:rgba(16,16,16,.94);border:1px solid #2a2a2a;border-radius:14px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,.65)}
.cursor-dot,.cursor-ring{display:none}
@media(pointer:fine){
  body.has-cursor,body.has-cursor a,body.has-cursor button,body.has-cursor label,body.has-cursor summary{cursor:none}
  body.has-cursor input,body.has-cursor textarea{cursor:text}
  body.has-cursor select{cursor:pointer}
  .cursor-dot{position:fixed;z-index:200;width:6px;height:6px;border-radius:50%;background:#f5f5f5;pointer-events:none;transform:translate(-50%,-50%);display:block}
  .cursor-ring{position:fixed;z-index:200;width:34px;height:34px;border-radius:50%;border:1.5px solid rgba(220,220,220,.75);pointer-events:none;transform:translate(-50%,-50%);display:block;transition:width .18s,height .18s,border-color .18s,background .18s}
  .cursor-ring.grow{width:52px;height:52px;border-color:#fff;background:rgba(245,245,245,.08)}
  body.cursor-field .cursor-dot,body.cursor-field .cursor-ring{opacity:0}
}
@media(max-width:760px){.tk-editor-grid{grid-template-columns:1fr}.tk-editor-grid .preview{position:static}}

/* seletor de cor + prévia fiel ao Discord */
.tk-colorwrap{position:relative}
.tk-colorbtn{display:flex;align-items:center;gap:10px;width:100%;background:#161616;border:1px solid #2a2a2a;border-radius:10px;padding:9px 12px;color:var(--text);font:inherit;font-weight:700;cursor:pointer}
.tk-swatch{width:26px;height:26px;border-radius:50%;border:2px solid #3a3a3a;flex:none;background:conic-gradient(#f5f5f5 25%,#3a3a3a 0 50%,#f5f5f5 0 75%,#3a3a3a 0)}
.tk-colorpop{position:absolute;z-index:80;top:calc(100% + 8px);left:0;width:min(300px,88vw);background:#101010;border:1px solid #2a2a2a;border-radius:14px;padding:14px;box-shadow:0 20px 50px rgba(0,0,0,.75)}
.tk-presets{display:flex;flex-wrap:wrap;gap:9px;margin-bottom:12px}
.tk-preset{width:34px;height:34px;border-radius:50%;border:2px solid #3a3a3a;cursor:pointer;position:relative;padding:0;display:grid;place-items:center;color:#fff;font-weight:900;font-size:15px;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.tk-preset.none{background:conic-gradient(#f5f5f5 25%,#3a3a3a 0 50%,#f5f5f5 0 75%,#3a3a3a 0)}
.tk-preset.sel{box-shadow:0 0 0 2px #101010,0 0 0 4px #f5f5f5}
.tk-sv{position:relative;height:130px;border-radius:10px;cursor:crosshair;touch-action:none;background:linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,var(--hue,#f00))}
.tk-sv-dot{position:absolute;width:16px;height:16px;border-radius:50%;border:2px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.7);transform:translate(-50%,-50%);pointer-events:none}
.tk-hue{width:100%;margin:12px 0 4px;accent-color:#c0c0c0}
.tk-hexrow{display:flex;gap:8px;align-items:center}.tk-hexrow input{flex:1;text-transform:uppercase}
.preview{background:#313338;border-radius:10px}
.preview .who img.avimg{width:40px;height:40px;border-radius:50%;object-fit:cover;background:#000;flex:none}
.preview .who .app{background:#5865f2;color:#fff;font-size:10px;font-weight:800;border-radius:4px;padding:1px 5px}
.preview .who time{color:#949ba4;font-size:12px;font-weight:500}
.tkprev{background:#2b2d31;border:1px solid #1e1f22;border-radius:8px;padding:12px 14px;color:#dbdee1;font-size:15px;white-space:normal}
.tkprev.embed{background:#2b2d31;border-left:4px solid #2b2d31;border-radius:4px}
.tkprev.container{border-left:1px solid #1e1f22}
.tkprev p{margin:2px 0}.tkprev h1{font-size:22px;text-transform:none;letter-spacing:0;margin:2px 0 6px;color:#f2f3f5}
.tkprev h2{font-size:19px;margin:2px 0 5px;color:#f2f3f5}.tkprev h3{font-size:16px;margin:2px 0 4px;color:#f2f3f5}
.tkprev ul{margin:4px 0;padding-left:22px}.tkprev code{background:#1e1f22;border-radius:4px;padding:1px 5px;font-size:13px}
.tkprev .tk-select{display:inline-block;min-width:180px;max-width:100%}
.tkprev .tk-btn{padding:5px 12px;font-size:14px}

body.no-anim .cursor-dot,body.no-anim .cursor-ring{display:none!important}
@media(prefers-reduced-motion:reduce){.cursor-dot,.cursor-ring{display:none!important}.btn::after{display:none}}
`;

const CLIENT_JS = `
(function(){
  var saved=null;try{saved=localStorage.getItem('kurova-anim')}catch(e){}
  if(saved==='off')document.body.classList.add('no-anim');
  var btn=document.getElementById('animtoggle');
  function syncBtn(){if(!btn)return;var off=document.body.classList.contains('no-anim');
    btn.setAttribute('aria-pressed',off?'true':'false');
    btn.querySelector('span').textContent=off?btn.dataset.off:btn.dataset.on;}
  if(btn)btn.addEventListener('click',function(){var off=document.body.classList.toggle('no-anim');
    try{localStorage.setItem('kurova-anim',off?'off':'on')}catch(e){}syncBtn();});
  syncBtn();
  var langBtn=document.getElementById('langbtn'),langList=document.getElementById('langlist');
  if(langBtn&&langList){
    var langOpts=Array.prototype.slice.call(langList.querySelectorAll('.lang-opt'));
    function langOpen(){return langBtn.getAttribute('aria-expanded')==='true';}
    function setLang(open,focusIdx){
      langBtn.setAttribute('aria-expanded',open?'true':'false');
      if(open)langList.removeAttribute('hidden');else langList.setAttribute('hidden','');
      if(open&&typeof focusIdx==='number'&&langOpts[focusIdx])langOpts[focusIdx].focus();}
    function currentIdx(){for(var i=0;i<langOpts.length;i++)if(langOpts[i].getAttribute('aria-checked')==='true')return i;return 0;}
    langBtn.addEventListener('click',function(){setLang(!langOpen());});
    langBtn.addEventListener('keydown',function(e){
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setLang(true,currentIdx());}
      else if(e.key==='Escape'&&langOpen()){e.preventDefault();setLang(false);}});
    langOpts.forEach(function(opt,idx){
      opt.addEventListener('click',function(){var v=opt.getAttribute('data-lang');
        try{localStorage.setItem('kurova-lang',v)}catch(e){}
        document.cookie='kurova_lang='+v+'; Secure; SameSite=Lax; Path=/; Max-Age='+(365*86400);
        var u=new URL(location.href);u.searchParams.set('lang',v);location.href=u.toString();});
      opt.addEventListener('keydown',function(e){
        if(e.key==='ArrowDown'){e.preventDefault();langOpts[(idx+1)%langOpts.length].focus();}
        else if(e.key==='ArrowUp'){e.preventDefault();langOpts[(idx-1+langOpts.length)%langOpts.length].focus();}
        else if(e.key==='Home'){e.preventDefault();langOpts[0].focus();}
        else if(e.key==='End'){e.preventDefault();langOpts[langOpts.length-1].focus();}
        else if(e.key==='Escape'){e.preventDefault();setLang(false);langBtn.focus();}
        else if(e.key==='Tab'){setLang(false);}});});
    document.addEventListener('click',function(e){
      if(langOpen()&&!langBtn.contains(e.target)&&!langList.contains(e.target))setLang(false);});
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&langOpen()){setLang(false);langBtn.focus();}});
  }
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
      // triângulos low-poly preenchidos entre pontos próximos
      for(var ti=0;ti<pts.length;ti++)for(var tj=ti+1;tj<pts.length;tj++)for(var tk=tj+1;tk<pts.length;tk++){
        var d1=Math.hypot(pts[ti][0]-pts[tj][0],pts[ti][1]-pts[tj][1]);
        var d2=Math.hypot(pts[tj][0]-pts[tk][0],pts[tj][1]-pts[tk][1]);
        var d3=Math.hypot(pts[tk][0]-pts[ti][0],pts[tk][1]-pts[ti][1]);
        if(d1<260&&d2<260&&d3<260&&Math.random()<0.35)
          svg+='<polygon points="'+pts[ti]+' '+pts[tj]+' '+pts[tk]+'" fill="rgba(220,220,220,'+(0.02+Math.random()*0.045).toFixed(3)+')"/>';}
      // três facetas grandes e quase invisíveis nos cantos
      svg+='<polygon points="0,0 340,0 0,260" fill="rgba(245,245,245,.028)"/>';
      svg+='<polygon points="'+W+',0 '+W+',300 '+(W-380)+',0" fill="rgba(245,245,245,.035)"/>';
      svg+='<polygon points="'+W+','+H+' '+(W-420)+','+H+' '+W+','+(H-280)+'" fill="rgba(192,192,192,.03)"/>';
      var mesh=document.createElementNS('http://www.w3.org/2000/svg','svg');
      mesh.setAttribute('class','mesh');mesh.setAttribute('viewBox','0 0 '+W+' '+H);
      mesh.setAttribute('preserveAspectRatio','none');mesh.innerHTML=svg;bg.appendChild(mesh);
    }
    // luz prata seguindo o mouse + cursor próprio (só ponteiro fino)
    if(window.matchMedia('(pointer:fine)').matches){
      var dot=document.querySelector('.cursor-dot'),ring=document.querySelector('.cursor-ring');
      var rx=innerWidth/2,ry=innerHeight/2,tx=rx,ty=ry;
      document.body.classList.add('has-cursor');
      document.addEventListener('mousemove',function(ev){
        if(document.body.classList.contains('no-anim'))return;
        tx=ev.clientX;ty=ev.clientY;
        if(dot){dot.style.left=tx+'px';dot.style.top=ty+'px';}
        if(bg){bg.style.setProperty('--mx',(tx/innerWidth*100)+'%');bg.style.setProperty('--my',(ty/innerHeight*100)+'%');}
        var el=ev.target;
        var field=el.closest&&el.closest('input,textarea,select');
        document.body.classList.toggle('cursor-field',!!field);
        var click=el.closest&&el.closest('a,button,summary,label,.switch');
        if(ring)ring.classList.toggle('grow',!!click&&!field);
      },{passive:true});
      (function loop(){rx+=(tx-rx)*0.16;ry+=(ty-ry)*0.16;
        if(ring){ring.style.left=rx+'px';ring.style.top=ry+'px';}
        if(!document.body.classList.contains('no-anim'))requestAnimationFrame(loop);})();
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

export function layout(title: string, body: string, session?: Session | null, page: PageKind = 'simples', lang: Locale = 'pt-BR') {
  const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const link = (href: string, label: string, kind: PageKind) =>
    `<a class="link${page === kind ? ' active' : ''}" href="${href}">${label}</a>`;
  const user = session
    ? `<details class="user-menu" id="usermenu"><summary aria-label="${esc(t('accountMenu', { name: session.user.username }))}">${session.user.avatar && /^\d+$/.test(session.user.id) && /^a?_?[a-f0-9]+$/i.test(session.user.avatar) ? `<img src="https://cdn.discordapp.com/avatars/${session.user.id}/${session.user.avatar}.png?size=64" alt="">` : `<span class="avatar-fallback">${esc(session.user.username.trim().charAt(0).toUpperCase() || '?')}</span>`}<span class="caret" aria-hidden="true">▾</span></summary>
       <div class="user-dropdown"><div class="who">${t('discordAccount')}<b>${esc(session.user.username)}</b></div>
       <a href="/dashboard">${ico('gear',16)}${t('myServers')}</a><a href="/meu-vip">${ico('star',16)}Meu VIP</a><form method="post" action="/auth/logout" style="margin:0"><input type="hidden" name="_csrf" value="${esc(session.csrf)}"><button type="submit" class="logout-btn">${ico('info',16)}${t('logout')}</button></form></div></details>`
    : `<a class="btn small" href="/auth/login">${kurovaEmoji('heart',22)}${t('loginDiscord')}</a>`;
  const LANGS: Array<[Locale, string, string]> = [['pt-BR','PT','Português'],['en-US','EN','English'],['es-ES','ES','Español']];
  const langSigla = (LANGS.find(([code]) => code === lang) || LANGS[0])[1];
  const langMenu = `<div class="lang-menu"><button class="lang-btn" id="langbtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="langlist" aria-label="${esc(t('langLabel'))}">${ico('globe',17)}<span>${langSigla}</span><span class="caret" aria-hidden="true">▾</span></button>`
    + `<div class="lang-list" id="langlist" role="menu" aria-label="${esc(t('langLabel'))}" hidden>`
    + LANGS.map(([code, , name]) => `<button class="lang-opt" type="button" role="menuitemradio" aria-checked="${lang === code ? 'true' : 'false'}" data-lang="${code}"><span class="check">${ico('check',16)}</span>${name}</button>`).join('')
    + `</div></div>`;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — Kurova</title><meta name="description" content="${esc(t('metaDesc'))}"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Unbounded:wght@500;700;900&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet"><style>${CSS}.user-dropdown .logout-btn{background:none;border:0;width:100%;text-align:left;font:inherit;cursor:pointer}</style><noscript><style>#loader{display:none!important}.navlinks{display:flex!important}</style></noscript></head><body data-page="${page}">
<div id="loader" aria-hidden="true"><div><div style="display:flex;justify-content:center"><img src="${KUROVA_LOGO}" alt="" width="84" height="84" style="background:transparent"></div><p>Kurova</p></div></div>
<div class="bg" aria-hidden="true"><div class="fog f1"></div><div class="fog f2"></div></div><div class="cursor-dot" aria-hidden="true"></div><div class="cursor-ring" aria-hidden="true"></div>
<main>
<nav><a class="logo" href="/"><img src="${KUROVA_LOGO}" alt="${esc(t('logoAlt'))}" width="40" height="40">Kurova</a>
<button class="menu-btn" id="menubtn" type="button" aria-expanded="false" aria-controls="navlinks">${kurovaEmoji('bell',22)}${t('menu')}</button>
<div class="navlinks" id="navlinks">${link('/', t('navHome'), 'home')}${link('/comandos', t('navCommands'), 'comandos')}${link('/status', t('navStatus'), 'status')}${link('/faq', t('navFaq'), 'faq')}${link('/vip', 'VIP', 'simples')}<a class="link" href="${SUPPORT_URL}" target="_blank" rel="noopener">${t('navSupport')}</a>
${langMenu}
${user}</div></nav>
${body}
<footer><span>${t('footer')}</span>
<span><a href="/">${t('navHome')}</a> · <a href="/comandos">${t('navCommands')}</a> · <a href="/status">${t('navStatus')}</a> · <a href="/faq">${t('navFaq')}</a> · <a href="${SUPPORT_URL}" target="_blank" rel="noopener">${t('navSupport')}</a> · <a href="/vip">VIP</a> · <a href="/meu-vip">Meu VIP</a> · <a href="/termos">Termos</a> · <a href="/reembolso">Reembolso</a> · <a href="/dashboard">Dashboard</a></span>
<button class="animtoggle" id="animtoggle" type="button" aria-pressed="false" aria-label="${esc(t('animToggleLabel'))}" data-on="${esc(t('animOn'))}" data-off="${esc(t('animOff'))}">${kurovaEmoji('star',22)}<span>${t('animOn')}</span></button></footer>
</main><script>${CLIENT_JS}</script></body></html>`;
}

const FEATURES: Array<[KurovaEmoji, string, string, string]> = [
  ['coin', 'featEconomy', 'featEconomyDesc', 'tagSoon'],
  ['star', 'featLevels', 'featLevelsDesc', 'tagWorking'],
  ['shield', 'featMod', 'featModDesc', 'tagWorking'],
  ['envelope', 'featWelcome', 'featWelcomeDesc', 'tagWorking'],
  ['ticket', 'featTickets', 'featTicketsDesc', 'tagSoon'],
  ['heart', 'featDashboard', 'featDashboardDesc', 'tagHere'],
];

export function homePage(opts: { online: boolean; guildCount: number; invite: string; session: Session | null; lang?: Locale }) {
  const { online, guildCount, invite, session } = opts;
  const lang = opts.lang || 'pt-BR'; const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const features = FEATURES.map(
    ([icone, name, desc, tag]) => `<div class="card"><div class="ico">${kurovaEmoji(icone,64)}</div><h3>${t(name as never)}</h3><p>${t(desc as never)}</p><span class="tag">${t(tag as never)}</span></div>`,
  ).join('');
  return layout(t('navHome'), `
  <div class="hero hero-grid">
    <div>
    <div class="eyebrow">${t('heroEyebrow')}</div>
    <h1>${t('heroTitle')}</h1>
    <p class="lead">${t('heroLead')}</p>
    <div class="cta">
      ${session ? `<a class="btn" href="/dashboard">${ico('gear',17)}${t('openDashboard')}</a>` : `<a class="btn" href="/auth/login">${kurovaEmoji('heart',22)}${t('loginDiscord')}</a>`}
      <a class="btn ghost" href="${invite}">${ico('plus',17)}${t('addServer')}</a>
    </div>
    <div class="status"><span class="dot${online ? ' on' : ''}"></span>${ico(online ? 'check' : 'clock',17)}${online ? t('onlineIn', { n: guildCount, plural: guildCount === 1 ? '' : (lang === 'pt-BR' ? 'es' : 's') }) : t('offlineStarting')}</div>
    </div>
    <div class="mascot-wrap hero-logo-wrap" id="hero-logo-wrap"><img class="k-logo-hero" src="${KUROVA_LOGO}" alt="${esc(t('heroLogoAlt'))}" width="380" height="380"></div>
  </div>
  <section>
    <h2>${t('whatTitle')}</h2>
    <p class="sub">${t('whatSub')}</p>
    <div class="grid">${features}</div>
  </section>
  <section>
    <h2>${t('howTitle')}</h2>
    <p class="sub">${t('howSub')}</p>
    <div class="steps">
      <div class="step"><div class="ico">${kurovaEmoji('heart',56)}</div><b>${t('step1')}</b><p>${t('step1Desc')}</p></div>
      <div class="step"><div class="ico">${kurovaEmoji('envelope',56)}</div><b>${t('step2')}</b><p>${t('step2Desc')}</p></div>
      <div class="step"><div class="ico">${kurovaEmoji('gear',56)}</div><b>${t('step3')}</b><p>${t('step3Desc')}</p></div>
    </div>
  </section>
  <section>
    <h2>${t('permsTitle')}</h2>
    <p class="sub">${t('permsSub')}</p>
    <div class="grid">
      <div class="card"><div class="ico">${kurovaEmoji('envelope',48)}</div><h3>${t('perm1')}</h3><p>${t('perm1Desc')}</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('shield',48)}</div><h3>${t('perm2')}</h3><p>${t('perm2Desc')}</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('check',48)}</div><h3>${t('perm3')}</h3><p>${t('perm3Desc')}</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('bell',48)}</div><h3>${t('perm4')}</h3><p>${t('perm4Desc')}</p></div>
      <div class="card"><div class="ico">${kurovaEmoji('gear',48)}</div><h3>${t('perm5')}</h3><p>${t('perm5Desc')}</p></div>
    </div>
  </section>`, session, 'home', lang);
}

export function guildsPage(opts: {
  session: Session;
  manageable: SessionGuild[];
  presentIds: Set<string>;
  invite: string;
  lang?: Locale;
}) {
  const { session, manageable, presentIds, invite } = opts;
  const lang = opts.lang || 'pt-BR'; const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const sorted = [...manageable].sort((a, b) =>
    Number(presentIds.has(b.id)) - Number(presentIds.has(a.id)) || a.name.localeCompare(b.name, lang));
  const cards = sorted.map((g) => {
    const present = presentIds.has(g.id);
    const icon = g.icon && /^\d+$/.test(g.id) && /^a?_?[a-f0-9]+$/i.test(g.icon)
      ? `<img class="icon" src="https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128" alt="">`
      : `<span class="fallback">${esc(g.name.trim().charAt(0).toUpperCase() || '?')}</span>`;
    return `<div class="card guild" data-name="${esc(g.name.toLowerCase())}">
      <span class="badge ${present ? 'ok' : 'no'}">${ico(present ? 'check' : 'info',14)}${present ? t('kurovaHere') : t('kurovaNotHere')}</span>
      <div class="top">${icon}<div style="min-width:0"><div class="name">${esc(g.name)}</div>
      <div class="meta">${g.owner ? t('youOwner') : t('youManage')}</div></div></div>
      ${present
        ? `<a class="btn" href="/dashboard/${g.id}">${ico('gear',17)}${t('openPanel')}</a>`
        : `<a class="btn ghost" href="${invite}&guild_id=${g.id}&disable_guild_select=true">${ico('plus',17)}${t('addKurova')}</a>`}
    </div>`;
  }).join('');
  const body = manageable.length
    ? `<input class="search" id="busca" type="search" placeholder="${esc(t('searchServer'))}" aria-label="${esc(t('searchServer'))}">
       <div class="guildgrid" id="lista">${cards}</div>
       <p class="muted" id="sem-resultado" hidden>${t('noServerName')}</p>
       <script>
       const busca=document.getElementById('busca'),cards=[...document.querySelectorAll('#lista .guild')],vazio=document.getElementById('sem-resultado');
       busca.addEventListener('input',()=>{const q=busca.value.trim().toLowerCase();let vis=0;
       for(const c of cards){const show=c.dataset.name.includes(q);c.style.display=show?'':'none';if(show)vis++;}
       vazio.hidden=vis>0;});
       </script>`
    : `<div class="card empty"><div style="display:flex;justify-content:center;margin-bottom:8px"><img src="${KUROVA_LOGO}" alt="" width="84" height="84" style="background:transparent"></div>
       <h3>${t('noManageTitle')}</h3>
       <p>${t('noManageDesc')}</p>
       <p><a class="btn ghost" href="/auth/login">${t('loginAgain')}</a></p></div>`;
  return layout(t('myServers'), `
  <div class="hero" style="padding:14px 0 6px">
    <div class="eyebrow">${t('dashEyebrow')}</div>
    <h1 style="font-size:clamp(21px,3.4vw,28px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px">${t('yourServers')}</h1>
    <p class="lead">${t('yourServersSub')}</p>
  </div>
  ${body}`, session, 'servidores', lang);
}

const ACTIVE_COMMANDS: Array<[KurovaEmoji, string, string]> = [
  ['heart', '/ajuda', 'cmdAjudaDesc'],
  ['star', '/ping', 'cmdPingDesc'],
  ['heart', '/avatar', 'cmdAvatarDesc'],
  ['heart', '/banner', 'cmdBannerDesc'],
];
// [emoji, chave do nome, chave da descrição, funciona?, módulo]
const PLANNED: Array<[KurovaEmoji, string, string, boolean, string]> = [
  ['coin', 'featEconomy', 'modEconomyDesc', false, 'economia'],
  ['ticket', 'featTickets', 'modTicketsDesc', false, 'tickets'],
  ['star', 'modLevels', 'modLevelsDesc', true, 'niveis'],
  ['shield', 'featMod', 'modModDesc', true, 'moderacao'],
  ['envelope', 'featWelcome', 'modWelcomeDesc', true, 'boas-vindas'],
];

export function commandsPage(session: Session | null, commandCount: number, lang: Locale = 'pt-BR') {
  const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const card = (icone: KurovaEmoji, name: string, desc: string, tag: string, modulo: string) =>
    `<div class="card" data-modulo="${modulo}" data-name="${esc((name + ' ' + desc).toLowerCase())}"><div class="ico">${kurovaEmoji(icone,64)}</div><h3>${esc(name)}</h3><p>${desc}</p><span class="tag">${tag}</span>${name.startsWith('/') ? `<br><button class="copy-btn" type="button" data-copy="${esc(name)}">${t('copyCommand')}</button>` : ''}</div>`;
  const cards = ACTIVE_COMMANDS.map(([i, n, d]) => card(i, n, t(d as never), t('tagActive'), 'utilidades')).join('')
    + PLANNED.map(([i, n, d, works, modulo]) => card(i, t(n as never), t(d as never), works ? t('tagWorking') : t('tagSoon'), modulo)).join('');
  return layout(t('navCommands'), `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">${t('navCommands')}</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">${t('commandsTitle')}</h1>
    <p class="lead">${t('commandsLead')}</p>
  </div>
  <div class="notice">${ico('info',20)}<span>${t('commandsNotice', { n: commandCount, plural: commandCount === 1 ? '' : 's' })}</span></div>
  <input class="search" id="busca" type="search" placeholder="${esc(t('searchCommand'))}" aria-label="${esc(t('searchCommand'))}">
  <div class="filters" role="group" aria-label="${esc(t('filterModule'))}">
    ${[['todos',t('filterAll')],['utilidades',t('modUtilidades')],['economia',t('featEconomy')],['niveis',t('featLevels')],['moderacao',t('featMod')],['boas-vindas',t('featWelcome')],['tickets',t('featTickets')]].map(([v,l],i)=>`<button type="button" data-filter="${v}" class="${i===0?'active':''}">${l}</button>`).join('')}
  </div>
  <div class="guildgrid" id="lista">${cards}</div>
  <p class="muted" id="sem-resultado" hidden>${t('nothingFound')}</p>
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
    try{await navigator.clipboard.writeText(b.dataset.copy);b.textContent=${safeJson(t('copied'))};}
    catch(e){b.textContent=b.dataset.copy;}
    setTimeout(()=>b.textContent=${safeJson(t('copyCommand'))},1600);}));
  </script>`, session, 'comandos', lang);
}

export function statusPage(opts: {
  session: Session | null; online: boolean; guildCount: number;
  uptimeMs: number | null; pingMs: number | null; commandCount: number; lang?: Locale;
}) {
  const lang = opts.lang || 'pt-BR'; const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const fmtUptime = (ms: number | null) => {
    if (ms == null) return '—';
    const s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? `${d}d ${h}h ${m}min` : h ? `${h}h ${m}min` : `${m}min ${s % 60}s`;
  };
  const stat = (icone: IconName, big: string, lbl: string) =>
    `<div class="card stat"><div class="ico">${ico(icone,26)}</div><div class="big">${esc(big)}</div><div class="lbl">${lbl}</div></div>`;
  return layout(t('navStatus'), `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">${t('navStatus')}</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">${t('statusTitle')}</h1>
    <p class="lead">${t('statusLead')}</p><p class="muted">${t('updatedAt', { when: new Date().toLocaleString(lang,{timeZone:'America/Recife'}) })}</p>
    <div class="status" style="margin-top:4px"><span class="dot${opts.online ? ' on' : ''}"></span>${ico(opts.online ? 'check' : 'error',17)}${opts.online ? t('online') : t('offline')}</div>
  </div>
  <div class="statgrid">
    ${stat('heart', String(opts.guildCount), t('statGuilds', { plural: opts.guildCount === 1 ? '' : (lang === 'pt-BR' ? 'es' : 's') }))}
    ${stat('clock', fmtUptime(opts.uptimeMs), t('statUptime'))}
    ${stat('fire', opts.pingMs != null && opts.pingMs >= 0 ? `${Math.round(opts.pingMs)} ms` : '—', t('statPing'))}
    ${stat('gear', String(opts.commandCount), t('statCommands'))}
  </div>
  <section><h2>${t('supportTitle')}</h2>
  <p class="sub">${t('supportSub')}</p>
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${kurovaEmoji('ticket',24)}${t('supportServer')}</a></section>`,
    opts.session, 'status', lang);
}

export function faqPage(session: Session | null, lang: Locale = 'pt-BR') {
  const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const qa: Array<[string, string]> = [1,2,3,4,5,6,7].map((n) =>
    [t(`faq${n}q` as never), t(`faq${n}a` as never, { url: SUPPORT_URL })]);
  const items = qa.map(([q, a]) => `<details class="faq"><summary>${ico('info',16)} ${esc(q)}</summary><p>${esc(a)}</p></details>`).join('');
  return layout(t('navFaq'), `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">${t('faqEyebrow')}</div>
    <h1 style="font-size:clamp(32px,5vw,46px)">${t('faqTitle')}</h1>
    <p class="lead">${t('faqLead')}</p>
  </div>${items}
  <section><h2>${t('faqMore')}</h2>
  <p class="sub">${t('faqMoreSub')}</p>
  <a class="btn" href="${SUPPORT_URL}" target="_blank" rel="noopener">${kurovaEmoji('ticket',24)}${t('supportServer')}</a></section>`,
    session, 'faq', lang);
}

export const PANEL_SECTIONS = [
  ['geral', 'gear', 'Geral'],
  ['boas-vindas', 'envelope', 'Boas-vindas'],
  ['moderacao', 'shield', 'Moderação'],
  ['autorole', 'ico:userplus', 'Cargo automático'],
  ['niveis', 'star', 'Níveis e XP'],
  ['tickets', 'ticket', 'Tickets'],
  ['comandos', 'coin', 'Comandos'],
] as const;
export type PanelSection = typeof PANEL_SECTIONS[number][0];

const MODULE_LABEL: Record<string, string> = {
  economia: 'featEconomy', niveis: 'featLevels', moderacao: 'featMod',
  'boas-vindas': 'featWelcome', tickets: 'featTickets', sugestoes: 'modSugestoes', utilidades: 'modUtilidades',
};
const SECTION_LABEL: Record<string, string> = {
  geral: 'secGeral', 'boas-vindas': 'secWelcome', moderacao: 'secMod',
  autorole: 'secAutorole', niveis: 'secLevels', tickets: 'secTickets', comandos: 'secCommands',
};

export interface ChannelOption { id: string; name: string }
export interface RoleOption { id: string; name: string }

export function panelPage(opts: {
  session: Session; guild: SessionGuild; cfg: GuildConfig; section: PanelSection;
  channels?: ChannelOption[]; roles?: RoleOption[]; ranking?: RankingRow[]; lang?: Locale;
  categories?: ChannelOption[]; staffRoles?: RoleOption[]; ticketWarnings?: string[];
}) {
  const { session, guild, cfg, section } = opts;
  const lang = opts.lang || 'pt-BR'; const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const channels = opts.channels || [];
  const roles = opts.roles || [];
  const ranking = opts.ranking || [];
  const categories = opts.categories || [];
  const staffRoles = opts.staffRoles || roles;
  const ticketWarnings = opts.ticketWarnings || [];
  const sidebar = PANEL_SECTIONS.map(([id, icone]) =>
    `<a href="/dashboard/${guild.id}?secao=${id}" class="${section === id ? 'active' : ''}">${icone.startsWith('ico:') ? ico(icone.slice(4) as never,22) : kurovaEmoji(icone as KurovaEmoji,26)}${t(SECTION_LABEL[id] as never)}</a>`).join('')
    + `<a href="/ranking/${guild.id}">${ico('trophy',18)}${t('publicRanking')}</a>`;
  const channelSelect = (id: string, label: string, value: string | null) => `
    <label>${label}<select id="${id}">
      <option value="">${t('noneOption')}</option>
      ${channels.map((c) => `<option value="${c.id}" ${value === c.id ? 'selected' : ''}>#${esc(c.name)}</option>`).join('')}
      ${value && !channels.some((c) => c.id === value) ? `<option value="${esc(value)}" selected>${esc(t('currentChannel', { id: value }))}</option>` : ''}
    </select></label>`;
  const optionSelect = (id: string, label: string, value: string | null, options: ChannelOption[], prefix = '') => `
    <label>${label}<select id="${id}">
      <option value="">${t('noneOption')}</option>
      ${options.map((c) => `<option value="${c.id}" ${value === c.id ? 'selected' : ''}>${prefix}${esc(c.name)}</option>`).join('')}
      ${value && !options.some((c) => c.id === value) ? `<option value="${esc(value)}" selected>${esc(value)}</option>` : ''}
    </select></label>`;
  const preview = (id: string, fallback: string) => `
    <div class="preview" aria-label="${esc(t('previewLabel'))}">
      <div class="who"><span class="av">${kurovaEmoji('heart',30)}</span><b>Kurova</b><span class="bot">BOT</span></div>
      <div id="${id}">${esc(fallback)}</div>
    </div>`;
  let content = '';
  if (section === 'geral') {
    const SOON = ['economia', 'sugestoes'];
    const switches = MODULES.map((m) => SOON.includes(m)
      ? `<div class="switch soon"><span>${t((MODULE_LABEL[m] || m) as never)}<span class="soon-badge">${t('tagSoon')}</span></span><input type="checkbox" id="mod-${m}" disabled ${cfg.modules[m] ? 'checked' : ''}></div>`
      : `<div class="switch"><span>${t((MODULE_LABEL[m] || m) as never)}</span><input type="checkbox" id="mod-${m}" ${cfg.modules[m] ? 'checked' : ''}></div>`).join('');
    content = `<div class="card"><h2 style="font-size:22px">${t('secGeral')}</h2>
      <label>${t('prefixLabel')}
        <span style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
          <input id="prefix" value="${esc(cfg.prefix)}" maxlength="5" pattern="\\S{1,5}" autocomplete="off" spellcheck="false" style="width:110px;margin:6px 0 4px" aria-describedby="prefixHint">
          <span class="muted">${t('prefixExample')} <code id="prefixExample">${esc(cfg.prefix)}ajuda</code></span>
        </span>
      </label>
      <p class="muted" id="prefixHint" style="margin:0 0 14px">${t('prefixHint')}</p>
      <script>
      (function(){var el=document.getElementById('prefix'),ex=document.getElementById('prefixExample'),hint=document.getElementById('prefixHint');
      el.addEventListener('input',function(){var v=el.value;ex.textContent=(v||'!')+'ajuda';
        var ok=v.length>=1&&v.length<=5&&!/\\s/.test(v);
        el.style.borderColor=ok?'':'#e5484d';
        hint.textContent=ok?${safeJson(t('prefixHint'))}:${safeJson(t('prefixInvalid'))};});})();
      </script>
      <label>${t('languageLabel')}<select id="language">
        <option value="pt-BR" ${cfg.language !== 'en-US' && cfg.language !== 'es-ES' ? 'selected' : ''}>Português (Brasil)</option>
        <option value="en-US" ${cfg.language === 'en-US' ? 'selected' : ''}>English (US)</option>
        <option value="es-ES" ${cfg.language === 'es-ES' ? 'selected' : ''}>Español</option>
      </select></label>
      ${channelSelect('logChannelId', t('logChannelLabel'), cfg.logChannelId)}
      <h3 style="margin:18px 0 4px">${t('modulesTitle')}</h3>
      <p class="muted">${t('modulesSub')}</p>${switches}</div>`;
  } else if (section === 'boas-vindas') {
    content = `<div class="card"><h2 style="font-size:22px">${t('welcomeTitle')}</h2>
      <p class="muted">${t('welcomeSub')}</p>
      ${channelSelect('welcomeChannelId', t('welcomeChannel'), cfg.welcomeChannelId)}
      <label>${t('welcomeMessage')}<textarea id="welcomeMessage" maxlength="500" placeholder="${esc(t('welcomePlaceholder'))}">${esc(cfg.welcomeMessage || '')}</textarea></label>
      ${preview('previewWelcome', '')}
      ${channelSelect('goodbyeChannelId', t('goodbyeChannel'), cfg.goodbyeChannelId)}
      <label>${t('goodbyeMessage')}<textarea id="goodbyeMessage" maxlength="500" placeholder="${esc(t('goodbyePlaceholder'))}">${esc(cfg.goodbyeMessage || '')}</textarea></label>
      ${preview('previewGoodbye', '')}</div>
      <script>
      function renderPrev(textareaId, previewId, fallback){
        var ta=document.getElementById(textareaId), pv=document.getElementById(previewId);
        function draw(){var t=(ta.value||fallback)
          .replaceAll('{usuario}',${safeJson(t('newMember'))}).replaceAll('{servidor}',${safeJson(guild.name)}).replaceAll('{membros}','128');
          pv.textContent='';
          t.split(${safeJson(t('newMember'))}).forEach(function(part,i,arr){pv.appendChild(document.createTextNode(part));
            if(i<arr.length-1){var m=document.createElement('span');m.className='mention';m.textContent=${safeJson(t('newMember'))};pv.appendChild(m);}});}
        ta.addEventListener('input',draw);draw();
      }
      renderPrev('welcomeMessage','previewWelcome',${safeJson(t('welcomePlaceholder'))});
      renderPrev('goodbyeMessage','previewGoodbye',${safeJson(t('goodbyePlaceholder'))});
      </script>`;
  } else if (section === 'moderacao') {
    content = `<div class="card"><h2 style="font-size:22px">${t('modTitle')}</h2>
      <p class="muted">${t('modSub')}</p>
      <div class="switch"><span>${t('antiSpam')}</span><input type="checkbox" id="antiSpam" ${cfg.antiSpam ? 'checked' : ''}></div>
      <div class="switch"><span>${t('antiLink')}</span><input type="checkbox" id="antiLink" ${cfg.antiLink ? 'checked' : ''}></div>
      <label style="display:block;margin-top:14px">${t('blockedWords')}<textarea id="blockedWords" rows="5" placeholder="palavra1&#10;palavra2">${esc(cfg.blockedWords.join('\n'))}</textarea></label></div>`;
  } else if (section === 'autorole') {
    content = `<div class="card"><h2 style="font-size:22px">${t('autoroleTitle')}</h2>
      <p class="muted">${t('autoroleSub')}</p>
      <label>${t('autoroleLabel')}<select id="autoroleId">
        <option value="">${t('noneOption')}</option>
        ${roles.map((r) => `<option value="${r.id}" ${cfg.autoroleId === r.id ? 'selected' : ''}>@${esc(r.name)}</option>`).join('')}
        ${cfg.autoroleId && !roles.some((r) => r.id === cfg.autoroleId) ? `<option value="${esc(cfg.autoroleId)}" selected>${esc(t('currentRole', { id: cfg.autoroleId }))}</option>` : ''}
      </select></label></div>`;
  } else if (section === 'niveis') {
    const rows = ranking.length
      ? ranking.map((r, i) => `<div class="rankrow"><span class="pos">${i + 1}º</span><span class="who2">${esc(r.username || r.userId)}</span><span class="meta2">${esc(t('rankMeta', { level: r.level, xp: r.xp, messages: r.messages }))}</span></div>`).join('')
      : `<p class="muted">${t('rankingEmptyPanel')}</p>`;
    content = `<div class="card"><h2 style="font-size:22px">${t('levelsTitle')}</h2>
      <p class="muted">${t('levelsSub')}</p>
      <label>${t('xpPerMessage')}<input id="xpPerMessage" type="number" min="1" max="100" value="${cfg.xpPerMessage}"></label>
      ${channelSelect('levelUpChannelId', t('levelUpChannel'), cfg.levelUpChannelId)}
      <h3 style="margin:20px 0 6px">${ico('trophy',18)} ${t('rankingTitle')}</h3>${rows}
      <p style="margin-top:14px"><a class="btn ghost small" href="/ranking/${guild.id}">${ico('trophy',15)}${t('openPublicRanking')}</a></p></div>`;
  } else if (section === 'tickets') {
    const open = cfg.ticketOpenMessage;
    const inside = cfg.ticketInsideMessage;
    const editor = (prefix: string, msg: typeof open, heading: string) => `
      <div class="tk-editor">
        <h4 style="margin:14px 0 6px">${heading}</h4>
        <div class="tk-grid">
          <label>${t('ticketFormatLabel')}<select id="${prefix}Format">
            <option value="container" ${msg.format !== 'embed' ? 'selected' : ''}>${t('ticketStyleContainer')}</option>
            <option value="embed" ${msg.format === 'embed' ? 'selected' : ''}>${t('ticketStyleEmbed2')}</option>
          </select></label>
          <div class="tk-colorwrap"><label>${t('ticketColorLabel')}</label>
            <input type="hidden" id="${prefix}Color" value="${esc(msg.color || '#000000')}">
            <input type="checkbox" id="${prefix}NoColor" ${msg.color ? '' : 'checked'} hidden>
            <button type="button" class="tk-colorbtn" id="${prefix}ColorBtn" aria-haspopup="true" aria-expanded="false">
              <span class="tk-swatch" id="${prefix}Swatch" style="${msg.color ? `background:${esc(msg.color)}` : ''}"></span>
              <span id="${prefix}ColorName">${esc(msg.color ? msg.color.toUpperCase() : t('ticketNoColor'))}</span><span style="margin-left:auto">▾</span>
            </button>
            <div class="tk-colorpop" id="${prefix}ColorPop" hidden>
              <div class="tk-presets" id="${prefix}Presets"></div>
              <div class="tk-sv" id="${prefix}SV"><span class="tk-sv-dot" id="${prefix}SVDot"></span></div>
              <input type="range" class="tk-hue" id="${prefix}Hue" min="0" max="360" value="0" aria-label="Hue">
              <div class="tk-hexrow"><span class="muted">HEX</span><input id="${prefix}Hex" maxlength="7" value="${esc(msg.color || '')}" placeholder="#RRGGBB" spellcheck="false"></div>
            </div>
          </div>
        </div>
        <div class="tk-editor-grid"><div>
        <label>${t('ticketFieldTitle')} <span class="muted">(100)</span><input id="${prefix}Title" maxlength="100" value="${esc(msg.title)}"></label>
        <label>${t('ticketFieldText')} <span class="muted">(2000)</span><textarea id="${prefix}Text" maxlength="2000" rows="4">${esc(msg.text)}</textarea></label>
        </div>
        <div class="preview" aria-label="${esc(t('previewLabel'))}"><div class="who"><img class="avimg" src="/favicon-180.png" alt=""><b>Kurova</b><span class="app">APP</span><time class="tk-time"></time></div><div class="tkprev" id="${prefix}Preview"></div></div>
        </div>
      </div>`;
    const typeCards = [0,1,2,3,4].map((i) => {
      const type = cfg.ticketTypes[i];
      return `<div class="tk-typecard tk-grid" id="ticketTypeCard${i}" ${type ? '' : 'hidden'}>
        <label>${t('ticketTypeName', { n: i + 1 })}<input id="ticketTypeName${i}" maxlength="50" value="${esc(type?.name || '')}"></label>
        <label>${t('ticketTypeDesc', { n: i + 1 })}<input id="ticketTypeDesc${i}" maxlength="100" value="${esc(type?.description || '')}"></label>
      </div>`;
    }).join('');
    const warn = ticketWarnings.length
      ? `<div class="notice">${ico('info',20)}<span>${esc(t('ticketWarnPerms', { perms: ticketWarnings.join(', ') }))}</span></div>` : '';
    content = `<div class="card"><h2 style="font-size:22px">${t('ticketsTitle')}</h2>
      <p class="muted">${t('ticketsSub')}</p>${warn}
      <h3 style="margin:18px 0 4px">${t('ticketSecConfig')}</h3>
      <div class="switch"><span>${t('ticketsEnabled')}</span><input type="checkbox" id="mod-tickets" ${cfg.modules['tickets'] !== false ? 'checked' : ''}></div>
      <div class="tk-grid">
        ${channelSelect('ticketChannelId', t('ticketChannel'), cfg.ticketChannelId)}
        ${optionSelect('ticketCategoryId', t('ticketCategory'), cfg.ticketCategoryId, categories)}
      </div>
      <div class="tk-grid">
        ${optionSelect('ticketStaffRoleId', t('ticketStaffRole'), cfg.ticketStaffRoleId, staffRoles, '@')}
        ${channelSelect('ticketLogChannelId', t('ticketLogChannel'), cfg.ticketLogChannelId)}
      </div>
      <h3 style="margin:22px 0 4px">${t('ticketSecMessages')}</h3>
      <p class="muted">${t('ticketWelcomeSub')}</p>
      <p class="muted">${t('ticketVarsLabel')} <code>{usuario}</code> <code>{tipo}</code> <code>{assunto}</code> <code>{descricao}</code> <code>{atendente}</code> <code>{servidor}</code></p>
      ${editor('ticketOpen', open, t('ticketOpenMsgTitle'))}
      ${editor('ticketInside', inside, t('ticketWelcomeTitle'))}
      <label>${t('ticketFieldNotice')} <span class="muted">(300)</span><textarea id="ticketTranscriptNotice" maxlength="300" rows="2">${esc(cfg.ticketTranscriptNotice ?? bt(cfg.language, 'tickets.defaultTranscriptNotice'))}</textarea></label>
      <div class="tk-grid">
        <label>${t('ticketFieldClaimed')} <span class="muted">(200)</span><input id="ticketClaimedText" maxlength="200" value="${esc(cfg.ticketClaimedText ?? bt(cfg.language, 'tickets.defaultClaimedText'))}"></label>
        <label>${t('ticketFieldCloseConfirm')} <span class="muted">(300)</span><textarea id="ticketCloseConfirmText" maxlength="300" rows="2">${esc(cfg.ticketCloseConfirmText ?? bt(cfg.language, 'tickets.defaultCloseConfirm'))}</textarea></label>
      </div>
      <div class="tk-grid tk-btnrow">
        <label>${t('ticketClaimLabel')} <span class="muted">(40)</span><input id="ticketClaimLabel" maxlength="40" value="${esc(cfg.ticketClaimLabel ?? bt(cfg.language, 'tickets.claim'))}"></label>
        <label>${t('ticketEmojiLabel')}<input id="ticketClaimEmoji" maxlength="60" value="${esc(cfg.ticketClaimEmoji || '')}" placeholder="🙋 ou &lt;:nome:id&gt;"></label>
      </div>
      <div class="tk-grid tk-btnrow">
        <label>${t('ticketCloseLabel')} <span class="muted">(40)</span><input id="ticketCloseLabel" maxlength="40" value="${esc(cfg.ticketCloseLabel ?? bt(cfg.language, 'tickets.close'))}"></label>
        <label>${t('ticketEmojiLabel')}<input id="ticketCloseEmoji" maxlength="60" value="${esc(cfg.ticketCloseEmoji || '')}" placeholder="🔒 ou &lt;:nome:id&gt;"></label>
      </div>
      <p><button class="btn ghost small" type="button" id="ticketRestoreBtn">${t('ticketRestoreDefault')}</button></p>
      <h3 style="margin:22px 0 4px">${t('ticketSecTypes')}</h3>
      ${typeCards}
      <p><button class="btn ghost small" type="button" id="ticketAddTypeBtn">${t('ticketAddType')}</button></p>
      <script>
      (function(){
        var defaults=${safeJson({openTitle:bt(cfg.language,'tickets.title'),openText:bt(cfg.language,'tickets.defaultMessage'),title:bt(cfg.language,'tickets.defaultTitle'),welcome:bt(cfg.language,'tickets.defaultWelcomeText'),notice:bt(cfg.language,'tickets.defaultTranscriptNotice'),claimed:bt(cfg.language,'tickets.defaultClaimedText'),closeConfirm:bt(cfg.language,'tickets.defaultCloseConfirm'),claim:bt(cfg.language,'tickets.claim'),close:bt(cfg.language,'tickets.close'),waiting:bt(cfg.language,'tickets.statusWaiting'),author:bt(cfg.language,'tickets.authorLine',{user:session.user.username})})};
        var sample={usuario:${safeJson(session.user.username)},tipo:document.getElementById('ticketTypeName0').value||${safeJson(t('ticketPreviewType'))},assunto:${safeJson(t('ticketPreviewSubject'))},descricao:${safeJson(t('ticketPreviewDesc'))},atendente:'Equipe',servidor:${safeJson(guild.name)}};
        function val(id){return document.getElementById(id).value;}
        function fill(tpl){return tpl.replace(/@(everyone|here)\\b/gi,'@\\u200b$1').replace(/<@&(\\d+)>/g,'<@&\\u200b$1').replace(/\\{(usuario|tipo|assunto|descricao|atendente|servidor)\\}/g,function(m,k){return sample[k];});}
        function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;}

        document.querySelectorAll('.tk-time').forEach(function(el){el.textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});});
        function escHtml(x){return x.replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
        function mdInline(x){return escHtml(x)
          .replace(/\\*\\*([^*]+)\\*\\*/g,'<b>$1</b>')
          .replace(/(^|[^*])\\*([^*\\n]+)\\*/g,'$1<i>$2</i>')
          .replace(/\\x60([^\\x60]+)\\x60/g,'<code>$1</code>');}
        function md(text){
          var out=[],list=null;
          function closeList(){if(list){out.push('<ul>'+list+'</ul>');list=null;}}
          fill(text).split('\\n').forEach(function(line){
            var m;
            if(m=line.match(/^###\\s+(.*)/)){closeList();out.push('<h3>'+mdInline(m[1])+'</h3>');}
            else if(m=line.match(/^##\\s+(.*)/)){closeList();out.push('<h2>'+mdInline(m[1])+'</h2>');}
            else if(m=line.match(/^#\\s+(.*)/)){closeList();out.push('<h1>'+mdInline(m[1])+'</h1>');}
            else if(m=line.match(/^-#\\s+(.*)/)){closeList();out.push('<div class="tk-small">'+mdInline(m[1])+'</div>');}
            else if(m=line.match(/^>\\s?(.*)/)){closeList();out.push('<div class="tk-quote">'+mdInline(m[1])+'</div>');}
            else if(m=line.match(/^[-*]\\s+(.*)/)){list=(list||'')+'<li>'+mdInline(m[1])+'</li>';}
            else if(line.trim()===''){closeList();}
            else{closeList();out.push('<p>'+mdInline(line)+'</p>');}
          });
          closeList();return out.join('');
        }
        // seletor de cor próprio
        var PRESETS=[null,'#ffffff','#c0c0c0','#808080','#000000','#e5484d','#3b82f6','#22c55e','#eab308','#8b5cf6','#ec4899'];
        function hsvToHex(h,sv,v){var f=function(n){var k=(n+h/60)%6;return v-v*sv*Math.max(0,Math.min(k,4-k,1));};
          return '#'+[f(5),f(3),f(1)].map(function(x){return Math.round(x*255).toString(16).padStart(2,'0');}).join('');}
        function hexToHsv(hex){var r=parseInt(hex.slice(1,3),16)/255,g=parseInt(hex.slice(3,5),16)/255,b=parseInt(hex.slice(5,7),16)/255;
          var mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,h=0;
          if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}
          return [h,mx?d/mx:0,mx];}
        function initPicker(prefix){
          var btn=document.getElementById(prefix+'ColorBtn'),pop=document.getElementById(prefix+'ColorPop');
          var colorIn=document.getElementById(prefix+'Color'),noIn=document.getElementById(prefix+'NoColor');
          var sw=document.getElementById(prefix+'Swatch'),name=document.getElementById(prefix+'ColorName');
          var presets=document.getElementById(prefix+'Presets'),svEl=document.getElementById(prefix+'SV'),
              dot=document.getElementById(prefix+'SVDot'),hue=document.getElementById(prefix+'Hue'),hex=document.getElementById(prefix+'Hex');
          var hsv=hexToHsv(colorIn.value||'#000000');
          function paint(){
            var no=noIn.checked,hexVal=colorIn.value;
            sw.style.background=no?'':hexVal;
            name.textContent=no?${safeJson(t('ticketNoColor'))}:hexVal.toUpperCase();
            hex.value=no?'':hexVal.toUpperCase();
            hue.value=Math.round(hsv[0]);
            svEl.style.setProperty('--hue',hsvToHex(hsv[0],1,1));
            dot.style.left=(hsv[1]*100)+'%';dot.style.top=((1-hsv[2])*100)+'%';
            dot.style.background=hexVal;
            Array.prototype.forEach.call(presets.children,function(c,i){
              var sel=no?PRESETS[i]===null:PRESETS[i]===hexVal.toLowerCase();
              c.classList.toggle('sel',sel);c.textContent=sel?'✓':'';});
          }
          function setColor(hexVal){
            if(hexVal===null){noIn.checked=true;}
            else{noIn.checked=false;colorIn.value=hexVal.toLowerCase();hsv=hexToHsv(hexVal);}
            paint();colorIn.dispatchEvent(new Event('input',{bubbles:true}));draw();
          }
          PRESETS.forEach(function(c){
            var b=document.createElement('button');b.type='button';b.className='tk-preset'+(c?'':' none');
            if(c)b.style.background=c;b.setAttribute('aria-label',c||${safeJson(t('ticketNoColor'))});
            b.addEventListener('click',function(){setColor(c);});
            presets.appendChild(b);
          });
          btn.addEventListener('click',function(){
            var open=pop.hidden;pop.hidden=!open;btn.setAttribute('aria-expanded',open?'true':'false');paint();});
          document.addEventListener('click',function(e){
            if(!pop.hidden&&!pop.contains(e.target)&&!btn.contains(e.target)){pop.hidden=true;btn.setAttribute('aria-expanded','false');}});
          document.addEventListener('keydown',function(e){
            if(e.key==='Escape'&&!pop.hidden){pop.hidden=true;btn.setAttribute('aria-expanded','false');btn.focus();}});
          function svMove(e){var r=svEl.getBoundingClientRect();
            var x=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));
            var y=Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));
            hsv[1]=x;hsv[2]=1-y;setColor(hsvToHex(hsv[0],hsv[1],hsv[2]));}
          svEl.addEventListener('pointerdown',function(e){svEl.setPointerCapture(e.pointerId);svMove(e);
            var mv=function(ev){svMove(ev);};
            svEl.addEventListener('pointermove',mv);
            svEl.addEventListener('pointerup',function(){svEl.removeEventListener('pointermove',mv);},{once:true});});
          hue.addEventListener('input',function(){hsv[0]=Number(hue.value);setColor(hsvToHex(hsv[0],hsv[1],hsv[2]));});
          hex.addEventListener('input',function(){
            var v=hex.value.trim();if(v&&v[0]!=='#')v='#'+v;
            if(/^#[0-9a-fA-F]{6}$/.test(v)){hex.style.borderColor='';setColor(v);}
            else hex.style.borderColor='#e5484d';});
          paint();
          return paint;
        }
        var paintOpen=initPicker('ticketOpen'),paintInside=initPicker('ticketInside');
        function drawEditor(prefix,extra){
          sample.tipo=document.getElementById('ticketTypeName0').value||${safeJson(t('ticketPreviewType'))};
          var pv=document.getElementById(prefix+'Preview');pv.textContent='';
          var isEmbed=val(prefix+'Format')==='embed';
          var noColor=document.getElementById(prefix+'NoColor').checked;
          pv.className='tkprev '+(isEmbed?'embed':'container');
          pv.style.borderLeft=isEmbed?('4px solid '+(noColor?'#2b2d31':val(prefix+'Color'))):'';
          pv.style.boxShadow=!isEmbed&&!noColor?'inset 4px 0 0 '+val(prefix+'Color'):'';
          var title=val(prefix+'Title').trim();
          if(title){var th=el('div');th.innerHTML=md(title.startsWith('#')?title:'# '+title);pv.appendChild(th);}
          var text=val(prefix+'Text').trim();
          if(text){var td=el('div');td.innerHTML=md(text);pv.appendChild(td);}
          if(extra)extra(pv);
        }
        function draw(){
          drawEditor('ticketOpen',function(pv){
            var sel=el('div','tk-select',sample.tipo+'  ▾');pv.appendChild(sel);
          });
          drawEditor('ticketInside',function(pv){
            pv.appendChild(el('div','tk-small',defaults.author));
            pv.appendChild(el('div','tk-sep'));
            pv.appendChild(el('div','tk-subject',fill('{assunto}')));
            pv.appendChild(el('div','tk-quote',fill('{descricao}')));
            pv.appendChild(el('div','tk-sep'));
            pv.appendChild(el('div',null,defaults.waiting));
            var notice=val('ticketTranscriptNotice').trim().replace(/^-#\\s*/,'');
            if(notice)pv.appendChild(el('div','tk-small',fill(notice)));
            var btns=el('div','tk-btns');
            function tkBtn(cls,emojiId,labelId,def){var b=el('span',cls);var raw=val(emojiId).trim();var m=raw.match(/^<(a)?:([A-Za-z0-9_]{2,32}):(\\d{5,25})>$/);
              if(m){var img=document.createElement('img');img.alt=':'+m[2]+':';img.src='https://cdn.discordapp.com/emojis/'+m[3]+'.'+(m[1]?'gif':'webp')+'?size=32';b.appendChild(img);}
              else if(raw)b.appendChild(el('span',null,raw));
              b.appendChild(el('span',null,val(labelId)||def));return b;}
            btns.appendChild(tkBtn('tk-btn','ticketClaimEmoji','ticketClaimLabel',defaults.claim));
            btns.appendChild(tkBtn('tk-btn red','ticketCloseEmoji','ticketCloseLabel',defaults.close));
            pv.appendChild(btns);
          });
        }
        ['ticketOpenFormat','ticketOpenColor','ticketOpenNoColor','ticketOpenTitle','ticketOpenText','ticketInsideFormat','ticketInsideColor','ticketInsideNoColor','ticketInsideTitle','ticketInsideText','ticketTranscriptNotice','ticketClaimLabel','ticketCloseLabel','ticketClaimEmoji','ticketCloseEmoji','ticketTypeName0'].forEach(function(id){document.getElementById(id).addEventListener('input',draw);});
        document.getElementById('ticketRestoreBtn').addEventListener('click',function(){
          document.getElementById('ticketOpenFormat').value='container';
          document.getElementById('ticketOpenNoColor').checked=true;
          document.getElementById('ticketOpenTitle').value=defaults.openTitle;
          document.getElementById('ticketOpenText').value=defaults.openText;
          document.getElementById('ticketInsideFormat').value='container';
          document.getElementById('ticketInsideNoColor').checked=true;
          document.getElementById('ticketInsideTitle').value=defaults.title;
          document.getElementById('ticketInsideText').value=defaults.welcome;
          document.getElementById('ticketTranscriptNotice').value=defaults.notice;
          document.getElementById('ticketClaimedText').value=defaults.claimed;
          document.getElementById('ticketCloseConfirmText').value=defaults.closeConfirm;
          document.getElementById('ticketClaimLabel').value=defaults.claim;
          document.getElementById('ticketCloseLabel').value=defaults.close;
          document.getElementById('ticketClaimEmoji').value='';
          document.getElementById('ticketCloseEmoji').value='';
          document.getElementById('ticketInsideTitle').dispatchEvent(new Event('input',{bubbles:true}));
          paintOpen();paintInside();draw();
        });
        var addBtn=document.getElementById('ticketAddTypeBtn');
        function syncAdd(){var hidden=[0,1,2,3,4].some(function(i){return document.getElementById('ticketTypeCard'+i).hidden;});addBtn.hidden=!hidden;}
        addBtn.addEventListener('click',function(){
          for(var i=0;i<5;i++){var card=document.getElementById('ticketTypeCard'+i);
            if(card.hidden){card.hidden=false;document.getElementById('ticketTypeName'+i).focus();
              document.getElementById('ticketTypeName'+i).dispatchEvent(new Event('input',{bubbles:true}));break;}}
          syncAdd();
        });
        syncAdd();draw();
      })();
      </script>
      <div class="tk-actions" style="margin-top:16px">
        <button class="btn" type="button" id="ticketSaveBtn" onclick="save()">${ico('check',17)}${t('save')}</button>
        <button class="btn ghost" type="button" id="ticketPublishBtn" onclick="publishTickets()">${ico('check',17)}${t('ticketPublish')}</button>
        <span id="ticketMsg" role="status" class="muted"></span></div></div>`;
  } else {
    const switches = COMMANDS.map((c) =>
      `<div class="switch"><span><code>/${c}</code></span><input type="checkbox" id="cmd-${c}" ${cfg.commandToggles[c] !== false ? 'checked' : ''}></div>`).join('');
    content = `<div class="card"><h2 style="font-size:22px">${t('secCommands')}</h2>
      <p class="muted">${t('commandsPanelSub')}</p>${switches}</div>`;
  }
  // Campos ocultos com o restante da config: salvar uma seção não apaga as outras.
  const hiddenVal = (id: string, value: string) => `<input type="hidden" id="${id}" value="${esc(value)}">`;
  const hidden = [
    section !== 'geral' ? hiddenVal('prefix', cfg.prefix) + hiddenVal('language', cfg.language) + hiddenVal('logChannelId', cfg.logChannelId || '') : '',
    section !== 'boas-vindas' ? hiddenVal('welcomeChannelId', cfg.welcomeChannelId || '') + hiddenVal('welcomeMessage', cfg.welcomeMessage || '') + hiddenVal('goodbyeChannelId', cfg.goodbyeChannelId || '') + hiddenVal('goodbyeMessage', cfg.goodbyeMessage || '') : '',
    section !== 'autorole' ? hiddenVal('autoroleId', cfg.autoroleId || '') : '',
    section !== 'moderacao' ? `<input type="hidden" id="antiSpam" data-checked="${cfg.antiSpam ? '1' : ''}"><input type="hidden" id="antiLink" data-checked="${cfg.antiLink ? '1' : ''}">` + hiddenVal('blockedWords', cfg.blockedWords.join('\n')) : '',
    section !== 'niveis' ? hiddenVal('xpPerMessage', String(cfg.xpPerMessage)) + hiddenVal('levelUpChannelId', cfg.levelUpChannelId || '') : '',
    section !== 'geral' && section !== 'tickets' ? MODULES.map((m) => `<input type="hidden" id="mod-${m}" data-checked="${cfg.modules[m] ? '1' : ''}">`).join('')
      : section === 'tickets' ? MODULES.filter((m) => m !== 'tickets').map((m) => `<input type="hidden" id="mod-${m}" data-checked="${cfg.modules[m] ? '1' : ''}">`).join('') : '',
    section !== 'tickets' ? hiddenVal('ticketChannelId', cfg.ticketChannelId || '') + hiddenVal('ticketCategoryId', cfg.ticketCategoryId || '') + hiddenVal('ticketStaffRoleId', cfg.ticketStaffRoleId || '') + hiddenVal('ticketLogChannelId', cfg.ticketLogChannelId || '') + hiddenVal('ticketMessage', cfg.ticketMessage || '') + hiddenVal('ticketMessageId', cfg.ticketMessageId || '')
      + [0,1,2,3,4].map((i) => hiddenVal(`ticketTypeName${i}`, cfg.ticketTypes[i]?.name || '') + hiddenVal(`ticketTypeDesc${i}`, cfg.ticketTypes[i]?.description || '')).join('')
      + hiddenVal('ticketOpenFormat', cfg.ticketOpenMessage.format) + hiddenVal('ticketOpenColor', cfg.ticketOpenMessage.color || '#000000')
      + `<input type="hidden" id="ticketOpenNoColor" data-checked="${cfg.ticketOpenMessage.color ? '' : '1'}">`
      + hiddenVal('ticketOpenTitle', cfg.ticketOpenMessage.title) + hiddenVal('ticketOpenText', cfg.ticketOpenMessage.text)
      + hiddenVal('ticketInsideFormat', cfg.ticketInsideMessage.format) + hiddenVal('ticketInsideColor', cfg.ticketInsideMessage.color || '#000000')
      + `<input type="hidden" id="ticketInsideNoColor" data-checked="${cfg.ticketInsideMessage.color ? '' : '1'}">`
      + hiddenVal('ticketInsideTitle', cfg.ticketInsideMessage.title) + hiddenVal('ticketInsideText', cfg.ticketInsideMessage.text)
      + hiddenVal('ticketWelcomeTitle', cfg.ticketWelcomeTitle ?? bt(cfg.language, 'tickets.defaultTitle'))
      + hiddenVal('ticketWelcomeText', cfg.ticketWelcomeText ?? bt(cfg.language, 'tickets.defaultWelcomeText'))
      + hiddenVal('ticketTranscriptNotice', cfg.ticketTranscriptNotice ?? bt(cfg.language, 'tickets.defaultTranscriptNotice'))
      + hiddenVal('ticketClaimedText', cfg.ticketClaimedText ?? bt(cfg.language, 'tickets.defaultClaimedText'))
      + hiddenVal('ticketCloseConfirmText', cfg.ticketCloseConfirmText ?? bt(cfg.language, 'tickets.defaultCloseConfirm'))
      + hiddenVal('ticketClaimLabel', cfg.ticketClaimLabel ?? bt(cfg.language, 'tickets.claim'))
      + hiddenVal('ticketCloseLabel', cfg.ticketCloseLabel ?? bt(cfg.language, 'tickets.close'))
      + hiddenVal('ticketClaimEmoji', cfg.ticketClaimEmoji || '') + hiddenVal('ticketCloseEmoji', cfg.ticketCloseEmoji || '') + hiddenVal('ticketStyle', cfg.ticketStyle || 'container')
      : hiddenVal('ticketMessageId', cfg.ticketMessageId || ''),
    section !== 'comandos' ? COMMANDS.map((c) => `<input type="hidden" id="cmd-${c}" data-checked="${cfg.commandToggles[c] !== false ? '1' : ''}">`).join('') : '',
  ].join('');
  const saveScript = `<script>
  const modules=${safeJson(MODULES)}, commands=${safeJson(COMMANDS)};
  const msg=document.getElementById('msg');let dirty=false;
  function markDirty(){if(!dirty){dirty=true;msg.className='dirty';msg.textContent=${safeJson(t('unsaved'))};document.getElementById('savebar').classList.add('show');}}
  document.querySelectorAll('input,textarea,select').forEach(el=>el.addEventListener('input',markDirty));
  window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();}});
  function val(id){const el=document.getElementById(id);return el?el.value:'';}
  function on(id){const el=document.getElementById(id);if(!el)return false;return el.type==='checkbox'?el.checked:el.dataset.checked==='1';}
  async function save(){const pfx=val('prefix');
    if(!(pfx.length>=1&&pfx.length<=5&&!/\\s/.test(pfx))){msg.className='err';msg.textContent=${safeJson(t('prefixInvalid'))};document.getElementById('savebar').classList.add('show');const pe=document.getElementById('prefix');if(pe)pe.focus();return;}
    const btn=document.getElementById('savebtn');btn.disabled=true;
    msg.className='';msg.textContent=${safeJson(t('saving'))};
    const body={modules:{},commandToggles:{},prefix:val('prefix'),language:val('language'),logChannelId:val('logChannelId'),
      welcomeChannelId:val('welcomeChannelId'),welcomeMessage:val('welcomeMessage'),
      goodbyeChannelId:val('goodbyeChannelId'),goodbyeMessage:val('goodbyeMessage'),autoroleId:val('autoroleId'),
      antiSpam:on('antiSpam'),antiLink:on('antiLink'),blockedWords:val('blockedWords'),
      xpPerMessage:Number(val('xpPerMessage')),levelUpChannelId:val('levelUpChannelId'),
      ticketChannelId:val('ticketChannelId'),ticketCategoryId:val('ticketCategoryId'),
      ticketStaffRoleId:val('ticketStaffRoleId'),ticketLogChannelId:val('ticketLogChannelId'),
      ticketMessage:val('ticketMessage'),ticketMessageId:val('ticketMessageId'),
      ticketTypes:[0,1,2,3,4].map(i=>({name:val('ticketTypeName'+i),description:val('ticketTypeDesc'+i)})),
      ticketOpenMessage:{format:val('ticketOpenFormat'),color:on('ticketOpenNoColor')?null:val('ticketOpenColor'),title:val('ticketOpenTitle'),text:val('ticketOpenText')},
      ticketInsideMessage:{format:val('ticketInsideFormat'),color:on('ticketInsideNoColor')?null:val('ticketInsideColor'),title:val('ticketInsideTitle'),text:val('ticketInsideText')},
      ticketWelcomeTitle:val('ticketInsideTitle'),ticketWelcomeText:val('ticketInsideText'),
      ticketTranscriptNotice:val('ticketTranscriptNotice'),ticketClaimedText:val('ticketClaimedText'),
      ticketCloseConfirmText:val('ticketCloseConfirmText'),ticketClaimLabel:val('ticketClaimLabel'),
      ticketCloseLabel:val('ticketCloseLabel'),ticketClaimEmoji:val('ticketClaimEmoji'),ticketCloseEmoji:val('ticketCloseEmoji'),ticketStyle:val('ticketInsideFormat')};
    modules.forEach(m=>body.modules[m]=on('mod-'+m));
    commands.forEach(c=>body.commandToggles[c]=on('cmd-'+c));
    try{const r=await fetch('/api/guilds/${guild.id}/config',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':'${session.csrf}'},body:JSON.stringify(body)});
      if(r.ok){dirty=false;msg.className='saved';msg.innerHTML='${ico('check',18)}'+${safeJson(t('savedApplied'))};if(window.kurovaHeartRain)window.kurovaHeartRain();setTimeout(()=>document.getElementById('savebar').classList.remove('show'),2600);}
      else{let m=${safeJson(t('saveError'))};try{const j=await r.json();if(j&&j.error)m=j.error;}catch(_){}msg.className='err';msg.textContent=m;}}
    catch(e){msg.className='err';msg.textContent=${safeJson(t('saveConnError'))};}
    btn.disabled=false;return !dirty;}
  async function publishTickets(){const tm=document.getElementById('ticketMsg');const pb=document.getElementById('ticketPublishBtn');
    if(dirty){if(tm)tm.textContent=${safeJson(t('ticketSaveFirst'))};return;}
    if(pb)pb.disabled=true;if(tm)tm.textContent=${safeJson(t('ticketPublishing'))};
    try{const r=await fetch('/api/guilds/${guild.id}/tickets/publish',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':'${session.csrf}'},body:'{}'});
      if(r.ok){if(tm)tm.textContent=${safeJson(t('ticketPublished'))};if(window.kurovaHeartRain)window.kurovaHeartRain();}
      else{let m=${safeJson(t('ticketPublishError'))};try{const j=await r.json();if(j&&j.error)m=j.error;}catch(_){}if(tm)tm.textContent=m;}}
    catch(e){if(tm)tm.textContent=${safeJson(t('ticketPublishError'))};}
    if(pb)pb.disabled=false;}
  </script>`;
  return layout(guild.name, `
  <p style="margin:10px 0 0"><a class="backbtn" href="/dashboard">${ico('arrowleft',16)}${t('myServers')}</a></p>
  <div class="hero" style="padding:6px 0 10px"><div class="eyebrow">${t('panelEyebrow')}</div>
  <h1 style="font-size:clamp(20px,3.2vw,27px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px">${esc(guild.name)}</h1></div>
  <div class="panel">
    <aside class="sidebar"><div class="gname">${esc(guild.name)}</div>${sidebar}</aside>
    <div>${content}${hidden}
    <div class="savebar" id="savebar"><span id="msg" role="status">${t('unsaved')}</span><button class="btn ghost" type="button" onclick="location.reload()">${t('discard')}</button><button class="btn" id="savebtn" onclick="save()">${ico('check',17)}${t('save')}</button></div>
    </div>
  </div>${saveScript}`, session, 'painel', lang);
}

export function rankingPage(opts: { session: Session | null; guildName: string; ranking: RankingRow[]; lang?: Locale }) {
  const lang = opts.lang || 'pt-BR'; const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  const rows = opts.ranking.length
    ? opts.ranking.map((r, i) => `<div class="rankrow"><span class="pos">${i + 1}º</span><span class="who2">${esc(r.username || r.userId)}</span><span class="meta2">${esc(t('rankMetaFull', { level: r.level, xp: r.xp, messages: r.messages }))}</span></div>`).join('')
    : `<p class="muted">${t('rankingEmpty')}</p>`;
  return layout(`${t('rankingTop')} — ${opts.guildName}`, `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">${t('rankingEyebrow')}</div>
    <h1 style="font-size:clamp(30px,5vw,44px)">${esc(opts.guildName)}</h1>
    <p class="lead">${t('rankingLead')}</p>
  </div>
  <div class="card"><h2 style="font-size:22px">${ico('trophy',20)} ${t('rankingTop')}</h2>${rows}</div>`,
    opts.session, 'status', lang);
}

export function setupPage(redirectUri: string, lang: Locale = 'pt-BR') {
  const t = (k: Parameters<typeof st>[1], v?: Record<string,string|number>) => st(lang, k, v);
  return layout(t('setupTitle'), `
  <div class="hero" style="padding:40px 0 8px">
    <div class="eyebrow">${t('setupEyebrow')}</div>
    <h1 style="font-size:clamp(30px,5vw,44px)">${t('setupHeading')}</h1>
    <p class="lead">${t('setupLead')}</p>
  </div>
  <div class="card">
    <h3>${t('setup1Title')}</h3>
    <p>${t('setup1Desc')}</p>
    <p><code>${esc(redirectUri)}</code></p>
    <h3 style="margin-top:22px">${t('setup2Title')}</h3>
    <p>${t('setup2Desc')}</p>
    <p><code>DISCORD_CLIENT_SECRET</code> <span class="muted">${t('setup2Note')}</span></p>
    <p class="muted">${t('setupFoot')}</p>
    <p><a class="btn" href="/">${kurovaEmoji('heart',24)}${t('backHome')}</a></p>
  </div>`, null, 'simples', lang);
}

export function messagePage(title: string, heading: string, html: string, session?: Session | null, lang: Locale = 'pt-BR') {
  return layout(title, `<div class="hero"><h1 style="font-size:clamp(28px,5vw,40px)">${esc(heading)}</h1>
  <div class="card">${html}</div></div>`, session, 'simples', lang);
}

// ---------- VIP / pagamento Pix ----------
const VIP_CSS = `<style>
.vip-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.vip-plan{cursor:pointer;text-align:left;width:100%;font:inherit;color:var(--text)}
.vip-plan[aria-checked="true"]{border-color:#f5f5f5;box-shadow:0 0 0 3px rgba(245,245,245,.25)}
.vip-price{font-size:34px;font-weight:900}.vip-qr{display:block;margin:14px auto;max-width:min(280px,80vw);width:100%;background:#fff;border-radius:14px;padding:10px}
.vip-code{word-break:break-all;background:#0d0d0d;border:2px solid var(--line);border-radius:14px;padding:12px;font-size:13px}
.vip-status{font-weight:900;font-size:18px}.vip-countdown{font-size:clamp(42px,9vw,64px);font-weight:900;text-align:center;letter-spacing:2px;margin:8px 0}.vip-countdown-label{text-align:center}.vip-table{width:100%;border-collapse:collapse}.vip-table td,.vip-table th{padding:9px 6px;border-bottom:1px solid var(--line);text-align:left;font-size:14.5px}
.vip-error{display:block;background:rgba(255,70,70,.14);border:2px solid #ff5a5a;border-radius:14px;padding:14px 16px;color:#ffd7d7;font-weight:800;font-size:16px;margin:14px 0}
.vip-error[hidden]{display:none}
@media(max-width:640px){.vip-grid{grid-template-columns:1fr}}
</style>`;
export interface VipGuildOption { id: string; name: string }
export function vipPage(opts: { session: Session; guilds: VipGuildOption[]; configured: boolean; environment: string; csrf: string; preselectGuildId?: string }) {
  const guildOptions = opts.guilds.map((g) => `<option value="${esc(g.id)}"${g.id === opts.preselectGuildId ? ' selected' : ''}>${esc(g.name)}</option>`).join('');
  const body = `${VIP_CSS}
  <section><h1 style="font-size:clamp(30px,5vw,46px)">Kurova VIP</h1>
  <p class="sub">Por servidor, 30 dias por compra, pago com Pix pelo Mercado Pago. Quem gerencia o servidor compra; os benefícios valem só naquele servidor.</p>
  ${opts.configured ? (opts.environment === 'test' ? '<div class="notice">Ambiente de teste do Mercado Pago: nenhum dinheiro real é cobrado.</div>' : '') : '<div class="notice">Pagamento ainda não configurado no servidor. A tela está pronta; falta conectar o Mercado Pago.</div>'}
  ${opts.guilds.length ? `
  <div class="card">
    <label for="vip-guild">Servidor</label>
    <select id="vip-guild">${guildOptions}</select>
    <div class="vip-grid" role="radiogroup" aria-label="Plano">
      <button type="button" class="card vip-plan" data-plan="prata" role="radio" aria-checked="true"><h3>◆ Prata</h3><div class="vip-price">R$ 7,90</div><p>30 dias de VIP neste servidor.</p></button>
      <button type="button" class="card vip-plan" data-plan="diamante" role="radio" aria-checked="false"><h3>◆ Diamante</h3><div class="vip-price">R$ 14,90</div><p>30 dias de VIP Diamante neste servidor.</p></button>
    </div>
    <label for="vip-email">Seu e-mail (para o Pix)</label>
    <input id="vip-email" type="email" autocomplete="email" placeholder="voce@email.com">
    <div class="notice" id="vip-summary"></div>
    <label style="display:flex;gap:10px;align-items:flex-start"><input id="vip-terms" type="checkbox" style="width:auto;margin-top:4px"><span>Li e aceito os <a href="/termos" target="_blank" rel="noopener">termos</a> e a <a href="/reembolso" target="_blank" rel="noopener">política de reembolso</a>.</span></label>
    <p><button class="btn" id="vip-generate" type="button" ${opts.configured ? '' : 'disabled'}>Gerar Pix</button></p>
    <p id="vip-error" class="vip-error" role="alert" hidden></p>
  </div>` : '<div class="card empty">Nenhum servidor seu com a Kurova dentro e permissão de gerenciar. Adicione a Kurova ao servidor primeiro.</div>'}
  </section>
  <script>
  (function(){
    var csrf=${JSON.stringify(opts.csrf)},plan='prata';
    var prices={prata:'R$ 7,90',diamante:'R$ 14,90'},names={prata:'Prata',diamante:'Diamante'};
    var guild=document.getElementById('vip-guild');if(!guild)return;
    function summary(){var g=guild.options[guild.selectedIndex];document.getElementById('vip-summary').textContent='Resumo: VIP '+names[plan]+' por 30 dias em '+(g?g.text:'')+' — '+prices[plan]+' via Pix. Se o mesmo plano ainda estiver ativo, os dias somam.';}
    document.querySelectorAll('.vip-plan').forEach(function(b){b.addEventListener('click',function(){plan=b.dataset.plan;document.querySelectorAll('.vip-plan').forEach(function(x){x.setAttribute('aria-checked',x===b?'true':'false')});summary();});});
    guild.addEventListener('change',summary);summary();
    function err(m){var e=document.getElementById('vip-error');e.textContent=m||'';e.hidden=!m;if(m)e.scrollIntoView({block:'nearest'});}
    function generate(){
      err('');
      if(!document.getElementById('vip-terms').checked){err('Aceite os termos para continuar.');return;}
      var email=document.getElementById('vip-email').value.trim();
      if(!/^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(email)){err('Informe um e-mail válido para o Pix.');return;}
      var btn=document.getElementById('vip-generate');btn.disabled=true;
      fetch('/api/vip/orders',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify({guildId:guild.value,plan:plan,email:email,terms:true})})
      .then(function(r){return r.json().then(function(o){if(!r.ok)throw new Error(o.error||'Não deu para gerar o Pix.');return o;});})
      .then(function(o){window.location.href='/vip/pagamento/'+o.id;})
      .catch(function(e){err(e.message);})
      .finally(function(){btn.disabled=false;});
    }
    document.getElementById('vip-generate').addEventListener('click',generate);
  })();
  </script>`;
  return layout('VIP', body, opts.session, 'simples');
}

export function vipPaymentPage(opts: { session: Session; csrf: string; guildName: string; order: { id: string; guildId: string; plan: string; amountCents: number; status: string; qrCode: string | null; qrCodeBase64: string | null; pixExpiresAt: Date | null; payerEmail: string } }) {
  const o = opts.order;
  const planName = o.plan === 'diamante' ? 'Diamante' : 'Prata';
  const amount = `R$ ${(o.amountCents / 100).toFixed(2).replace('.', ',')}`;
  const body = `${VIP_CSS}
  <section><h1 style="font-size:clamp(30px,5vw,46px)">Pagamento Pix</h1>
  <p class="sub">VIP ${esc(planName)} por 30 dias em <b>${esc(opts.guildName)}</b> — ${esc(amount)}.</p>
  <div class="card">
    <p class="vip-status" id="vip-status">${o.status === 'approved' ? 'Pagamento aprovado. VIP liberado!' : 'Aguardando pagamento…'}</p>
    <div id="vip-pay-box"${o.status === 'approved' ? ' hidden' : ''}>
    <p class="muted vip-countdown-label">Tempo para pagar</p>
    <div class="vip-countdown" id="vip-countdown">--:--</div>
    ${o.qrCodeBase64 && /^[A-Za-z0-9+/=]+$/.test(o.qrCodeBase64) ? `<img class="vip-qr" id="vip-qr" alt="QR Code Pix" src="data:image/png;base64,${o.qrCodeBase64}">` : ''}
    <p><b>Pix Copia e Cola</b></p>
    <div class="vip-code" id="vip-code">${esc(o.qrCode || '')}</div>
    <p><button class="btn ghost" id="vip-copy" type="button">Copiar código</button>
    <button class="btn" id="vip-regenerate" type="button" hidden>Gerar outro Pix</button></p>
    <p id="vip-error" class="vip-error" role="alert" hidden></p></div>
    <p class="muted">Depois de pagar, esta tela confirma sozinha e te leva pro <a href="/meu-vip">Meu VIP</a>.</p>
  </div></section>
  <script>
  (function(){
    var csrf=${JSON.stringify(opts.csrf)},orderId=${JSON.stringify(o.id)},guildId=${JSON.stringify(o.guildId)},plan=${JSON.stringify(o.plan)},email=${JSON.stringify(o.payerEmail)};
    var expiresAt=${o.pixExpiresAt ? Date.parse(String(o.pixExpiresAt)) : 0},timer=null,poll=null,done=false;
    function fmt(ms){var s=Math.min(1800,Math.max(0,Math.floor(ms/1000)));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
    function tick(){document.getElementById('vip-countdown').textContent=expiresAt?fmt(expiresAt-Date.now()):'--:--';}
    function stop(){if(timer)clearInterval(timer);if(poll)clearInterval(poll);timer=poll=null;}
    function setStatus(o){
      if(o.pixExpiresAt)expiresAt=Date.parse(o.pixExpiresAt);
      var st=document.getElementById('vip-status'),rg=document.getElementById('vip-regenerate');
      if(o.status==='approved'){st.textContent='Pagamento aprovado. VIP liberado!';rg.hidden=true;document.getElementById('vip-pay-box').hidden=true;stop();if(!done){done=true;setTimeout(function(){window.location.href='/meu-vip';},1500);}return;}
      if(o.status==='expired'||o.status==='rejected'||o.status==='failed'){st.textContent=o.status==='expired'?'Pix expirado.':'Pagamento não concluído.';rg.hidden=false;document.getElementById('vip-pay-box').hidden=false;stop();document.getElementById('vip-countdown').textContent='00:00';return;}
      st.textContent='Aguardando pagamento…';rg.hidden=true;tick();
    }
    tick();timer=setInterval(tick,1000);
    function check(){fetch('/api/vip/orders/'+orderId).then(function(r){return r.json()}).then(function(o){if(o&&o.status)setStatus(o);}).catch(function(){});}
    check();poll=setInterval(check,4000);
    document.getElementById('vip-copy').addEventListener('click',function(){var c=document.getElementById('vip-code').textContent;navigator.clipboard&&navigator.clipboard.writeText(c);this.textContent='Copiado!';var b=this;setTimeout(function(){b.textContent='Copiar código';},2000);});
    document.getElementById('vip-regenerate').addEventListener('click',function(){
      var btn=this;btn.disabled=true;
      fetch('/api/vip/orders',{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':csrf},body:JSON.stringify({guildId:guildId,plan:plan,email:email,terms:true})})
      .then(function(r){return r.json().then(function(o){if(!r.ok)throw new Error(o.error||'Não deu para gerar o Pix.');return o;});})
      .then(function(o){window.location.href='/vip/pagamento/'+o.id;})
      .catch(function(e){var el=document.getElementById('vip-error');el.textContent=e.message;el.hidden=false;btn.disabled=false;});
    });
  })();
  </script>`;
  return layout('Pagamento Pix', body, opts.session, 'simples');
}
export function myVipPage(opts: { session: Session; subscriptions: Array<{ guildId: string; guildName: string; plan: string; expiresAt: Date }>; orders: Array<{ id: string; guildName: string; plan: string; amountCents: number; status: string; createdAt: Date; vipExpiresAtAfter: Date | null }> }) {
  const fmtDate = (d: Date) => new Date(d).toLocaleString('pt-BR');
  const statusPt: Record<string, string> = { pending: 'aguardando', approved: 'aprovado', expired: 'expirado', rejected: 'recusado', failed: 'falhou' };
  const subs = opts.subscriptions.length ? opts.subscriptions.map((s) => {
    const active = new Date(s.expiresAt) > new Date();
    return `<div class="card"><h3>${esc(s.guildName)}</h3><p>Plano <b>${esc(s.plan)}</b> — ${active ? 'ativo até' : 'venceu em'} ${esc(fmtDate(s.expiresAt))}.</p><p><a class="btn small" href="/vip?servidor=${esc(s.guildId)}">Renovar</a></p></div>`;
  }).join('') : '<div class="card empty">Nenhum VIP ainda. <a href="/vip">Ver planos</a></div>';
  const rows = opts.orders.map((o) => `<tr><td>${esc(fmtDate(o.createdAt))}</td><td>${esc(o.guildName)}</td><td>${esc(o.plan)}</td><td>R$ ${(o.amountCents / 100).toFixed(2).replace('.', ',')}</td><td>${esc(statusPt[o.status] || o.status)}</td><td>${o.vipExpiresAtAfter ? esc(fmtDate(o.vipExpiresAtAfter)) : '—'}</td></tr>`).join('');
  return layout('Meu VIP', `${VIP_CSS}<section><h1 style="font-size:clamp(30px,5vw,46px)">Meu VIP</h1>
  <div class="grid">${subs}</div>
  <h2 style="margin-top:40px">Histórico de pagamentos</h2>
  ${rows ? `<div class="card" style="overflow-x:auto"><table class="vip-table"><tr><th>Data</th><th>Servidor</th><th>Plano</th><th>Valor</th><th>Status</th><th>VIP até</th></tr>${rows}</table></div>` : '<p class="muted">Nenhum pagamento ainda.</p>'}
  </section>`, opts.session, 'simples');
}
export function termsPage(session: Session | null) {
  return layout('Termos', `<section><h1 style="font-size:clamp(30px,5vw,46px)">Termos do VIP</h1><div class="card">
  <p>O VIP da Kurova é um benefício digital por servidor do Discord: plano Prata por R$ 7,90 ou Diamante por R$ 14,90, cada compra valendo 30 dias naquele servidor.</p>
  <p>Comprar de novo o mesmo plano ainda ativo soma 30 dias à validade. Quando o VIP vence, o servidor volta ao padrão sem apagar as configurações salvas.</p>
  <p>Só quem tem permissão de gerenciar o servidor pode comprar. O pagamento é feito com Pix pelo Mercado Pago; a liberação acontece após a confirmação do pagamento.</p>
  <p>Uso abusivo (por exemplo, perfil que imita o Discord ou a equipe oficial) pode ser removido. Dúvidas no <a href="${SUPPORT_URL}">servidor de suporte</a>.</p>
  <p>Veja também a <a href="/reembolso">política de reembolso</a>.</p></div></section>`, session, 'simples');
}
export function refundPage(session: Session | null) {
  return layout('Reembolso', `<section><h1 style="font-size:clamp(30px,5vw,46px)">Reembolso</h1><div class="card">
  <p>Se o Pix foi pago e o VIP não foi liberado, fale no <a href="${SUPPORT_URL}">servidor de suporte</a> com a data e o servidor: a gente confere e libera ou devolve o valor.</p>
  <p>Arrependimento em até 7 dias da compra, sem uso dos benefícios, pode ser pedido pelo suporte e é devolvido pelo mesmo meio de pagamento, conforme o Código de Defesa do Consumidor.</p>
  <p>Depois de usado o benefício ou passados os 7 dias, o valor não é devolvido; o VIP continua valendo até o fim da validade comprada.</p></div></section>`, session, 'simples');
}
