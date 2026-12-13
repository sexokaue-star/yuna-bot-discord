// Banner premium da Kurova gerado por código (@napi-rs/canvas):
// fundo preto com fumaça sutil, corvo de origami desenhado com
// polígonos (identidade da Kurova), título e subtítulo. Usado no
// painel público de tickets, na mensagem inicial do ticket e nas
// mensagens do /painel (boas-vindas, regras, novidades, suporte).
// O buffer fica em cache por título/subtítulo — gerar de novo a cada
// edição de painel seria desperdício; se o canvas falhar, devolve
// null e quem chama manda a mensagem sem banner (nunca quebra).
const { createCanvas } = require('@napi-rs/canvas');
const { caberTexto } = require('./canvasBase');

const LARGURA = 1200;
const ALTURA = 420;
const cache = new Map();
const MAX_CACHE = 24;

// Corvo de origami: polígonos facetados em cinzas sobre o preto.
// Coordenadas relativas a uma caixa de 400×400 centrada em (cx, cy),
// escala s. Facetas claras/escuras dão o efeito de papel dobrado.
function desenharCorvo(ctx, cx, cy, s) {
  const P = (x, y) => [cx + (x - 200) * s, cy + (y - 200) * s];
  const faceta = (pontos, cor) => {
    ctx.beginPath();
    pontos.forEach(([x, y], i) => {
      const [px, py] = P(x, y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = cor;
    ctx.fill();
  };
  // Cauda longa para baixo-esquerda
  faceta([[150, 250], [60, 390], [185, 300]], '#262626');
  faceta([[185, 300], [60, 390], [215, 315]], '#171717');
  // Asa traseira (levantada)
  faceta([[190, 210], [90, 60], [255, 150]], '#2e2e2e');
  faceta([[190, 210], [255, 150], [235, 235]], '#1f1f1f');
  // Corpo
  faceta([[150, 250], [190, 210], [235, 235], [215, 315]], '#333333');
  faceta([[215, 315], [235, 235], [285, 265], [255, 330]], '#262626');
  // Asa da frente dobrada sobre o corpo
  faceta([[200, 225], [300, 300], [225, 310]], '#404040');
  faceta([[200, 225], [255, 215], [300, 300]], '#525252');
  // Pescoço e cabeça
  faceta([[235, 235], [255, 150], [300, 175], [285, 265]], '#3d3d3d');
  faceta([[255, 150], [300, 110], [320, 165], [300, 175]], '#4a4a4a');
  // Bico apontando para a direita
  faceta([[300, 118], [385, 150], [318, 168]], '#d4d4d4');
  faceta([[318, 168], [385, 150], [322, 185]], '#a3a3a3');
  // Olho
  const [ox, oy] = P(302, 140);
  ctx.beginPath();
  ctx.arc(ox, oy, 7 * s, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  // Pernas/garras simples
  faceta([[240, 325], [232, 368], [252, 368], [255, 330]], '#171717');
  faceta([[268, 318], [268, 368], [288, 368], [285, 310]], '#1f1f1f');
}

// Fumaça: elipses translúcidas determinísticas (mesmo desenho sempre).
function desenharFumaca(ctx) {
  const nuvens = [
    { x: 0.08, y: 0.85, r: 260, a: 0.10 },
    { x: 0.30, y: 0.95, r: 320, a: 0.08 },
    { x: 0.72, y: 0.10, r: 300, a: 0.07 },
    { x: 0.95, y: 0.80, r: 280, a: 0.09 },
    { x: 0.55, y: 0.55, r: 380, a: 0.05 },
  ];
  for (const n of nuvens) {
    const grad = ctx.createRadialGradient(
      n.x * LARGURA, n.y * ALTURA, 0,
      n.x * LARGURA, n.y * ALTURA, n.r,
    );
    grad.addColorStop(0, `rgba(255, 255, 255, ${n.a})`);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
  }
}

// Gera o PNG do banner. titulo/subtitulo são o texto grande e o
// pequeno; rodape é a linha discreta embaixo (nome do servidor).
async function gerarBannerKurova({ titulo = 'KUROVA', subtitulo = '', rodape = '' } = {}) {
  const chave = `${titulo}|${subtitulo}|${rodape}`;
  if (cache.has(chave)) return cache.get(chave);
  try {
    const canvas = createCanvas(LARGURA, ALTURA);
    const ctx = canvas.getContext('2d');
    // Fundo preto com leve degradê vertical
    const fundo = ctx.createLinearGradient(0, 0, 0, ALTURA);
    fundo.addColorStop(0, '#0a0a0a');
    fundo.addColorStop(1, '#000000');
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, LARGURA, ALTURA);
    desenharFumaca(ctx);
    // Corvo à direita, grande e facetado
    desenharCorvo(ctx, 940, 205, 0.92);
    // Linha fina de separação à esquerda do corvo
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(700, 70, 2, ALTURA - 140);
    // Marca pequena no topo
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#a3a3a3';
    ctx.font = '700 30px Kurova';
    ctx.fillText('K U R O V A', 64, 84);
    // Título grande (encolhe/trunca para caber antes do corvo)
    ctx.fillStyle = '#ffffff';
    const tituloFinal = caberTexto(ctx, String(titulo || 'KUROVA').toUpperCase(), 600, 84, 34);
    ctx.fillText(tituloFinal.texto, 60, 205);
    // Subtítulo em cinza, até duas linhas simples
    if (subtitulo) {
      ctx.fillStyle = '#d4d4d4';
      const sub = caberTexto(ctx, String(subtitulo), 600, 38, 22);
      ctx.fillText(sub.texto, 64, 268);
    }
    // Rodapé discreto
    if (rodape) {
      ctx.fillStyle = '#737373';
      const rod = caberTexto(ctx, String(rodape), 600, 28, 18);
      ctx.fillText(rod.texto, 64, ALTURA - 48);
    }
    const buffer = await canvas.encode('png');
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(chave, buffer);
    return buffer;
  } catch (err) {
    console.error('[banner] Não consegui gerar o banner da Kurova:', err.message);
    return null;
  }
}

module.exports = { gerarBannerKurova, desenharCorvo, LARGURA, ALTURA };
