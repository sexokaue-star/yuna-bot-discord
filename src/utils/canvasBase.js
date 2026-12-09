// Helpers compartilhados dos cartões em imagem (/rank e /leaderboard).
// Usa @napi-rs/canvas com a fonte DejaVuSans-Bold do repositório
// (assets/fonts/). Se a fonte não existir, o canvas usa a padrão.
const path = require('node:path');
const { GlobalFonts, loadImage } = require('@napi-rs/canvas');

const FONTE = path.join(__dirname, '..', '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');
try {
  GlobalFonts.registerFromPath(FONTE, 'Yuna');
} catch {
  // Sem a fonte do repo, o canvas usa a fonte padrão do sistema.
}

const YUNA_ARTE = path.join(__dirname, '..', '..', 'assets', 'avatars', 'yuna1.png');

const CORES = {
  ROXO: '#8b5cf6',
  VIOLETA: '#7c3aed',
  FUNDO: '#0e0e13',
  CAIXA: '#1a1a22',
  CINZA_TEXTO: '#9ca3af',
  CINZA_ESCURO: '#6b7280',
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
  ctx.font = `700 ${t}px Yuna`;
  while (t > minimo && ctx.measureText(texto).width > maxW) {
    t -= 2;
    ctx.font = `700 ${t}px Yuna`;
  }
  return t;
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
function desenharAvatar(ctx, img, cx, cy, r, nome, corFundo = CORES.ROXO) {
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
    ctx.font = `700 ${Math.round(r)}px Yuna`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((nome?.[0] ?? '?').toUpperCase(), cx, cy + Math.round(r * 0.04));
  }
  ctx.restore();
}

module.exports = {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
};
