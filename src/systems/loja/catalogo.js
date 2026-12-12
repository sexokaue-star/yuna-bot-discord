// Catálogo novo da /loja da Kurova: banners prontos e decorações
// (molduras de avatar), tudo desenhado por código no canvas — nada
// de asset externo, nada copiado de outro bot. Identidade preta com
// cor pontual, arte abstrata e determinística (mesma arte a cada
// abertura do cartão, sem aleatório de verdade).
// Banners prontos aparecem no topo do /perfil quando não há banner
// personalizado carregado; decorações abraçam o avatar no /perfil
// (r=105) e no /saldo (r=20, versão simplificada).
// O primeiro item de cada lista é o grátis ("Banner do tema" /
// "Sem decoração", preco 0) para o select da loja ter a opção de
// voltar ao padrão; comprar item grátis não existe (store.js trata
// como item_invalido, igual ao tema Padrão).
const { rr } = require('../../utils/canvasBase');

const BANNERS_PRONTOS = [
  { id: 'tema', nome: 'Banner do tema', descricao: 'Usa o banner do tema equipado.', preco: 0, emoji: 'quadro' },
  { id: 'ondas-neon', nome: 'Ondas Neon', descricao: 'Ondas roxas e ciano sobre o preto.', preco: 400, emoji: 'brilho' },
  { id: 'grade-noturna', nome: 'Grade Noturna', descricao: 'Grade azul com horizonte brilhante.', preco: 450, emoji: 'formato' },
  { id: 'eclipse', nome: 'Eclipse', descricao: 'Anel de luz ao redor de um disco escuro.', preco: 500, emoji: 'estrela' },
  { id: 'lua-carmesim', nome: 'Lua Carmesim', descricao: 'Lua vermelha e nuvens escuras.', preco: 550, emoji: 'coracao' },
  { id: 'aurora-verde', nome: 'Aurora Verde', descricao: 'Faixas verdes de aurora no céu preto.', preco: 600, emoji: 'brilho' },
  { id: 'oceano-profundo', nome: 'Oceano Profundo', descricao: 'Bolhas e luz descendo na água escura.', preco: 650, emoji: 'quadro' },
  { id: 'brasas', nome: 'Brasas', descricao: 'Brasas laranjas subindo do escuro.', preco: 700, emoji: 'fogo' },
  { id: 'cristais', nome: 'Cristais', descricao: 'Cristais ciano e roxos facetados.', preco: 800, emoji: 'brilho' },
  { id: 'nebulosa', nome: 'Nebulosa', descricao: 'Nuvens de gás roxas e rosas com estrelas.', preco: 900, emoji: 'estrela' },
  { id: 'ouro-rachado', nome: 'Ouro Rachado', descricao: 'Veios dourados rachando o preto.', preco: 1000, emoji: 'coroa' },
  { id: 'tempestade', nome: 'Tempestade', descricao: 'Raios cortando nuvens de chuva.', preco: 1100, emoji: 'escudo' },
  { id: 'coroa-negra', nome: 'Coroa Negra', descricao: 'Coroa dourada sobre o preto absoluto.', preco: 1200, emoji: 'coroa' },
];

const DECORACOES = [
  { id: 'nenhuma', nome: 'Sem decoração', descricao: 'Avatar só com o anel do cartão.', preco: 0, emoji: 'formato' },
  { id: 'anel-duplo', nome: 'Anel Duplo', descricao: 'Dois anéis na cor do tema ao redor do avatar.', preco: 500, emoji: 'formato' },
  { id: 'estrelas', nome: 'Estrelas', descricao: 'Estrelinhas douradas orbitando o avatar.', preco: 600, emoji: 'estrela' },
  { id: 'coracoes', nome: 'Corações', descricao: 'Corações rosas ao redor do avatar.', preco: 700, emoji: 'coracao' },
  { id: 'raios', nome: 'Raios', descricao: 'Raios amarelos dos dois lados do avatar.', preco: 800, emoji: 'brilho' },
  { id: 'chamas', nome: 'Chamas', descricao: 'Chamas subindo pela base do avatar.', preco: 900, emoji: 'fogo' },
  { id: 'asas', nome: 'Asas', descricao: 'Asas abertas dos dois lados do avatar.', preco: 1100, emoji: 'escudo' },
  { id: 'diamantes', nome: 'Diamantes', descricao: 'Diamantes ciano nos cantos do avatar.', preco: 1300, emoji: 'presente' },
  { id: 'coroa', nome: 'Coroa', descricao: 'Coroa dourada sobre o avatar.', preco: 1500, emoji: 'coroa' },
];

