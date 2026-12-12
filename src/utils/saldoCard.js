// Card de saldo em imagem — cartão bancário black (opção 2 aprovada
// pelo Vitor em 2026-12-11): 1000×680, formato de cartão de crédito,
// chip desenhado, contactless, corvo no canto + marca d'água, saldo
// total grande e rodapé Titular / Carteira / Banco.
// Personalização da loja continua valendo: o tema equipado vira o
// fundo/brilhos/borda do cartão e o toggle mostrarYuna esconde o
// corvo (canto e marca d'água). O nome da moeda do servidor aparece
// no subtítulo e no valor bruto do total.
// REGRA: a fonte do canvas NÃO tem glifos de emoji — nunca fillText
// com emoji (viram quadrado vazio); chip/contactless são desenhados.
const { createCanvas } = require('@napi-rs/canvas');
const { formatar } = require('../database/economy');
const {
  YUNA_ARTE,
  CORES,
  rr,
  caberTexto,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
  desenharNuvens,
} = require('./canvasBase');
const { formatarDataHora } = require('../systems/yunapay/recibo');
const { getTema } = require('../systems/loja/temas');
const { getDecoracao, desenharDecoracao } = require('../systems/loja/catalogo');

const { CINZA_TEXTO, CINZA_ESCURO, BRANCO } = CORES;

const W = 1000;
const H = 680;

// Texto do valor: o formatado sozinho quando ele já é o número
// ("135"); com o bruto entre parênteses só quando difere dele
// ("1.35K (1350)", "2.50M (2500000)").
function formatarValorSaldo(valor) {
  const f = formatar(valor);
  return f === String(valor) ? f : `${f} (${valor})`;
}

// Texto com espaçamento entre letras (KUROVA / SALDO / rótulos),
// desenhado letra a letra — devolve a largura total.
function textoEspacado(ctx, texto, x, y, espacamento) {
  let cx = x;
  for (const letra of texto) {
    ctx.fillText(letra, cx, y);
    cx += ctx.measureText(letra).width + espacamento;
  }
  return cx - x - espacamento;
}

function larguraEspacado(ctx, texto, espacamento) {
  let total = 0;
  for (const letra of texto) total += ctx.measureText(letra).width + espacamento;
  return total - espacamento;
}

// Chip de cartão desenhado: retângulo arredondado com contatos.
function desenharChip(ctx, x, y, w, h, cor) {
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
  const cw = w * 0.36;
  const ch = h * 0.52;
  rr(ctx, x + (w - cw) / 2, y + (h - ch) / 2, cw, ch, 10);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + (w - cw) / 2, y + h / 2);
  ctx.moveTo(x + (w + cw) / 2, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
  ctx.restore();
}

// Contactless: arcos concêntricos abertos para a direita.
function desenharContactless(ctx, cx, cy, cor) {
  ctx.save();
  ctx.strokeStyle = cor;
  ctx.lineCap = 'round';
  for (const [r, lw] of [[16, 5], [30, 5], [44, 5]]) {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 3.2, Math.PI / 3.2);
    ctx.stroke();
  }
  ctx.restore();
}

