// Fundos animados da Loja da Kurova — 11 fundos prontos desenhados
// por código (nada de asset externo): com um equipado, o /perfil
// vira GIF animado (o fundo se mexe atrás do cartão; banner, tema,
// cores e pet continuam por cima). Item premium: 1.200–2.500 moedas
// conforme o efeito, compra com confirmação igual aos temas,
// equipar/desequipar grátis
// quando quiser, um equipado por vez (store.js guarda posse/equipado
// em loja.json: fundosAnimados[] + fundoAnimadoEquipado).
// O GIF usa o GifEncoder do próprio @napi-rs/canvas (já é
// dependência do bot — nenhum pacote novo). O require do encoder é
// preguiçoso: o catálogo e o desenho não dependem dele, então a loja
// carrega mesmo se o canvas falhar; só a geração do GIF falharia
// (e o /perfil cai para o PNG estático nesse caso).
// Desenho determinístico (semente fixa por partícula): o fundo é o
// mesmo para todo mundo e o loop fecha sem salto — toda fase usa
// ciclos inteiros de t (t vai de 0 a 1 ao longo dos frames).
const { hexParaRgba } = require('./temas');

const PRECO_FUNDO_ANIMADO = 1500;
const FRAMES_FUNDO_ANIMADO = 14;
const DELAY_FUNDO_ANIMADO_MS = 90;

const FUNDOS_ANIMADOS = [
  {
    id: 'estrelas',
    nome: 'Estrelas',
    descricao: 'Estrelas piscando e descendo devagar atrás do cartão.',
    preco: PRECO_FUNDO_ANIMADO,
    emoji: 'estrela',
  },
  {
    id: 'chuva-pontos',
    nome: 'Chuva de pontos',
    descricao: 'Pontos caindo com rastro suave atrás do cartão.',
    preco: PRECO_FUNDO_ANIMADO,
    emoji: 'brilho',
  },
  {
    id: 'veios-pulsando',
    nome: 'Veios pulsando',
    descricao: 'Veios finos pulsando sobre o preto, no estilo Obsidiana.',
    preco: PRECO_FUNDO_ANIMADO,
    emoji: 'quadro',
  },
  {
    id: 'neve',
    nome: 'Neve caindo',
    descricao: 'Flocos de neve descendo devagar atrás do cartão.',
    preco: 1200,
    emoji: 'formato',
  },
  {
    id: 'bolhas',
    nome: 'Bolhas subindo',
    descricao: 'Bolhas subindo e balançando atrás do cartão.',
    preco: 1300,
    emoji: 'mundo',
  },
  {
    id: 'ondas',
    nome: 'Ondas',
    descricao: 'Linhas ondulando em camadas atrás do cartão.',
    preco: 1400,
    emoji: 'grafico',
  },
  {
    id: 'brasas',
    nome: 'Brasas subindo',
    descricao: 'Brasas laranja subindo e apagando atrás do cartão.',
    preco: 1600,
    emoji: 'fogo',
  },
  {
    id: 'grade-neon',
    nome: 'Grade neon',
    descricao: 'Grade neon pulsando em onda atrás do cartão.',
    preco: 1700,
    emoji: 'quadro',
  },
  {
    id: 'chuva-codigo',
    nome: 'Chuva de código',
    descricao: 'Colunas de código caindo atrás do cartão.',
    preco: 1800,
    emoji: 'tecnologia',
  },
  {
    id: 'aurora',
    nome: 'Aurora',
    descricao: 'Faixas de aurora ondulando atrás do cartão.',
    preco: 2000,
    emoji: 'brilho',
  },
  {
    id: 'tempestade',
    nome: 'Tempestade',
    descricao: 'Chuva forte com relâmpagos atrás do cartão.',
    preco: 2500,
    emoji: 'aviso',
  },
];

// Id estrito (null em desconhecido): comprar/equipar/renderizar id
// inválido nunca vira um fundo qualquer.
function getFundoAnimado(id) {
  return FUNDOS_ANIMADOS.find((f) => f.id === id) ?? null;
}

function listarFundosAnimados() {
  return FUNDOS_ANIMADOS;
}

