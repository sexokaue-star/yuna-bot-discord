// Fundos animados da Loja da Kurova — 3 fundos prontos desenhados
// por código (nada de asset externo): com um equipado, o /perfil
// vira GIF animado (o fundo se mexe atrás do cartão; banner, tema,
// cores e pet continuam por cima). Item premium: 1.500 moedas cada,
// compra com confirmação igual aos temas, equipar/desequipar grátis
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

const DESENHOS = {
  estrelas: desenharEstrelas,
  'chuva-pontos': desenharChuvaPontos,
  'veios-pulsando': desenharVeiosPulsando,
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