// `opts` é da Loja (opcional): { tema, mostrarYuna, nomeMoeda,
// decoracao } — decoracao é o id da moldura do avatar do titular;
// sem ela, o cartão é idêntico ao de sempre.
async function gerarCardSaldo(user, carteira, opts = {}) {
  const tema = opts.tema ?? getTema('padrao');
  const mostrarYuna = opts.mostrarYuna !== false;
  const moedaNome = typeof opts.nomeMoeda === 'string' && opts.nomeMoeda.trim() ? opts.nomeMoeda.trim() : 'moedas';
  const total = carteira.moedas + carteira.banco;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Fundo preto; o cartão ocupa quase tudo, com margem.
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);
  const cx0 = 40;
  const cy0 = 40;
  const cw = W - 80;
  const ch = H - 80;
  const raio = 44;

  // Corpo do cartão: gradiente escuro; tema da loja troca a base e
  // traz os brilhos dele por cima (personalização preservada).
  const grad = ctx.createLinearGradient(cx0, cy0, cx0 + cw, cy0 + ch);
  if (tema.id === 'padrao') {
    // Padrão preto todo: só preto e cinza neutro.
    grad.addColorStop(0, '#161616');
    grad.addColorStop(0.55, '#0a0a0a');
    grad.addColorStop(1, '#000000');
  } else {
    grad.addColorStop(0, tema.fundo);
    grad.addColorStop(1, '#000000');
  }
  rr(ctx, cx0, cy0, cw, ch, raio);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  rr(ctx, cx0, cy0, cw, ch, raio);
  ctx.clip();
  if (tema.brilho1 && !tema.brilho1.endsWith(', 0)')) {
    let brilho = ctx.createRadialGradient(cx0 + cw - 60, cy0 + 20, 0, cx0 + cw - 60, cy0 + 20, 520);
    brilho.addColorStop(0, tema.brilho1);
    brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(cx0, cy0, cw, ch);
    brilho = ctx.createRadialGradient(cx0 + 40, cy0 + ch - 20, 0, cx0 + 40, cy0 + ch - 20, 480);
    brilho.addColorStop(0, tema.brilho2);
    brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(cx0, cy0, cw, ch);
  }
  if (tema.nuvens) desenharNuvens(ctx, cx0, cy0, cw, ch, tema.nuvemCor);

  // Marca d'água: corvo grande e quase invisível à direita.
  const corvo = mostrarYuna ? await carregarImagem(YUNA_ARTE) : null;
  if (corvo) {
    // O PNG do logo tem fundo preto: 'screen' faz o preto sumir
    // sobre o cartão escuro e mantém só o corvo claro.
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.10;
    // Recorte central: a borda do PNG não é preto puro e marcaria
    // um retângulo sobre o cartão.
    const rec = corvo.width * 0.12;
    ctx.drawImage(corvo, rec, rec, corvo.width - 2 * rec, corvo.height - 2 * rec, cx0 + cw - 430, cy0 + 130, 470, 470);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // Borda do cartão (neutra no padrão; do tema quando equipado).
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, cx0, cy0, cw, ch, raio);
  ctx.stroke();

  const px = cx0 + 56; // margem interna esquerda
  const dirX = cx0 + cw - 56; // margem interna direita
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // KUROVA + SALDO (com a moeda do servidor quando ela tem nome).
  ctx.fillStyle = BRANCO;
  ctx.font = '700 44px Kurova';
  textoEspacado(ctx, 'KUROVA', px, cy0 + 84, 14);
  const subtitulo = moedaNome === 'moedas' ? 'SALDO' : `SALDO EM ${moedaNome.toUpperCase()}`;
  ctx.fillStyle = CINZA_TEXTO;
  let tamSub = 26;
  ctx.font = `700 ${tamSub}px Kurova`;
  while (tamSub > 15 && larguraEspacado(ctx, subtitulo, 10) > 520) {
    tamSub -= 2;
    ctx.font = `700 ${tamSub}px Kurova`;
  }
  textoEspacado(ctx, subtitulo, px, cy0 + 128, 10);

  // Corvo no canto superior direito ('screen' some com o fundo
  // preto do PNG do logo).
  if (corvo) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const rec = corvo.width * 0.12;
    ctx.drawImage(corvo, rec, rec, corvo.width - 2 * rec, corvo.height - 2 * rec, dirX - 104, cy0 + 34, 104, 104);
    ctx.restore();
  }
  // Data/hora discreta sob o corvo.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 17px Kurova';
  ctx.textAlign = 'right';
  ctx.fillText(formatarDataHora(Date.now()), dirX, cy0 + 168);
  ctx.textAlign = 'left';

  // Chip + contactless.
  desenharChip(ctx, px, cy0 + 176, 118, 86, 'rgba(255, 255, 255, 0.55)');
  desenharContactless(ctx, px + 176, cy0 + 219, 'rgba(255, 255, 255, 0.55)');

  // SALDO TOTAL + valor grande + bruto entre parênteses.
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 26px Kurova';
  textoEspacado(ctx, 'SALDO TOTAL', px, cy0 + 348, 10);
  const totalFormatado = formatar(total);
  const bruto = totalFormatado === String(total) ? '' : `(${total} ${moedaNome})`;
  let tamTotal = 118;
  const larguraDisponivel = dirX - px;
  for (;;) {
    ctx.font = `700 ${tamTotal}px Kurova`;
    const wTotal = ctx.measureText(totalFormatado).width;
    let wBruto = 0;
    if (bruto) {
      ctx.font = '700 34px Kurova';
      wBruto = 22 + ctx.measureText(bruto).width;
    }
    if (wTotal + wBruto <= larguraDisponivel || tamTotal <= 48) break;
    tamTotal -= 6;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${tamTotal}px Kurova`;
  ctx.fillText(totalFormatado, px, cy0 + 452);
  if (bruto) {
    const wTotal = ctx.measureText(totalFormatado).width;
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 34px Kurova';
    ctx.fillText(bruto, px + wTotal + 22, cy0 + 452);
  }

  // Divisória + rodapé Titular / Carteira / Banco.
  const divY = cy0 + 488;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, divY);
  ctx.lineTo(dirX, divY);
  ctx.stroke();

  const colunas = [
    { rotulo: 'TITULAR', x: px, largura: 300 },
    { rotulo: 'CARTEIRA', x: px + 330, largura: 250 },
    { rotulo: 'BANCO', x: px + 610, largura: dirX - (px + 610) },
  ];
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 22px Kurova';
  for (const col of colunas) textoEspacado(ctx, col.rotulo, col.x, divY + 44, 6);

  const valorY = divY + 92;
  // Titular: avatar real pequeno + nome em maiúsculas.
  let avatarURL = null;
  try {
    avatarURL = user.displayAvatarURL({ extension: 'png', size: 128 });
  } catch {
    avatarURL = null;
  }
  const avatarImg = await carregarImagemComTimeout(avatarURL);
  desenharAvatar(ctx, avatarImg, px + 20, valorY - 14, 20, user.username);
  const decoracao = getDecoracao(opts.decoracao);
  if (decoracao && decoracao.id !== 'nenhuma') {
    desenharDecoracao(ctx, decoracao.id, px + 20, valorY - 14, 20, tema);
  }
  const nomeTitular = caberTexto(ctx, user.username.toUpperCase(), colunas[0].largura - 54, 34, 16);
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${nomeTitular.tamanho}px Kurova`;
  ctx.fillText(nomeTitular.texto, px + 54, valorY);

  for (const [col, valor] of [[colunas[1], carteira.moedas], [colunas[2], carteira.banco]]) {
    const v = caberTexto(ctx, formatarValorSaldo(valor), col.largura, 34, 16);
    ctx.fillStyle = BRANCO;
    ctx.font = `700 ${v.tamanho}px Kurova`;
    ctx.fillText(v.texto, col.x, valorY);
  }

  return canvas.encode('png');
}

module.exports = { gerarCardSaldo, formatarValorSaldo, W, H };
