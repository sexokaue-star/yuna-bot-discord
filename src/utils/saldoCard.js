// Card de saldo em imagem, estilo Zany: avatar redondo, nome em pílula,
// linhas Carteira / Banco / Total com emoji personalizado da Yuna no chip.
// Usa @napi-rs/canvas com a fonte DejaVuSans-Bold que vai no repositório
// (assets/fonts/), então funciona no Render sem instalar fonte no sistema.
// Se o avatar não carregar, desenha um círculo roxo com a inicial.
const path = require('node:path');
const { createCanvas, GlobalFonts, loadImage } = require('@napi-rs/canvas');
const { formatar } = require('../database/economy');

const FONTE = path.join(__dirname, '..', '..', 'assets', 'fonts', 'DejaVuSans-Bold.ttf');
try {
  GlobalFonts.registerFromPath(FONTE, 'Yuna');
} catch {
  // Sem a fonte do repo, o canvas usa a fonte padrão do sistema.
}

const ROXO = '#8b5cf6';
const CHIP = '#ede9fe'; // lilás claro — os emojis roxos/dourados aparecem nele
const CINZA = '#e8e8e8';
const PILULA = '#ececec';
const PRETO = '#111111';

const W = 1000;
const H = 1184;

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
function ajustarFonte(ctx, texto, maxW, tamanho) {
  let t = tamanho;
  ctx.font = `700 ${t}px Yuna`;
  while (t > 20 && ctx.measureText(texto).width > maxW) {
    t -= 2;
    ctx.font = `700 ${t}px Yuna`;
  }
  return t;
}

