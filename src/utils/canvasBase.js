// Helpers compartilhados dos cartões em imagem (/rank e /leaderboard).
// Usa @napi-rs/canvas com a fonte DejaVuSans-Bold do repositório
// (assets/fonts/). Se a fonte não existir, o canvas usa a padrão.
const path = require('node:path');
const { GlobalFonts, loadImage } = require('@napi-rs/canvas');

const FONTE = path.join(__dirname, '..', '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');
try {
  GlobalFonts.registerFromPath(FONTE, 'Kurova');
} catch {
  // Sem a fonte do repo, o canvas usa a fonte padrão do sistema.
}

const YUNA_ARTE = path.join(__dirname, '..', '..', 'assets', 'avatars', 'yuna1.png');

// Linguagem visual dos cartões (direção de 2026-12-11): fundo
// totalmente preto por padrão, sem borda roxa e sem roxo/lilás em
// tudo — preto, branco e cinzas, com acento pontual (ouro do pódio,
// verde/âmbar de estado). ROXO/VIOLETA mantêm o nome por compatibilidade
// com os geradores, mas agora são cinzas neutros; temas escolhidos na
// loja continuam trazendo as cores deles por cima disto.
const CORES = {
  ROXO: '#d4d4d4',
  VIOLETA: '#a3a3a3',
  FUNDO: '#000000',
  CAIXA: '#111111',
  BORDA: 'rgba(255, 255, 255, 0.10)',
  CINZA_TEXTO: '#a3a3a3',
  CINZA_ESCURO: '#737373',
  BRANCO: '#ffffff',
  OURO: '#fbbf24',
  PRATA: '#d1d5db',
  BRONZE: '#d97706',
};

// Retângulo com cantos arredondados (r pode ser número ou [tl, tr, br, bl]).
function rr(ctx, x, y, w, h, r) {
  const [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  ctx.arcTo(x + w, y, x + w, y + tr, tr);
  ctx.lineTo(x + w, y + h - br);
  ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
  ctx.lineTo(x + bl, y + h);
  ctx.arcTo(x, y + h, x, y + h - bl, bl);
  ctx.lineTo(x, y + tl);
  ctx.arcTo(x, y, x + tl, y, tl);
  ctx.closePath();
}

// Encolhe a fonte até o texto caber em maxW; devolve o tamanho usado.
function ajustarFonte(ctx, texto, maxW, tamanho, minimo = 20) {
  let t = tamanho;
  ctx.font = `700 ${t}px Kurova`;
  while (t > minimo && ctx.measureText(texto).width > maxW) {
    t -= 2;
    ctx.font = `700 ${t}px Kurova`;
  }
  return t;
}

// Igual ao ajustarFonte, mas com rede de segurança: se o texto não
// couber nem no tamanho mínimo, trunca com "…" até caber. Devolve
// { texto, tamanho } e deixa ctx.font no tamanho final. O texto
// devolvido NUNCA é mais largo que maxW — use para todo texto que
// precisa ficar dentro de um quadrado/pílula (nome, rótulos, valores,
// subtítulos). O ajustarFonte acima fica como está para os outros
// geradores, que contam com o mínimo de 20px.
function caberTexto(ctx, texto, maxW, tamanho, minimo = 12) {
  let t = tamanho;
  let txt = String(texto);
  ctx.font = `700 ${t}px Kurova`;
  while (t > minimo && ctx.measureText(txt).width > maxW) {
    t -= 2;
    ctx.font = `700 ${t}px Kurova`;
  }
  if (ctx.measureText(txt).width > maxW) {
    while (txt.length > 0 && ctx.measureText(`${txt}…`).width > maxW) {
      txt = txt.slice(0, -1);
    }
    txt = `${txt}…`;
  }
  ctx.font = `700 ${t}px Kurova`;
  return { texto: txt, tamanho: t };
}

async function carregarImagem(fonte) {
  try {
    return await loadImage(fonte);
  } catch {
    return null;
  }
}

// Igual, mas com tempo limite: um avatar lento não pode travar
// o cartão inteiro (cai para o círculo com a inicial).
async function carregarImagemComTimeout(fonte, ms = 5000) {
  if (!fonte) return null;
  try {
    return await Promise.race([
      loadImage(fonte),
      new Promise((_, rejeitar) => setTimeout(() => rejeitar(new Error('timeout')), ms)),
    ]);
  } catch {
    return null;
  }
}

// Avatar circular. Sem imagem, desenha um círculo com a inicial.
function desenharAvatar(ctx, img, cx, cy, r, nome, corFundo = '#262626') {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  if (img) {
    ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
  } else {
    ctx.fillStyle = corFundo;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = CORES.BRANCO;
    ctx.font = `700 ${Math.round(r)}px Kurova`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((nome?.[0] ?? '?').toUpperCase(), cx, cy + Math.round(r * 0.04));
  }
  ctx.restore();
}

// Moedinha desenhada (mesmo estilo do recibo de transferência): a fonte Kurova
// não tem o glifo 🪙, então o emoji renderizaria como quadrado vazio.
// `mono: true` = moeda cinza (tema Padrão preto todo, sem dourado).
function desenharMoeda(ctx, cx, cy, r, mono = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = mono ? '#d4d4d4' : CORES.OURO;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.strokeStyle = mono ? '#737373' : '#b45309';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = mono ? 'rgba(115, 115, 115, 0.7)' : 'rgba(180, 83, 9, 0.7)';
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.stroke();
  ctx.fillStyle = mono ? '#404040' : '#92400e';
  ctx.font = `700 ${Math.round(r * 0.95)}px Kurova`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', cx, cy + r * 0.04);
  ctx.restore();
}

// Estrela de 5 pontas (mesmo motivo do troféu: a fonte não tem 🏆).
function desenharEstrela(ctx, cx, cy, r, cor = CORES.OURO) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const ang = (Math.PI / 5) * i - Math.PI / 2;
    const raio = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(ang) * raio;
    const y = cy + Math.sin(ang) * raio;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = cor;
  ctx.fill();
  ctx.restore();
}

// Nuvens estilizadas (aglomerados de elipses) para o tema Céu Roxo:
// no fundo dos cartões (cor sutil) e no banner do /perfil (cor forte).
// Posições fixas — o desenho é determinístico, o cartão não muda a
// cada geração.
function desenharNuvens(ctx, x, y, w, h, cor = 'rgba(255, 255, 255, 0.30)') {
  const nuvens = [
    { cx: 0.18, cy: 0.30, s: 1.0 },
    { cx: 0.55, cy: 0.18, s: 0.8 },
    { cx: 0.82, cy: 0.38, s: 1.1 },
    { cx: 0.35, cy: 0.62, s: 0.7 },
    { cx: 0.68, cy: 0.72, s: 0.9 },
  ];
  ctx.save();
  ctx.fillStyle = cor;
  for (const n of nuvens) {
    const cx = x + n.cx * w;
    const cy = y + n.cy * h;
    const s = n.s * Math.min(w, h) * 0.09;
    ctx.beginPath();
    ctx.ellipse(cx, cy, s * 1.6, s * 0.62, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - s * 0.9, cy + s * 0.12, s * 0.9, s * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + s * 0.9, cy + s * 0.12, s * 0.9, s * 0.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx, cy - s * 0.35, s * 0.9, s * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

module.exports = {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  caberTexto,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
  desenharMoeda,
  desenharEstrela,
  desenharNuvens,
};
