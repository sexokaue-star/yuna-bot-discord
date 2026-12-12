// Temas da Loja da Kurova — presets de cores/fundo desenhados no canvas
// (nada de asset externo, nada pago). Um tema equipado muda o fundo
// e os acentos de TODOS os cartões: /perfil (banner), /saldo, /rank,
// /sacar, /depositar, /transferir, /leaderboard e /top.
// Cada tema tem: fundo escuro, dois brilhos, borda, dois acentos
// (gradientes, anéis, barras) e o gradiente do banner do /perfil.
// `nuvens: true` desenha nuvens estilizadas (céu roxo do print de
// referência). Preços contra a economia real: daily +100/dia,
// trabalhar 50–1000/h — um tema custa de 500 a 1500 moedas.
const { rr, desenharNuvens } = require('../../utils/canvasBase');

const TEMAS = [
  {
    id: 'padrao',
    mono: true,
    nome: 'Padrão',
    descricao: 'Preto total, visual limpo e premium.',
    preco: 0,
    fundo: '#000000',
    brilho1: 'rgba(255, 255, 255, 0)',
    brilho2: 'rgba(255, 255, 255, 0)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#d4d4d4',
    acento2: '#a3a3a3',
    banner: ['#0d0d0d', '#1c1c1c'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  },
  {
    id: 'ceu-roxo',
    nome: 'Céu Roxo',
    descricao: 'Céu roxo e rosa com nuvens, igual ao perfil do Zany.',
    preco: 800,
    fundo: '#221040',
    brilho1: 'rgba(240, 171, 252, 0.28)',
    brilho2: 'rgba(167, 139, 250, 0.25)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#c084fc',
    acento2: '#f472b6',
    banner: ['#8b5cf6', '#e879f9', '#f9a8d4'],
    nuvens: true,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  },
  {
    id: 'noturno',
    nome: 'Noturno',
    descricao: 'Noite azul escura com brilho frio.',
    preco: 500,
    fundo: '#050510',
    brilho1: 'rgba(59, 130, 246, 0.28)',
    brilho2: 'rgba(30, 64, 175, 0.25)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#3b82f6',
    acento2: '#1d4ed8',
    banner: ['#1e3a8a', '#3b82f6'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  },
  {
    id: 'dourado',
    nome: 'Dourado',
    descricao: 'Ouro e âmbar, brilho de riqueza.',
    preco: 1200,
    fundo: '#141005',
    brilho1: 'rgba(251, 191, 36, 0.30)',
    brilho2: 'rgba(180, 83, 9, 0.25)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#f59e0b',
    acento2: '#b45309',
    banner: ['#92400e', '#fbbf24'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  },
  {
    id: 'oceano',
    nome: 'Oceano',
    descricao: 'Azul profundo do mar.',
    preco: 1500,
    fundo: '#04141f',
    brilho1: 'rgba(34, 211, 238, 0.26)',
    brilho2: 'rgba(14, 116, 144, 0.25)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#06b6d4',
    acento2: '#0e7490',
    banner: ['#155e75', '#22d3ee'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  },
  {
    id: 'obsidiana',
    mono: true,
    nome: 'Obsidiana',
    descricao: 'Preto com veios e brilho discreto, moldura cinza.',
    preco: 2000,
    fundo: '#050505',
    brilho1: 'rgba(255, 255, 255, 0.10)',
    brilho2: 'rgba(255, 255, 255, 0.06)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#e5e5e5',
    acento2: '#737373',
    banner: ['#171717', '#050505'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
    veios: true,
  },
];

// Temas novos (loja nova): cores sólidas escuras e cor+e-preto.
// Fundo sempre escuro porque os textos dos cartões são brancos.
// Sólidos 600–900; cor+e-preto 1.000–1.600 (banner da cor para o
// preto, fundo preto com brilho da cor). Total: 6 + 14 = 20 temas,
// abaixo do teto de 25 opções de um select.
function temaSolido(id, nome, preco, fundo, acento, acento2, banner, brilho) {
  return {
    id,
    nome,
    descricao: `${nome} escuro em todo o cartão.`,
    preco,
    fundo,
    brilho1: `rgba(${brilho}, 0.28)`,
    brilho2: `rgba(${brilho}, 0.20)`,
    borda: 'rgba(255, 255, 255, 0.10)',
    acento,
    acento2,
    banner,
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  };
}

function temaEPreto(id, nome, preco, cor, corEscura, acento, brilho) {
  return {
    id,
    nome,
    descricao: `${cor} sobre o preto absoluto.`,
    preco,
    fundo: '#050505',
    brilho1: `rgba(${brilho}, 0.26)`,
    brilho2: 'rgba(255, 255, 255, 0.05)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento,
    acento2: corEscura,
    banner: [corEscura, '#000000'],
    nuvens: false,
    nuvemCor: 'rgba(255, 255, 255, 0.16)',
  };
}

TEMAS.push(
  temaSolido('vermelho', 'Vermelho', 600, '#1c0505', '#ef4444', '#b91c1c', ['#450a0a', '#991b1b'], '239, 68, 68'),
  temaSolido('azul', 'Azul', 600, '#050d1f', '#3b82f6', '#1d4ed8', ['#172554', '#1e40af'], '59, 130, 246'),
  temaSolido('ciano', 'Ciano', 650, '#04161c', '#22d3ee', '#0e7490', ['#083344', '#155e75'], '34, 211, 238'),
  temaSolido('rosa', 'Rosa', 700, '#1f0514', '#ec4899', '#be185d', ['#500724', '#9d174d'], '236, 72, 153'),
  temaSolido('verde', 'Verde', 700, '#04170b', '#22c55e', '#15803d', ['#052e16', '#166534'], '34, 197, 94'),
  temaSolido('roxo', 'Roxo', 800, '#150826', '#a855f7', '#7e22ce', ['#2e1065', '#6d28d9'], '168, 85, 247'),
  temaSolido('amarelo', 'Amarelo', 900, '#1a1202', '#eab308', '#a16207', ['#422006', '#854d0e'], '234, 179, 8'),
  temaEPreto('vermelho-e-preto', 'Vermelho e Preto', 1000, 'Vermelho', '#991b1b', '#ef4444', '239, 68, 68'),
  temaEPreto('azul-e-preto', 'Azul e Preto', 1000, 'Azul', '#1e40af', '#3b82f6', '59, 130, 246'),
  temaEPreto('ciano-e-preto', 'Ciano e Preto', 1100, 'Ciano', '#155e75', '#22d3ee', '34, 211, 238'),
  temaEPreto('rosa-e-preto', 'Rosa e Preto', 1200, 'Rosa', '#9d174d', '#ec4899', '236, 72, 153'),
  temaEPreto('roxo-e-preto', 'Roxo e Preto', 1300, 'Roxo', '#6d28d9', '#a855f7', '168, 85, 247'),
  temaEPreto('verde-e-preto', 'Verde e Preto', 1400, 'Verde', '#166534', '#22c55e', '34, 197, 94'),
  temaEPreto('dourado-e-preto', 'Dourado e Preto', 1600, 'Dourado', '#92400e', '#f59e0b', '245, 158, 11'),
);

function getTema(id) {
  return TEMAS.find((t) => t.id === id) ?? TEMAS[0];
}

function listarTemas() {
  return TEMAS;
}

// '#8b5cf6' + 0.22 → 'rgba(139, 92, 246, 0.22)'. Sem isso, o chip
// lilás do /saldo ficaria roxo até no tema dourado.
function hexParaRgba(hex, alpha) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return `rgba(212, 212, 216, ${alpha})`;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

// Mistura dois hex ('#a855f7' + branco 0.35 → roxo mais claro).
// Usada no gradiente da barra de XP com cor personalizada.
function misturarHex(hex, outro, t) {
  const parse = (h) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h ?? '');
    if (!m) return [212, 212, 212];
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const a = parse(hex);
  const b = parse(outro);
  const c = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

// Veios da Obsidiana (mockup aprovado 2026-12-11): linhas diagonais
// finas, ondas horizontais discretas e pontos de brilho sobre o
// preto. Determinístico (sem aleatório) para o cartão não mudar a
// cada abertura. Quem chama recorta (clip) a área antes.
function desenharVeios(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = 1.5;
  for (let i = -h; i < w; i += 72) {
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * 0.7, y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  for (let k = 0; k < 5; k += 1) {
    const baseY = y + (h / 5) * k + h / 10;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 24) {
      const py = baseY + Math.sin((px / w) * Math.PI * 2 + k * 1.7) * 10;
      if (px === 0) ctx.moveTo(x + px, py);
      else ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  const pontos = [[0.16, 0.28], [0.42, 0.16], [0.68, 0.38], [0.86, 0.22], [0.3, 0.72], [0.58, 0.84], [0.9, 0.66]];
  for (const [fx, fy] of pontos) {
    ctx.beginPath();
    ctx.arc(x + w * fx, y + h * fy, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Banner do /perfil: gradiente vertical do tema + nuvens quando o
// tema tem (céu roxo) ou veios (obsidiana). Cantos arredondados.
function desenharBannerTema(ctx, tema, x, y, w, h) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  const stops = tema.banner.length > 1 ? tema.banner : [tema.acento, tema.acento2];
  stops.forEach((cor, i) => grad.addColorStop(i / (stops.length - 1), cor));
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 32);
  ctx.fill();
  if (tema.nuvens) {
    desenharNuvens(ctx, x, y, w, h, 'rgba(255, 255, 255, 0.45)');
  }
  if (tema.veios) {
    ctx.save();
    rr(ctx, x, y, w, h, 32);
    ctx.clip();
    desenharVeios(ctx, x, y, w, h);
    ctx.restore();
  }
}

module.exports = { TEMAS, getTema, listarTemas, hexParaRgba, misturarHex, desenharVeios, desenharBannerTema };
