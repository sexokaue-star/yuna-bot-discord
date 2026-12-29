// Páginas do dashboard (etapa 1: inicial + seleção de servidor).
// Tema preto/branco monocromático (identidade Kurova), responsivo, pt-BR. Sem dados falsos:
// status e servidores vêm do cliente real do bot / da sessão OAuth.
import type { Session, SessionGuild } from './auth.js';
import { icon as ico, type IconName } from './icons.js';

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const CSS = `
:root{--bg:#0a0a0c;--panel:#131318;--panel2:#1a1a21;--line:#26262f;--text:#f4f4f6;--muted:#a1a1ad;--accent:#ffffff;--accent2:#d4d4d8;--green:#22c55e;--red:#ef4444}
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:radial-gradient(900px 480px at 80% -10%,rgba(255,255,255,.10),transparent 60%),radial-gradient(700px 420px at -10% 20%,rgba(255,255,255,.05),transparent 55%),var(--bg);color:var(--text);font-family:Inter,system-ui,-apple-system,"Segoe UI",sans-serif;line-height:1.55}
a{color:var(--accent2)}main{max-width:1080px;margin:auto;padding:0 20px 72px}
nav{display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:20px 0}
.logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:20px;color:var(--text);text-decoration:none}
.logo .mark{width:36px;height:36px;border-radius:11px;background:linear-gradient(135deg,#3f3f46,#09090b);display:grid;place-items:center;font-size:19px}
.navlinks{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.btn{display:inline-block;background:var(--accent);color:#09090b;padding:12px 22px;border-radius:12px;text-decoration:none;font-weight:700;border:0;cursor:pointer;font-size:15px;transition:.15s}
.btn:hover{background:var(--accent2)} .btn.ghost{background:var(--panel2);color:var(--text);border:1px solid var(--line)} .btn.ghost:hover{border-color:var(--accent)}
.btn.small{padding:9px 16px;font-size:14px}
.hero{padding:56px 0 40px;max-width:760px}
.eyebrow{color:var(--accent2);font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:13px}
h1{font-size:clamp(36px,6vw,58px);line-height:1.08;margin:12px 0 16px}h1 .accent{color:var(--accent)}
.lead{color:var(--muted);font-size:clamp(16px,2.4vw,19px);margin:0 0 28px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.status{display:inline-flex;align-items:center;gap:9px;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:8px 16px;margin-top:26px;font-size:14px;color:var(--muted)}
.dot{width:10px;height:10px;border-radius:50%;background:var(--red);flex:none}.dot.on{background:var(--green);box-shadow:0 0 10px var(--green)}
section{margin-top:56px}h2{font-size:clamp(24px,4vw,32px);margin:0 0 8px}.sub{color:var(--muted);margin:0 0 24px;max-width:640px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:14px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px}
.card:hover{border-color:rgba(255,255,255,.45)} .card .ico{margin-bottom:12px;color:var(--text);display:flex}.ico-svg{flex:none;vertical-align:-3px}.btn .ico-svg{margin-right:8px}.status .ico-svg{color:var(--text)}.badge .ico-svg{margin-right:6px}.logo .mark .ico-svg{color:#fff}
.card h3{margin:0 0 6px;font-size:17px}.card p{margin:0;color:var(--muted);font-size:14.5px}
.tag{display:inline-block;margin-top:12px;font-size:12px;font-weight:700;color:var(--accent2);background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.35);padding:3px 10px;border-radius:999px}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:14px;counter-reset:passo}
.step{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:22px}
.step b{color:var(--accent)} .step p{color:var(--muted);margin:6px 0 0;font-size:14.5px}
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
.badge{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;align-self:flex-start}
.badge.ok{color:var(--green);background:rgba(34,197,94,.12);border:1px solid rgba(34,197,94,.4)}
.badge.no{color:var(--muted);background:var(--panel2);border:1px solid var(--line)}
.empty{text-align:center;padding:48px 22px;color:var(--muted)}
input,textarea,select{width:100%;background:#0d0d11;color:var(--text);border:1px solid var(--line);border-radius:10px;padding:11px;margin:6px 0 14px;font:inherit}
label{font-size:14px;color:#d4d4da}.switch{display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.switch input{width:auto;margin:0;accent-color:var(--accent);transform:scale(1.25)}
.muted{color:var(--muted)}code{background:var(--panel2);padding:2px 7px;border-radius:6px;font-size:13px;word-break:break-all}
@media(max-width:560px){.hero{padding:36px 0 28px}.cta .btn{flex:1;text-align:center}nav{padding:16px 0}}
`;

export function layout(title: string, body: string, session?: Session | null) {
  const user = session
    ? `<span class="userchip">${session.user.avatar ? `<img src="https://cdn.discordapp.com/avatars/${session.user.id}/${session.user.avatar}.png?size=64" alt="">` : ''}${esc(session.user.username)}</span>
       <a class="btn ghost small" href="/dashboard">${ico('gear',15)}Meus servidores</a><a class="btn ghost small" href="/auth/logout">Sair</a>`
    : `<a class="btn small" href="/auth/login">${ico('heart',17)}Entrar com Discord</a>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} — Kurova</title><meta name="description" content="Kurova, bot de Discord configurável pelo navegador: economia, níveis, moderação, boas-vindas e tickets.">
<style>${CSS}</style></head><body><main>
<nav><a class="logo" href="/"><span class="mark">${ico('heart',20)}</span>Kurova</a><div class="navlinks">${user}</div></nav>
${body}
<footer><span>Kurova — bot de Discord em construção, feito no Brasil.</span><span><a href="/">Início</a> · <a href="/dashboard">Dashboard</a></span></footer>
</main></body></html>`;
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
    <h1>A Kurova cuida do seu servidor, <span class="accent">do seu jeito</span>.</h1>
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
  </section>`, session);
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
  ${body}`, session);
}

export function messagePage(title: string, heading: string, html: string, session?: Session | null) {
  return layout(title, `<div class="hero"><h1 style="font-size:clamp(28px,5vw,40px)">${esc(heading)}</h1>
  <div class="card">${html}</div></div>`, session);
}