// Pseudo-aleatório determinístico por índice (0..1): mesma partícula
// em todo frame e em toda geração, sem guardar estado.
function semente(i, sal = 0) {
  // splitmix32: sem misturar bem os bits, índices vizinhos caíam
  // agrupados (estrelas só num canto do cartão).
  let n = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(sal + 1, 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
}

// Cor da partícula: branco/cinza no tema Padrão (mono) e o acento do
// tema equipado nos outros — o fundo conversa com o tema sem apagar
// a identidade dele. `alpha` já vem calculado pelo chamador.
function corParticula(tema, alpha, alterna = false) {
  if (!tema || tema.mono || tema.id === 'padrao') {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  return hexParaRgba(alterna ? tema.acento2 : tema.acento, alpha);
}

function desenharEstrelas(ctx, x, y, w, h, t, tema) {
  const total = 150;
  for (let i = 0; i < total; i += 1) {
    const px = x + semente(i, 1) * w;
    // Descida lenta com volta (wrap): em t=1 a estrela está onde
    // começou o loop seguinte, sem salto visível.
    const py = y + ((semente(i, 2) * h + t * 36) % h);
    const fase = semente(i, 3);
    const brilho = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + fase));
    const alpha = 0.18 + 0.62 * brilho;
    const raio = 0.8 + semente(i, 4) * 1.9;
    ctx.fillStyle = corParticula(tema, alpha.toFixed(3), i % 4 === 0);
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.fill();
    // Algumas estrelas ganham cruz de brilho quando estão no pico.
    if (i % 11 === 0 && brilho > 0.72) {
      const braco = 7 + 7 * brilho;
      ctx.strokeStyle = corParticula(tema, (0.35 * brilho).toFixed(3));
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(px - braco, py);
      ctx.lineTo(px + braco, py);
      ctx.moveTo(px, py - braco);
      ctx.lineTo(px, py + braco);
      ctx.stroke();
    }
  }
}