// Ícone carteira: nota verde + moeda dourada com $.
function desenharCarteira(ctx, cx, cy) {
  ctx.fillStyle = '#22c55e';
  rr(ctx, cx - 52, cy - 32, 104, 62, 10);
  ctx.fill();
  ctx.strokeStyle = '#16a34a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(cx - 38, cy - 12, 44, 10);
  ctx.fillRect(cx - 38, cy + 6, 30, 10);
  ctx.beginPath();
  ctx.arc(cx + 30, cy + 20, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#f5b301';
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#92400e';
  ctx.font = '700 30px Yuna';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', cx + 30, cy + 22);
}

// Ícone banco: prédio com frontão e colunas.
function desenharBanco(ctx, cx, cy) {
  ctx.fillStyle = '#d1d5db';
  ctx.strokeStyle = '#9ca3af';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 52, cy - 26);
  ctx.lineTo(cx + 52, cy - 26);
  ctx.lineTo(cx, cy - 52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(cx - 54, cy - 26, 108, 10);
  for (const dx of [-40, -6, 28]) {
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(cx + dx, cy - 16, 12, 50);
    ctx.strokeStyle = '#9ca3af';
    ctx.strokeRect(cx + dx, cy - 16, 12, 50);
  }
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(cx - 56, cy + 34, 112, 10);
  ctx.fillRect(cx - 48, cy + 44, 96, 8);
}

// Ícone total: pilha de moedas douradas com $.
function desenharTotal(ctx, cx, cy) {
  const moedas = [
    { y: cy + 30, rx: 48, cor: '#d97706' },
    { y: cy + 14, rx: 48, cor: '#f59e0b' },
    { y: cy - 2, rx: 48, cor: '#fbbf24' },
  ];
  for (const m of moedas) {
    ctx.beginPath();
    ctx.ellipse(cx, m.y, m.rx, 13, 0, 0, Math.PI * 2);
    ctx.fillStyle = m.cor;
    ctx.fill();
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx + 20, cy - 30, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#f5b301';
  ctx.fill();
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#92400e';
  ctx.font = '700 30px Yuna';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('$', cx + 20, cy - 28);
}

const EMOJI_DIR = path.join(__dirname, '..', '..', 'assets', 'emojis');

// Carrega o GIF do emoji personalizado (primeiro frame). Se falhar,
// devolve null e o card usa o ícone desenhado à mão como fallback.
async function carregarEmoji(arquivo) {
  try {
    return await loadImage(path.join(EMOJI_DIR, arquivo));
  } catch {
    return null;
  }
}

async function gerarCardSaldo(user, carteira) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);

  // Avatar circular com anel cinza
  const acx = W / 2;
  const acy = 230;
  const ar = 170;
  ctx.fillStyle = CINZA;
  ctx.beginPath();
  ctx.arc(acx, acy, ar + 14, 0, Math.PI * 2);
  ctx.fill();
  let avatar = null;
  try {
    avatar = await loadImage(user.displayAvatarURL({ extension: 'png', size: 256 }));
  } catch {
    avatar = null;
  }
  ctx.save();
  ctx.beginPath();
  ctx.arc(acx, acy, ar, 0, Math.PI * 2);
  ctx.clip();
  if (avatar) {
    ctx.drawImage(avatar, acx - ar, acy - ar, ar * 2, ar * 2);
  } else {
    ctx.fillStyle = ROXO;
    ctx.fillRect(acx - ar, acy - ar, ar * 2, ar * 2);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 170px Yuna';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((user.username?.[0] ?? '?').toUpperCase(), acx, acy + 6);
  }
  ctx.restore();

  // Pílula com o nome
  const nome = user.username;
  const tamanhoNome = ajustarFonte(ctx, nome, 560, 64);
  const larguraNome = ctx.measureText(nome).width + 90;
  const pillY = 440;
  const pillH = 96;
  ctx.fillStyle = PILULA;
  rr(ctx, (W - larguraNome) / 2, pillY, larguraNome, pillH, 48);
  ctx.fill();
  ctx.fillStyle = PRETO;
  ctx.font = `700 ${tamanhoNome}px Yuna`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nome, W / 2, pillY + pillH / 2 + 2);

  // Container cinza com as 3 linhas
  const contX = 60;
  const contY = 590;
  const contW = W - 120;
  const rowH = 150;
  const gap = 26;
  const contH = 26 + 3 * rowH + 2 * gap + 26;
  ctx.fillStyle = CINZA;
  rr(ctx, contX, contY, contW, contH, 56);
  ctx.fill();

  const linhas = [
    { rotulo: 'Carteira', valor: carteira.moedas, emoji: await carregarEmoji('yuna_maleta.gif'), icone: desenharCarteira },
    { rotulo: 'Banco', valor: carteira.banco, emoji: await carregarEmoji('yuna_banco.gif'), icone: desenharBanco },
    { rotulo: 'Total', valor: carteira.moedas + carteira.banco, emoji: await carregarEmoji('yuna_moeda.gif'), icone: desenharTotal },
  ];
  const innerX = contX + 26;
  const innerW = contW - 52;
  let y = contY + 26;
  for (const linha of linhas) {
    ctx.fillStyle = '#ffffff';
    rr(ctx, innerX, y, innerW, rowH, 44);
    ctx.fill();
    // Chip lilás claro, só o lado esquerdo arredondado
    ctx.fillStyle = CHIP;
    rr(ctx, innerX, y, 190, rowH, [44, 0, 0, 44]);
    ctx.fill();
    // Emoji personalizado da Yuna no chip; sem ele, o ícone desenhado.
    if (linha.emoji) {
      ctx.drawImage(linha.emoji, innerX + 40, y + 20, 110, 110);
    } else {
      linha.icone(ctx, innerX + 95, y + rowH / 2);
    }
    // Textos
    const tx = innerX + 225;
    ctx.fillStyle = PRETO;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 54px Yuna';
    ctx.fillText(linha.rotulo, tx, y + 62);
    const valorTexto = `${linha.valor} (${formatar(linha.valor)})`;
    ajustarFonte(ctx, valorTexto, innerW - 260, 50);
    ctx.fillText(valorTexto, tx, y + 122);
    y += rowH + gap;
  }

  return canvas.encode('png');
}

module.exports = { gerarCardSaldo };
