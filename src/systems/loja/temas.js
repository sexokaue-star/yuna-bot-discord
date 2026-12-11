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
    nome: 'Padrão',
    descricao: 'Preto total, visual limpo e premium.',
    preco: 0,
    fundo: '#000000',
    brilho1: 'rgba(255, 255, 255, 0)',
    brilho2: 'rgba(255, 255, 255, 0)',
    borda: 'rgba(255, 255, 255, 0.10)',
    acento: '#d4d4d8',
    acento2: '#a1a1aa',
    banner: ['#171717', '#262626'],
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
];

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

// Banner do /perfil: gradiente vertical do tema + nuvens quando o
// tema tem (céu roxo). Cantos arredondados, como o cartão.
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
}

module.exports = { TEMAS, getTema, listarTemas, hexParaRgba, desenharBannerTema };