function desenharChuvaPontos(ctx, x, y, w, h, t, tema) {
  const total = 90;
  for (let i = 0; i < total; i += 1) {
    const px = x + semente(i, 11) * w;
    // Velocidade em ciclos inteiros por loop (1 ou 2 voltas): a
    // queda fecha o loop sem salto.
    const voltas = i % 3 === 0 ? 2 : 1;
    const py = y + ((semente(i, 12) + t * voltas) % 1) * h;
    const rastro = 20 + semente(i, 13) * 34;
    const alpha = 0.16 + semente(i, 14) * 0.4;
    // Rastro em 3 segmentos com alpha decrescente (gradiente por
    // ponto sairia caro e o GIF quantiza para 256 cores de qualquer
    // forma).
    ctx.lineWidth = 2;
    for (let s = 0; s < 3; s += 1) {
      const y0 = py - (rastro / 3) * s;
      const y1 = py - (rastro / 3) * (s + 1);
      ctx.strokeStyle = corParticula(tema, (alpha * (1 - s / 3)).toFixed(3), i % 5 === 0);
      ctx.beginPath();
      ctx.moveTo(px, y0);
      ctx.lineTo(px, y1);
      ctx.stroke();
    }
    ctx.fillStyle = corParticula(tema, Math.min(0.9, alpha + 0.3).toFixed(3), i % 5 === 0);
    ctx.beginPath();
    ctx.arc(px, py, 1.8 + semente(i, 15) * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharVeiosPulsando(ctx, x, y, w, h, t, tema) {
  const pulso = 0.5 + 0.5 * Math.sin(Math.PI * 2 * t);
  ctx.save();
  ctx.lineWidth = 1.5;
  // Diagonais finas (mesma família dos veios da Obsidiana), com o
  // alpha pulsando em onda ao longo da largura.
  for (let i = -h, k = 0; i < w; i += 72, k += 1) {
    const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + k / 14));
    ctx.strokeStyle = corParticula(tema, (0.03 + 0.09 * onda).toFixed(3));
    ctx.beginPath();
    ctx.moveTo(x + i, y + h);
    ctx.lineTo(x + i + h * 0.7, y);
    ctx.stroke();
  }
  // Ondas horizontais andando (fase avança com t, loop fechado).
  for (let k = 0; k < 5; k += 1) {
    const baseY = y + (h / 5) * k + h / 10;
    ctx.strokeStyle = corParticula(tema, (0.035 + 0.05 * pulso).toFixed(3), k % 2 === 0);
    ctx.beginPath();
    for (let px = 0; px <= w; px += 24) {
      const py = baseY + Math.sin((px / w) * Math.PI * 2 + k * 1.7 + Math.PI * 2 * t) * 10;
      if (px === 0) ctx.moveTo(x + px, py);
      else ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  }
  // Pontos de brilho pulsando (posição fixa, raio/alpha respiram).
  for (let i = 0; i < 16; i += 1) {
    const px = x + semente(i, 21) * w;
    const py = y + semente(i, 22) * h;
    const fase = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + semente(i, 23)));
    ctx.fillStyle = corParticula(tema, (0.1 + 0.5 * fase).toFixed(3), i % 3 === 0);
    ctx.beginPath();
    ctx.arc(px, py, 1.4 + 2.2 * fase, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Cor fixa do efeito (identidade própria: verde do código, laranja
// da brasa, aurora...) no tema Padrão; nos outros temas o acento do
// tema assume, igual às partículas dos fundos originais.
function corEfeito(tema, rgb, alpha, alterna = false) {
  if (!tema || tema.mono || tema.id === 'padrao') {
    return `rgba(${rgb}, ${alpha})`;
  }
  return hexParaRgba(alterna ? tema.acento2 : tema.acento, alpha);
}

function desenharNeve(ctx, x, y, w, h, t, tema) {
  const total = 120;
  for (let i = 0; i < total; i += 1) {
    const voltas = i % 4 === 0 ? 2 : 1;
    const py = y + ((semente(i, 31) + t * voltas) % 1) * h;
    // Balanço lateral em ciclo inteiro: fecha o loop sem salto.
    const px = x + semente(i, 32) * w
      + Math.sin(Math.PI * 2 * (t * voltas + semente(i, 33))) * (8 + semente(i, 34) * 16);
    const grande = i % 9 === 0;
    const raio = grande ? 3.4 + semente(i, 35) * 2.2 : 0.9 + semente(i, 35) * 1.9;
    const alpha = grande ? 0.14 + semente(i, 36) * 0.12 : 0.30 + semente(i, 36) * 0.48;
    ctx.fillStyle = corParticula(tema, alpha.toFixed(3), i % 5 === 0);
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharBolhas(ctx, x, y, w, h, t, tema) {
  const total = 44;
  ctx.lineWidth = 2.1;
  for (let i = 0; i < total; i += 1) {
    const voltas = i % 3 === 0 ? 2 : 1;
    const py = y + h - ((semente(i, 41) + t * voltas) % 1) * h;
    const px = x + semente(i, 42) * w
      + Math.sin(Math.PI * 2 * (t * voltas + semente(i, 43))) * 12;
    const raio = 4 + semente(i, 44) * 13;
    const alpha = 0.24 + semente(i, 45) * 0.26;
    ctx.strokeStyle = corEfeito(tema, '125, 211, 252', alpha.toFixed(3), i % 4 === 0);
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.stroke();
    // Brilho no canto da bolha.
    ctx.fillStyle = corEfeito(tema, '224, 242, 254', (alpha + 0.18).toFixed(3));
    ctx.beginPath();
    ctx.arc(px - raio * 0.35, py - raio * 0.35, Math.max(1.2, raio * 0.16), 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharOndas(ctx, x, y, w, h, t, tema) {
  ctx.save();
  for (let k = 0; k < 7; k += 1) {
    const baseY = y + (h / 7) * k + h / 14;
    const amplitude = 14 + k * 3;
    const alpha = 0.07 + 0.02 * k;
    ctx.strokeStyle = corEfeito(tema, '56, 189, 248', alpha.toFixed(3), k % 2 === 0);
    ctx.lineWidth = k === 6 ? 2.4 : 1.8;
    ctx.beginPath();
    for (let px = 0; px <= w; px += 16) {
      const py = baseY
        + Math.sin((px / w) * Math.PI * 4 + k * 1.3 + Math.PI * 2 * t) * amplitude
        + Math.sin((px / w) * Math.PI * 2 - Math.PI * 2 * t + k) * amplitude * 0.4;
      if (px === 0) ctx.moveTo(x + px, py);
      else ctx.lineTo(x + px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function desenharBrasas(ctx, x, y, w, h, t, tema) {
  const total = 80;
  for (let i = 0; i < total; i += 1) {
    const voltas = i % 3 === 0 ? 2 : 1;
    const progresso = (semente(i, 51) + t * voltas) % 1;
    const py = y + h - progresso * h;
    const px = x + semente(i, 52) * w
      + Math.sin(Math.PI * 2 * (t * voltas * 2 + semente(i, 53))) * (10 + semente(i, 54) * 22);
    // Nasce forte embaixo e apaga subindo (alpha e raio caem).
    const vida = 1 - progresso;
    const tremula = 0.75 + 0.25 * Math.sin(Math.PI * 2 * (t * 3 + semente(i, 55)));
    const alpha = (0.18 + 0.68 * vida) * tremula;
    const raio = (1.5 + semente(i, 56) * 2.6) * (0.5 + 0.5 * vida);
    const rgb = i % 5 === 0 ? '253, 224, 71' : (i % 3 === 0 ? '248, 113, 113' : '251, 146, 60');
    // Halo quente ao redor da brasa.
    ctx.fillStyle = corEfeito(tema, rgb, (alpha * 0.22).toFixed(3), i % 4 === 0);
    ctx.beginPath();
    ctx.arc(px, py, raio * 2.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = corEfeito(tema, rgb, alpha.toFixed(3), i % 4 === 0);
    ctx.beginPath();
    ctx.arc(px, py, raio, 0, Math.PI * 2);
    ctx.fill();
  }
}

function desenharGradeNeon(ctx, x, y, w, h, t, tema) {
  const passo = 64;
  ctx.save();
  ctx.lineWidth = 1.6;
  // Onda de brilho varrendo a grade na diagonal (fase inteira em t).
  for (let gx = 0, k = 0; gx <= w; gx += passo, k += 1) {
    const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - k / 16));
    ctx.strokeStyle = corEfeito(tema, '34, 211, 238', (0.04 + 0.13 * onda).toFixed(3));
    ctx.beginPath();
    ctx.moveTo(x + gx, y);
    ctx.lineTo(x + gx, y + h);
    ctx.stroke();
  }
  for (let gy = 0, k = 0; gy <= h; gy += passo, k += 1) {
    const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - k / 16));
    ctx.strokeStyle = corEfeito(tema, '34, 211, 238', (0.04 + 0.13 * onda).toFixed(3), true);
    ctx.beginPath();
    ctx.moveTo(x, y + gy);
    ctx.lineTo(x + w, y + gy);
    ctx.stroke();
  }
  // Cruzamentos acendem quando a onda passa por eles.
  for (let i = 0; i < 26; i += 1) {
    const gx = Math.floor(semente(i, 61) * (w / passo)) * passo;
    const gy = Math.floor(semente(i, 62) * (h / passo)) * passo;
    const onda = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t - (gx + gy) / (passo * 16)));
    if (onda < 0.72) continue;
    ctx.fillStyle = corEfeito(tema, '165, 243, 252', (0.55 * onda).toFixed(3));
    ctx.beginPath();
    ctx.arc(x + gx, y + gy, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

const GLIFOS_CODIGO = '01<>/\\|=+*#@$%abcdef';
function desenharChuvaCodigo(ctx, x, y, w, h, t, tema) {
  const passoX = 34;
  const passoY = 30;
  const colunas = Math.ceil(w / passoX);
  const linhas = Math.ceil(h / passoY) + 2;
  ctx.save();
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  for (let c = 0; c < colunas; c += 1) {
    const voltas = c % 3 === 0 ? 2 : 1;
    // Cabeça da coluna descendo com wrap; o rastro apaga atrás dela.
    const cabeca = ((semente(c, 71) + t * voltas) % 1) * linhas;
    for (let l = 0; l < linhas; l += 1) {
      const distancia = ((cabeca - l) % linhas + linhas) % linhas;
      if (distancia > 9) continue;
      const forca = 1 - distancia / 9;
      // Glifo muda com o passo do frame (14 passos = loop fechado).
      const passo = Math.floor(t * FRAMES_FUNDO_ANIMADO);
      const glifo = GLIFOS_CODIGO[
        Math.floor(semente(c * 131 + l * 17 + passo * 7, 72) * GLIFOS_CODIGO.length)
      ];
      const alpha = distancia < 1 ? 0.9 : 0.10 + 0.48 * forca;
      const rgb = distancia < 1 ? '220, 252, 231' : '74, 222, 128';
      ctx.fillStyle = corEfeito(tema, rgb, alpha.toFixed(3), c % 5 === 0);
      ctx.fillText(glifo, x + c * passoX + passoX / 2, y + l * passoY);
    }
  }
  ctx.restore();
}

function desenharAurora(ctx, x, y, w, h, t, tema) {
  ctx.save();
  ctx.lineCap = 'round';
  // Três faixas ondulando na metade de cima, em camadas de alfa
  // baixo (brilho sem apagar o texto; gradiente cheio explodiria o
  // tamanho do GIF).
  const faixas = [
    { rgb: '52, 211, 153', base: 0.20, fase: 0 },
    { rgb: '45, 212, 191', base: 0.45, fase: 2.1 },
    { rgb: '167, 139, 250', base: 0.70, fase: 4.2 },
  ];
  for (const faixa of faixas) {
    for (const [largura, alpha] of [[72, 0.055], [42, 0.075], [18, 0.11]]) {
      ctx.strokeStyle = corEfeito(tema, faixa.rgb, alpha.toFixed(3), faixa.fase > 3);
      ctx.lineWidth = largura;
      ctx.beginPath();
      for (let px = 0; px <= w; px += 20) {
        const py = y + h * faixa.base
          + Math.sin((px / w) * Math.PI * 2 + faixa.fase + Math.PI * 2 * t) * 46
          + Math.sin((px / w) * Math.PI * 4 - Math.PI * 2 * t + faixa.fase) * 18;
        if (px === 0) ctx.moveTo(x + px, py);
        else ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
  }
  // Estrelas fracas por cima da aurora.
  for (let i = 0; i < 60; i += 1) {
    const px = x + semente(i, 81) * w;
    const py = y + semente(i, 82) * h * 0.75;
    const brilho = 0.5 + 0.5 * Math.sin(Math.PI * 2 * (t + semente(i, 83)));
    ctx.fillStyle = corParticula(tema, (0.10 + 0.35 * brilho).toFixed(3));
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + semente(i, 84) * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Intensidade do clarão em t: duas janelas curtas por loop, com
// subida e queda suaves (0 fora delas).
function claraoTempestade(t) {
  let forca = 0;
  for (const [inicio, fim] of [[0.16, 0.32], [0.66, 0.80]]) {
    if (t >= inicio && t <= fim) {
      const p = (t - inicio) / (fim - inicio);
      forca = Math.max(forca, Math.sin(p * Math.PI));
    }
  }
  return forca;
}

function desenharTempestade(ctx, x, y, w, h, t, tema) {
  // Chuva diagonal rápida.
  const total = 90;
  ctx.save();
  ctx.lineWidth = 1.8;
  for (let i = 0; i < total; i += 1) {
    const voltas = i % 2 === 0 ? 2 : 3;
    const py = y + ((semente(i, 91) + t * voltas) % 1) * (h + 60) - 30;
    const px = x + ((semente(i, 92) + t * voltas * 0.22) % 1) * w;
    const comprimento = 22 + semente(i, 93) * 26;
    const alpha = 0.16 + semente(i, 94) * 0.26;
    ctx.strokeStyle = corEfeito(tema, '147, 197, 253', alpha.toFixed(3), i % 5 === 0);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - comprimento * 0.32, py + comprimento);
    ctx.stroke();
  }
  const forca = claraoTempestade(t);
  if (forca > 0.03) {
    // Clarão geral discreto (texto continua legível).
    ctx.fillStyle = `rgba(226, 232, 255, ${(0.10 * forca).toFixed(3)})`;
    ctx.fillRect(x, y, w, h);
    // Raio: polilinha quebrada semeada (mesmo desenho nos dois
    // clarões muda de lugar pela janela ativa).
    const janela = t < 0.5 ? 0 : 1;
    let rx = x + w * (0.22 + semente(janela, 95) * 0.56);
    let ry = y;
    const segmentos = 9;
    const pontos = [[rx, ry]];
    for (let s = 1; s <= segmentos; s += 1) {
      rx += (semente(janela * 31 + s, 96) - 0.5) * 90;
      ry = y + (h * 0.62 * s) / segmentos;
      pontos.push([rx, ry]);
    }
    for (const [largura, estilo] of [
      [13, corEfeito(tema, '167, 139, 250', (0.40 * forca).toFixed(3))],
      [4, `rgba(255, 255, 255, ${(0.95 * forca).toFixed(3)})`],
    ]) {
      ctx.strokeStyle = estilo;
      ctx.lineWidth = largura;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pontos.forEach(([px, py], idx) => {
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
  }
  ctx.restore();
}

const DESENHOS = {
  estrelas: desenharEstrelas,
  'chuva-pontos': desenharChuvaPontos,
  'veios-pulsando': desenharVeiosPulsando,
  neve: desenharNeve,
  bolhas: desenharBolhas,
  ondas: desenharOndas,
  brasas: desenharBrasas,
  'grade-neon': desenharGradeNeon,
  'chuva-codigo': desenharChuvaCodigo,
  aurora: desenharAurora,
  tempestade: desenharTempestade,
};

// Desenha o fundo animado na área (x, y, w, h) no instante t (0..1).
// Quem chama recorta (clip) a área antes e já pintou a base escura
// (fundo do tema ou cor de fundo escolhida) — aqui só entram as
// partículas, para os textos continuarem legíveis. Id inválido não
// desenha nada e devolve false.
function desenharFundoAnimado(ctx, fundoId, x, y, w, h, t, tema = null) {
  const desenho = DESENHOS[fundoId];
  if (!desenho) return false;
  const instante = ((Number(t) || 0) % 1 + 1) % 1;
  desenho(ctx, x, y, w, h, instante, tema);
  return true;
}

// Codificador GIF (loop infinito) sobre o GifEncoder do
// @napi-rs/canvas. addCanvas recebe um canvas já desenhado;
// finish devolve o Buffer GIF89a. Lança se o encoder não existir
// na versão instalada — quem chama decide o fallback (PNG).
function criarCodificadorGif(largura, altura, delayMs = DELAY_FUNDO_ANIMADO_MS) {
  const { GifEncoder } = require('@napi-rs/canvas');
  if (typeof GifEncoder !== 'function') {
    throw new Error('GifEncoder indisponível no @napi-rs/canvas instalado');
  }
  const encoder = new GifEncoder(largura, altura, { repeat: 0, quality: 12 });
  return {
    addCanvas(canvas) {
      const ctx = canvas.getContext('2d');
      const dados = ctx.getImageData(0, 0, largura, altura).data;
      // O encoder exige Uint8Array; getImageData devolve
      // Uint8ClampedArray sobre o mesmo buffer (sem cópia).
      encoder.addFrame(
        new Uint8Array(dados.buffer, dados.byteOffset, dados.byteLength),
        largura,
        altura,
        { delay: delayMs },
      );
    },
    get frames() {
      return encoder.frameCount;
    },
    finish() {
      return encoder.finish();
    },
  };
}

// Conta os frames de um GIF andando pelos blocos (cabeçalho, tabela
// de cores, extensões e descritores de imagem com seus sub-blocos).
// Para os testes conferirem que o GIF gerado anima de verdade, sem
// depender de contar bytes 0x2C soltos nos dados comprimidos.
function contarFramesGif(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 13) return 0;
  if (buffer.toString('ascii', 0, 6) !== 'GIF89a'
    && buffer.toString('ascii', 0, 6) !== 'GIF87a') return 0;
  let pos = 13;
  const packed = buffer[10];
  if (packed & 0x80) pos += 3 * (2 ** ((packed & 0x07) + 1));
  const pularSubBlocos = () => {
    while (pos < buffer.length) {
      const tamanho = buffer[pos];
      pos += 1;
      if (tamanho === 0) return true;
      pos += tamanho;
    }
    return false;
  };
  let frames = 0;
  while (pos < buffer.length) {
    const marcador = buffer[pos];
    pos += 1;
    if (marcador === 0x3b) break; // trailer
    if (marcador === 0x21) { // extensão: rótulo + sub-blocos
      pos += 1;
      if (!pularSubBlocos()) break;
    } else if (marcador === 0x2c) { // descritor de imagem
      frames += 1;
      const packedImg = buffer[pos + 8];
      pos += 9;
      if (packedImg & 0x80) pos += 3 * (2 ** ((packedImg & 0x07) + 1));
      pos += 1; // tamanho mínimo do código LZW
      if (!pularSubBlocos()) break;
    } else {
      break;
    }
  }
  return frames;
}

module.exports = {
  PRECO_FUNDO_ANIMADO,
  FRAMES_FUNDO_ANIMADO,
  DELAY_FUNDO_ANIMADO_MS,
  FUNDOS_ANIMADOS,
  getFundoAnimado,
  listarFundosAnimados,
  desenharFundoAnimado,
  criarCodificadorGif,
  contarFramesGif,
};