// Id estrito (null em desconhecido, inclui os grátis): comprar,
// equipar ou renderizar id inválido nunca vira um item qualquer.
function getBannerPronto(id) {
  return BANNERS_PRONTOS.find((b) => b.id === id) ?? null;
}

function getDecoracao(id) {
  return DECORACOES.find((d) => d.id === id) ?? null;
}

// Pseudo-aleatório determinístico (splitmix32) por índice + sal:
// a arte é idêntica a cada render, sem guardar estado.
function semente(i, sal = 0) {
  let z = (i * 0x9e3779b1 + sal * 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 16), 0x21f0aaad) >>> 0;
  z = Math.imul(z ^ (z >>> 15), 0x735a2d97) >>> 0;
  return ((z ^ (z >>> 15)) >>> 0) / 4294967296;
}

function fundoGradiente(ctx, x, y, w, h, cores, diagonal = true) {
  const grad = diagonal
    ? ctx.createLinearGradient(x, y, x + w, y + h)
    : ctx.createLinearGradient(x, y, x, y + h);
  cores.forEach((cor, i) => grad.addColorStop(cores.length > 1 ? i / (cores.length - 1) : 0, cor));
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function brilhoRadial(ctx, cx, cy, r, cor) {
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, cor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
}

// Estrela de 4 pontas (brilho), centrada em cx,cy com raio r.
function estrela4(ctx, cx, cy, r, cor) {
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.fill();
  ctx.restore();
}

function pontosEstrelas(ctx, x, y, w, h, n, sal, cor = 'rgba(255, 255, 255, 0.8)') {
  ctx.save();
  for (let i = 0; i < n; i += 1) {
    const px = x + semente(i, sal) * w;
    const py = y + semente(i, sal + 1) * h;
    const r = 1 + semente(i, sal + 2) * 2.2;
    ctx.globalAlpha = 0.25 + semente(i, sal + 3) * 0.75;
    ctx.fillStyle = cor;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Coração centrado em cx,cy, largura ~2r.
function coracao(ctx, cx, cy, r, cor) {
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx, cy + r * 0.85);
  ctx.bezierCurveTo(cx - r * 1.25, cy + r * 0.1, cx - r * 0.72, cy - r * 0.95, cx, cy - r * 0.3);
  ctx.bezierCurveTo(cx + r * 0.72, cy - r * 0.95, cx + r * 1.25, cy + r * 0.1, cx, cy + r * 0.85);
  ctx.fill();
  ctx.restore();
}

// Raio (relâmpago) centrado em cx,cy, altura 2r, inclinado por `lado`.
function raio(ctx, cx, cy, r, cor, lado = 1) {
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx + lado * r * 0.28, cy - r);
  ctx.lineTo(cx - lado * r * 0.42, cy + r * 0.12);
  ctx.lineTo(cx - lado * r * 0.02, cy + r * 0.12);
  ctx.lineTo(cx - lado * r * 0.28, cy + r);
  ctx.lineTo(cx + lado * r * 0.48, cy - r * 0.18);
  ctx.lineTo(cx + lado * r * 0.06, cy - r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Chama com base em (cx, baseY), altura h, largura ~0.72h.
function chama(ctx, cx, baseY, h, cor) {
  const w = h * 0.36;
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - h);
  ctx.bezierCurveTo(cx + w * 0.9, baseY - h * 0.55, cx + w, baseY - h * 0.25, cx + w * 0.55, baseY);
  ctx.lineTo(cx - w * 0.55, baseY);
  ctx.bezierCurveTo(cx - w, baseY - h * 0.25, cx - w * 0.7, baseY - h * 0.6, cx, baseY - h);
  ctx.fill();
  ctx.restore();
}

// Coroa centrada em cx,cy, largura 2r (pontas para cima, base reta).
function coroa(ctx, cx, cy, r, cor, corGema = '#ef4444') {
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + r * 0.62);
  ctx.lineTo(cx - r * 1.05, cy - r * 0.55);
  ctx.lineTo(cx - r * 0.45, cy + r * 0.05);
  ctx.lineTo(cx, cy - r * 0.85);
  ctx.lineTo(cx + r * 0.45, cy + r * 0.05);
  ctx.lineTo(cx + r * 1.05, cy - r * 0.55);
  ctx.lineTo(cx + r, cy + r * 0.62);
  ctx.closePath();
  ctx.fill();
  // Bolinhas nas pontas + faixa da base + gema central.
  for (const [fx, fy] of [[-1.05, -0.62], [0, -0.95], [1.05, -0.62]]) {
    ctx.beginPath();
    ctx.arc(cx + fx * r, cy + fy * r, Math.max(2, r * 0.13), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(cx - r, cy + r * 0.68, r * 2, Math.max(2, r * 0.2));
  if (r >= 16) {
    ctx.fillStyle = corGema;
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.34, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Diamante facetado centrado em cx,cy, largura 2r.
function diamante(ctx, cx, cy, r, cor) {
  ctx.save();
  ctx.fillStyle = cor;
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r * 0.35);
  ctx.lineTo(cx - r * 0.45, cy - r * 0.85);
  ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
  ctx.lineTo(cx + r, cy - r * 0.35);
  ctx.lineTo(cx, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = Math.max(1, r * 0.09);
  ctx.beginPath();
  ctx.moveTo(cx - r, cy - r * 0.35);
  ctx.lineTo(cx + r, cy - r * 0.35);
  ctx.moveTo(cx - r * 0.45, cy - r * 0.85);
  ctx.lineTo(cx, cy - r * 0.35);
  ctx.lineTo(cx + r * 0.45, cy - r * 0.85);
  ctx.moveTo(cx, cy - r * 0.35);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();
  ctx.restore();
}

// Asa aberta para o lado `lado` (-1 esquerda, 1 direita), raiz em
// (cx,cy), alcance ~1.15r para fora e penas em leque.
function asa(ctx, cx, cy, r, cor, lado) {
  ctx.save();
  ctx.fillStyle = cor;
  const penas = r < 30 ? 3 : 5;
  for (let i = 0; i < penas; i += 1) {
    const t = i / (penas - 1 || 1);
    const alcance = r * (1.25 - t * 0.40);
    const pontaX = cx + lado * alcance;
    const pontaY = cy - r * 0.95 + t * r * 1.20;
    const largura = r * (0.30 - t * 0.06);
    ctx.beginPath();
    ctx.moveTo(cx, cy - r * 0.18 + t * r * 0.34);
    ctx.quadraticCurveTo(
      cx + lado * alcance * 0.55, pontaY - largura,
      pontaX, pontaY,
    );
    ctx.quadraticCurveTo(
      cx + lado * alcance * 0.5, pontaY + largura * 0.9,
      cx, cy + r * 0.05 + t * r * 0.34,
    );
    ctx.closePath();
    ctx.globalAlpha = 0.92 - t * 0.14;
    ctx.fill();
  }
  ctx.restore();
}

// ---- Artes dos banners prontos (cada uma recortada pelo chamador) ----

const ARTES_BANNER = {
  'ondas-neon': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0b0618', '#000000']);
    const cores = ['rgba(168, 85, 247, 0.85)', 'rgba(34, 211, 238, 0.75)', 'rgba(236, 72, 153, 0.65)'];
    cores.forEach((cor, k) => {
      ctx.save();
      ctx.strokeStyle = cor;
      ctx.lineWidth = Math.max(3, h * 0.022);
      ctx.shadowColor = cor;
      ctx.shadowBlur = 18;
      for (let linha = 0; linha < 3; linha += 1) {
        const baseY = y + h * (0.3 + k * 0.2 + linha * 0.055);
        ctx.globalAlpha = 1 - linha * 0.3;
        ctx.beginPath();
        for (let px = 0; px <= w; px += 16) {
          const py = baseY + Math.sin((px / w) * Math.PI * 3 + k * 1.4) * h * 0.11;
          if (px === 0) ctx.moveTo(x + px, py);
          else ctx.lineTo(x + px, py);
        }
        ctx.stroke();
      }
      ctx.restore();
    });
    pontosEstrelas(ctx, x, y, w, h * 0.5, 26, 11);
  },
  'grade-noturna': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#020617', '#0a1128', '#000000'], false);
    const horizonte = y + h * 0.58;
    brilhoRadial(ctx, x + w / 2, horizonte, w * 0.55, 'rgba(59, 130, 246, 0.35)');
    // Sol listrado sobre o horizonte.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x + w / 2, horizonte, h * 0.34, Math.PI, 0);
    ctx.closePath();
    ctx.clip();
    const grad = ctx.createLinearGradient(x, horizonte - h * 0.34, x, horizonte);
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.fillRect(x, horizonte - h * 0.34, w, h * 0.34);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(x, horizonte - h * (0.05 + i * 0.075), w, h * 0.022 + i * 2);
    }
    ctx.restore();
    // Grade em perspectiva abaixo do horizonte.
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 2;
    for (let i = -8; i <= 8; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + w / 2 + i * w * 0.035, horizonte);
      ctx.lineTo(x + w / 2 + i * w * 0.14, y + h);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const t = (i / 5) ** 1.7;
      const gy = horizonte + t * (h * 0.42);
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    }
    ctx.restore();
    pontosEstrelas(ctx, x, y, w, h * 0.5, 40, 21);
  },
  eclipse: (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#050505', '#000000']);
    const cx = x + w * 0.68;
    const cy = y + h * 0.46;
    const r = h * 0.34;
    brilhoRadial(ctx, cx, cy, r * 2.6, 'rgba(251, 191, 36, 0.30)');
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 171, 0.9)';
    ctx.lineWidth = Math.max(3, h * 0.02);
    ctx.shadowColor = 'rgba(251, 191, 36, 0.9)';
    ctx.shadowBlur = 26;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.fill();
    // Faíscas da coroa solar.
    for (let i = 0; i < 14; i += 1) {
      const ang = (i / 14) * Math.PI * 2 + semente(i, 31) * 0.3;
      const r1 = r + 4;
      const r2 = r + h * (0.05 + semente(i, 32) * 0.09);
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
      ctx.stroke();
      ctx.restore();
    }
    pontosEstrelas(ctx, x, y, w, h, 55, 33);
  },
  'lua-carmesim': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#160409', '#000000'], false);
    const cx = x + w * 0.74;
    const cy = y + h * 0.42;
    const r = h * 0.32;
    brilhoRadial(ctx, cx, cy, r * 2.8, 'rgba(220, 38, 38, 0.32)');
    const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    grad.addColorStop(0, '#f87171');
    grad.addColorStop(0.6, '#dc2626');
    grad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    // Crateras discretas.
    ctx.fillStyle = 'rgba(69, 10, 10, 0.35)';
    for (const [fx, fy, fr] of [[-0.3, -0.15, 0.16], [0.25, 0.3, 0.2], [0.4, -0.35, 0.11], [-0.05, 0.45, 0.12]]) {
      ctx.beginPath();
      ctx.arc(cx + fx * r, cy + fy * r, fr * r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Nuvens escuras cruzando a base.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    for (let i = 0; i < 7; i += 1) {
      const nx = x + semente(i, 41) * w;
      const ny = y + h * (0.68 + semente(i, 42) * 0.24);
      const nr = h * (0.16 + semente(i, 43) * 0.2);
      ctx.beginPath();
      ctx.ellipse(nx, ny, nr * 1.9, nr * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    pontosEstrelas(ctx, x, y, w, h * 0.6, 34, 44);
  },
  'aurora-verde': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#02120a', '#000000'], false);
    const faixas = [
      ['rgba(34, 197, 94, 0.50)', 0.16, 0],
      ['rgba(45, 212, 191, 0.42)', 0.30, 1.6],
      ['rgba(132, 204, 22, 0.30)', 0.44, 3.1],
    ];
    for (const [cor, fy, fase] of faixas) {
      ctx.save();
      ctx.fillStyle = cor;
      ctx.shadowColor = cor;
      ctx.shadowBlur = 30;
      ctx.beginPath();
      for (let px = 0; px <= w; px += 16) {
        const py = y + h * fy + Math.sin((px / w) * Math.PI * 2.2 + fase) * h * 0.09;
        if (px === 0) ctx.moveTo(x + px, py);
        else ctx.lineTo(x + px, py);
      }
      for (let px = w; px >= 0; px -= 16) {
        const py = y + h * (fy + 0.20) + Math.sin((px / w) * Math.PI * 2.2 + fase + 0.5) * h * 0.09;
        ctx.lineTo(x + px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Silhueta de montanhas na base.
    ctx.fillStyle = '#000000';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    const picos = [0.78, 0.62, 0.82, 0.58, 0.76, 0.66, 0.84];
    picos.forEach((fy, i) => ctx.lineTo(x + (w / (picos.length - 1)) * i, y + h * fy));
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
    pontosEstrelas(ctx, x, y, w, h * 0.55, 45, 51);
  },
  'oceano-profundo': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#082f49', '#020617'], false);
    // Feixes de luz descendo da superfície.
    ctx.save();
    ctx.fillStyle = 'rgba(125, 211, 252, 0.13)';
    for (const fx of [0.18, 0.42, 0.66, 0.88]) {
      ctx.beginPath();
      ctx.moveTo(x + w * fx, y);
      ctx.lineTo(x + w * (fx + 0.07), y);
      ctx.lineTo(x + w * (fx + 0.20), y + h);
      ctx.lineTo(x + w * (fx + 0.02), y + h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    // Bolhas subindo.
    ctx.save();
    for (let i = 0; i < 42; i += 1) {
      const bx = x + semente(i, 61) * w;
      const by = y + semente(i, 62) * h;
      const br = 2 + semente(i, 63) * h * 0.035;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.35, by - br * 0.35, Math.max(1, br * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Ondas na base.
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.lineWidth = 3;
    for (let k = 0; k < 3; k += 1) {
      ctx.globalAlpha = 0.8 - k * 0.25;
      ctx.beginPath();
      for (let px = 0; px <= w; px += 16) {
        const py = y + h * (0.82 + k * 0.06) + Math.sin((px / w) * Math.PI * 4 + k) * h * 0.025;
        if (px === 0) ctx.moveTo(x + px, py);
        else ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  },
  brasas: (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0c0402', '#000000'], false);
    brilhoRadial(ctx, x + w / 2, y + h * 1.05, w * 0.6, 'rgba(234, 88, 12, 0.40)');
    // Chamas na base.
    const coresChama = ['rgba(194, 65, 12, 0.85)', 'rgba(234, 88, 12, 0.85)', 'rgba(251, 146, 60, 0.9)'];
    for (let i = 0; i < 16; i += 1) {
      const fx = x + (i / 15) * w + (semente(i, 71) - 0.5) * w * 0.03;
      const fh = h * (0.30 + semente(i, 72) * 0.34);
      chama(ctx, fx, y + h + 4, fh, coresChama[i % 3]);
    }
    for (let i = 0; i < 10; i += 1) {
      const fx = x + (i / 9) * w;
      chama(ctx, fx, y + h + 4, h * (0.16 + semente(i, 73) * 0.16), 'rgba(253, 224, 71, 0.85)');
    }
    // Brasas voando.
    ctx.save();
    for (let i = 0; i < 46; i += 1) {
      const px = x + semente(i, 74) * w;
      const py = y + semente(i, 75) * h * 0.8;
      ctx.globalAlpha = 0.35 + semente(i, 76) * 0.65;
      ctx.fillStyle = i % 3 === 0 ? '#fde047' : '#fb923c';
      ctx.beginPath();
      ctx.arc(px, py, 1.4 + semente(i, 77) * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
  cristais: (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0a0a1a', '#000000']);
    brilhoRadial(ctx, x + w * 0.5, y + h * 0.75, w * 0.5, 'rgba(34, 211, 238, 0.22)');
    const cores = ['rgba(34, 211, 238, 0.75)', 'rgba(168, 85, 247, 0.70)', 'rgba(56, 189, 248, 0.65)', 'rgba(232, 121, 249, 0.55)'];
    // Cristais apontando para cima a partir da base.
    for (let i = 0; i < 11; i += 1) {
      const cx = x + (i / 10) * w + (semente(i, 81) - 0.5) * w * 0.04;
      const ch = h * (0.42 + semente(i, 82) * 0.48);
      const cw = h * (0.10 + semente(i, 83) * 0.07);
      const inclinacao = (semente(i, 84) - 0.5) * cw * 1.6;
      const cor = cores[i % cores.length];
      ctx.save();
      ctx.fillStyle = cor;
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2, y + h);
      ctx.lineTo(cx + inclinacao, y + h - ch);
      ctx.lineTo(cx + cw / 2, y + h);
      ctx.closePath();
      ctx.fill();
      // Faceta clara.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.beginPath();
      ctx.moveTo(cx, y + h);
      ctx.lineTo(cx + inclinacao, y + h - ch);
      ctx.lineTo(cx + cw / 2, y + h);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 9; i += 1) {
      estrela4(ctx, x + semente(i, 85) * w, y + semente(i, 86) * h * 0.55, 5 + semente(i, 87) * 7, 'rgba(255, 255, 255, 0.85)');
    }
  },
  nebulosa: (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0d0518', '#000000']);
    const nuvens = [
      [0.28, 0.42, 0.42, 'rgba(147, 51, 234, 0.42)'],
      [0.62, 0.30, 0.38, 'rgba(236, 72, 153, 0.34)'],
      [0.82, 0.62, 0.34, 'rgba(59, 130, 246, 0.34)'],
      [0.45, 0.72, 0.36, 'rgba(168, 85, 247, 0.30)'],
      [0.12, 0.78, 0.28, 'rgba(14, 165, 233, 0.26)'],
    ];
    for (const [fx, fy, fr, cor] of nuvens) {
      brilhoRadial(ctx, x + w * fx, y + h * fy, h * fr * 1.7, cor);
    }
    pontosEstrelas(ctx, x, y, w, h, 90, 91);
    for (let i = 0; i < 7; i += 1) {
      estrela4(ctx, x + semente(i, 92) * w, y + semente(i, 93) * h, 6 + semente(i, 94) * 8, 'rgba(255, 255, 255, 0.9)');
    }
  },
  'ouro-rachado': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0d0a02', '#000000']);
    brilhoRadial(ctx, x + w * 0.5, y + h * 0.5, w * 0.45, 'rgba(217, 119, 6, 0.18)');
    // Rachaduras douradas a partir de pontos de impacto.
    const impactos = [[0.24, 0.38], [0.58, 0.62], [0.84, 0.30]];
    impactos.forEach(([fx, fy], idx) => {
      const cx = x + w * fx;
      const cy = y + h * fy;
      for (let i = 0; i < 9; i += 1) {
        let px = cx;
        let py = cy;
        let ang = (i / 9) * Math.PI * 2 + semente(i, 101 + idx) * 0.6;
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
        ctx.lineWidth = 2.4;
        ctx.shadowColor = 'rgba(245, 158, 11, 0.8)';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(px, py);
        const passos = 4 + Math.floor(semente(i, 105 + idx) * 3);
        for (let p = 0; p < passos; p += 1) {
          const passo = h * (0.07 + semente(i * 7 + p, 110 + idx) * 0.09);
          px += Math.cos(ang) * passo;
          py += Math.sin(ang) * passo * 0.7;
          ctx.lineTo(px, py);
          ang += (semente(i * 13 + p, 120 + idx) - 0.5) * 0.9;
        }
        ctx.stroke();
        ctx.restore();
      }
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();
    });
    // Pó de ouro.
    ctx.save();
    for (let i = 0; i < 36; i += 1) {
      ctx.globalAlpha = 0.25 + semente(i, 131) * 0.7;
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(x + semente(i, 132) * w, y + semente(i, 133) * h, 1.2 + semente(i, 134) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  },
  tempestade: (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#0b1220', '#000000'], false);
    // Nuvens de chuva no topo.
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    for (let i = 0; i < 9; i += 1) {
      const nx = x + (i / 8) * w;
      const ny = y + h * (0.02 + semente(i, 141) * 0.10);
      const nr = h * (0.20 + semente(i, 142) * 0.14);
      ctx.beginPath();
      ctx.ellipse(nx, ny, nr * 1.7, nr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(71, 85, 105, 0.55)';
    for (let i = 0; i < 7; i += 1) {
      const nx = x + (i / 6) * w;
      ctx.beginPath();
      ctx.ellipse(nx, y + h * 0.16, h * 0.30, h * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chuva inclinada.
    ctx.save();
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 60; i += 1) {
      const px = x + semente(i, 143) * w;
      const py = y + h * 0.22 + semente(i, 144) * h * 0.72;
      const comp = h * (0.06 + semente(i, 145) * 0.06);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - comp * 0.35, py + comp);
      ctx.stroke();
    }
    ctx.restore();
    // Raios principais.
    for (const [fx, escala] of [[0.30, 1], [0.66, 0.78], [0.88, 0.55]]) {
      ctx.save();
      ctx.shadowColor = 'rgba(253, 224, 71, 0.9)';
      ctx.shadowBlur = 24;
      raio(ctx, x + w * fx, y + h * 0.58, h * 0.34 * escala, '#fde047', 1);
      ctx.restore();
    }
  },
  'coroa-negra': (ctx, x, y, w, h) => {
    fundoGradiente(ctx, x, y, w, h, ['#050505', '#000000']);
    const cx = x + w * 0.5;
    const cy = y + h * 0.48;
    brilhoRadial(ctx, cx, cy, h * 0.85, 'rgba(245, 158, 11, 0.28)');
    // Anel fino atrás da coroa.
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, h * 0.40, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.shadowColor = 'rgba(245, 158, 11, 0.75)';
    ctx.shadowBlur = 26;
    coroa(ctx, cx, cy, h * 0.30, '#f59e0b');
    ctx.restore();
    // Linhas diagonais discretas + pó dourado.
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
    ctx.lineWidth = 2;
    for (let i = -h; i < w; i += 72) {
      ctx.beginPath();
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + h * 0.7, y);
      ctx.stroke();
    }
    ctx.restore();
    pontosEstrelas(ctx, x, y, w, h, 30, 151, 'rgba(253, 224, 171, 0.9)');
  },
};

// Desenha o banner pronto (item do catálogo ou id) na área x,y,w,h
// com cantos arredondados, como o banner do tema (raio 32). O item
// grátis 'tema' desenha um preto neutro (prévia); id inválido não
// desenha nada. Devolve true se desenhou.
function desenharBannerPronto(ctx, banner, x, y, w, h) {
  const item = typeof banner === 'string' ? getBannerPronto(banner) : getBannerPronto(banner?.id);
  if (!item) return false;
  ctx.save();
  rr(ctx, x, y, w, h, 32);
  ctx.clip();
  if (item.id === 'tema') {
    fundoGradiente(ctx, x, y, w, h, ['#171717', '#050505'], false);
  } else {
    ARTES_BANNER[item.id](ctx, x, y, w, h);
  }
  ctx.restore();
  return true;
}

// ---- Decorações (molduras ao redor do avatar) ----
// Centro cx,cy, raio r do avatar. Legível em r=105 (/perfil) e
// r=20 (/saldo): abaixo de r=30 cada moldura simplifica (menos
// peças, traços proporcionais). `tema` é o tema equipado (opcional):
// o anel duplo usa os acentos dele; as outras têm cor própria.
function desenharDecoracao(ctx, decoracaoId, cx, cy, r, tema) {
  const item = getDecoracao(decoracaoId);
  if (!item || item.id === 'nenhuma' || !(r > 0)) return false;
  const pequeno = r < 30;
  const acento = typeof tema?.acento === 'string' ? tema.acento : '#e5e5e5';
  const acento2 = typeof tema?.acento2 === 'string' ? tema.acento2 : '#a3a3a3';
  ctx.save();
  switch (item.id) {
    case 'anel-duplo': {
      ctx.strokeStyle = acento;
      ctx.lineWidth = Math.max(2, r * 0.055);
      ctx.beginPath();
      ctx.arc(cx, cy, r + Math.max(3, r * 0.07), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = acento2;
      ctx.lineWidth = Math.max(1.5, r * 0.035);
      ctx.beginPath();
      ctx.arc(cx, cy, r + Math.max(7, r * 0.16), 0, Math.PI * 2);
      ctx.stroke();
      if (!pequeno) {
        for (let i = 0; i < 4; i += 1) {
          const ang = (i / 4) * Math.PI * 2 + Math.PI / 4;
          const rr2 = r + r * 0.115;
          ctx.fillStyle = acento;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * rr2, cy + Math.sin(ang) * rr2, r * 0.045, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case 'estrelas': {
      const n = pequeno ? 4 : 8;
      for (let i = 0; i < n; i += 1) {
        const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
        const dist = r + Math.max(5, r * 0.10);
        const tam = pequeno ? r * 0.30 : r * (i % 2 === 0 ? 0.17 : 0.12);
        estrela4(ctx, cx + Math.cos(ang) * dist, cy + Math.sin(ang) * dist, tam, '#fbbf24');
      }
      break;
    }
    case 'coracoes': {
      const posicoes = pequeno
        ? [[-0.85, -0.62], [0.85, -0.62], [0, 1.02]]
        : [[-0.95, -0.45], [0.95, -0.45], [-0.72, 0.72], [0.72, 0.72], [0, -1.08], [0, 1.08]];
      posicoes.forEach(([fx, fy], i) => {
        const tam = pequeno ? r * 0.34 : r * (i % 2 === 0 ? 0.19 : 0.15);
        coracao(ctx, cx + fx * r, cy + fy * r, tam, i % 2 === 0 ? '#ec4899' : '#f472b6');
      });
      break;
    }
    case 'raios': {
      const tam = pequeno ? r * 0.62 : r * 0.42;
      ctx.save();
      ctx.shadowColor = 'rgba(253, 224, 71, 0.8)';
      ctx.shadowBlur = pequeno ? 4 : 12;
      raio(ctx, cx - r * 1.04, cy, tam, '#fde047', -1);
      raio(ctx, cx + r * 1.04, cy, tam, '#fde047', 1);
      if (!pequeno) {
        raio(ctx, cx - r * 0.78, cy - r * 0.82, r * 0.26, '#facc15', -1);
        raio(ctx, cx + r * 0.78, cy - r * 0.82, r * 0.26, '#facc15', 1);
      }
      ctx.restore();
      break;
    }
    case 'chamas': {
      const n = pequeno ? 5 : 9;
      for (let i = 0; i < n; i += 1) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const ang = Math.PI * (0.08 + t * 0.84); // arco inferior
        const fx = cx + Math.cos(ang) * r * 0.98;
        const baseY = cy + Math.sin(ang) * r * 0.98;
        const fh = (pequeno ? r * 0.78 : r * 0.46) * (0.65 + Math.sin(t * Math.PI) * 0.55);
        // Base fora do círculo: a chama abraça o avatar por baixo,
        // só a ponta encosta no anel.
        chama(ctx, fx, baseY + fh * 0.78, fh, i % 2 === 0 ? 'rgba(234, 88, 12, 0.92)' : 'rgba(251, 146, 60, 0.92)');
      }
      if (!pequeno) {
        chama(ctx, cx, cy + r * 1.24, r * 0.34, 'rgba(253, 224, 71, 0.9)');
      }
      break;
    }
    case 'asas': {
      // Raiz da asa encostada no avatar; penas para fora (alcance
      // total ~1.5r, sem sair do cartão no /perfil nem no /saldo).
      const escalaAsa = pequeno ? r * 0.70 : r * 0.55;
      const raizAsa = pequeno ? r * 0.75 : r * 0.85;
      asa(ctx, cx - raizAsa, cy, escalaAsa, '#e5e7eb', -1);
      asa(ctx, cx + raizAsa, cy, escalaAsa, '#e5e7eb', 1);
      break;
    }
    case 'diamantes': {
      const posicoes = pequeno
        ? [[-0.88, -0.88], [0.88, -0.88], [-0.88, 0.88], [0.88, 0.88]]
        : [[0, -1.12], [-1.05, 0], [1.05, 0], [0, 1.12], [-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]];
      posicoes.forEach(([fx, fy], i) => {
        const tam = pequeno ? r * 0.30 : r * (i < 4 ? 0.19 : 0.13);
        diamante(ctx, cx + fx * r, cy + fy * r, tam, '#22d3ee');
      });
      break;
    }
    case 'coroa': {
      ctx.save();
      ctx.shadowColor = 'rgba(245, 158, 11, 0.7)';
      ctx.shadowBlur = pequeno ? 4 : 14;
      coroa(ctx, cx, cy - r * 0.98, pequeno ? r * 0.52 : r * 0.44, '#f59e0b');
      ctx.restore();
      if (!pequeno) {
        estrela4(ctx, cx - r * 0.72, cy - r * 0.78, r * 0.11, '#fde68a');
        estrela4(ctx, cx + r * 0.72, cy - r * 0.78, r * 0.11, '#fde68a');
      }
      break;
    }
    default:
      break;
  }
  ctx.restore();
  return true;
}

module.exports = {
  BANNERS_PRONTOS,
  DECORACOES,
  getBannerPronto,
  getDecoracao,
  desenharBannerPronto,
  desenharDecoracao,
};
