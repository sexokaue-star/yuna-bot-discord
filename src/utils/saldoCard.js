// Card de saldo em imagem, premium escuro, mesmo padrão visual do
// YUNA BANK (cartaoBanco.js / recibo.js): fundo quase preto com
// brilhos roxos, header com arte da Yuna + "YUNA BANK", avatar com
// anel roxo, nome em pílula escura e as 3 linhas Carteira / Banco /
// Total com os emojis personalizados da Yuna no chip (GIF, primeiro
// frame — o mecanismo que já funcionava) e ícones desenhados como
// fallback. Usa @napi-rs/canvas com a fonte DejaVuSans-Bold do
// repositório (assets/fonts/).
// CORREÇÃO do bug de exibição: o valor saía duplicado ("135 (135)")
// porque o código renderizava bruto + formatado sempre. Agora o
// bruto entre parênteses só aparece quando o formatado difere dele
// (ex.: "1.35K (1350)"; "135" sozinho).
// REGRA: a fonte do canvas NÃO tem glifos de emoji — nunca fillText
// com emoji (🪙 💼 🏦 viram quadrado vazio).
const path = require('node:path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { formatar } = require('../database/economy');
const {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
  desenharMoeda,
} = require('./canvasBase');
const {
  pintarFundo,
  desenharCabecalho,
  formatarDataHora,
} = require('../systems/yunapay/recibo');
const { desenharCarteira, desenharBanco } = require('../systems/economia/cartaoBanco');
const { getTema, hexParaRgba } = require('../systems/loja/temas');

const { CAIXA, CINZA_TEXTO, CINZA_ESCURO, BRANCO, OURO } = CORES;

const W = 1000;
const H = 1100;

// Texto do valor: o formatado Zany sozinho quando ele já é o número
// ("135"); com o bruto entre parênteses só quando difere dele
// ("1.35K (1350)", "2.50M (2500000)").
function formatarValorSaldo(valor) {
  const f = formatar(valor);
  return f === String(valor) ? f : `${f} (${valor})`;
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

// `opts` é da Loja (opcional): { tema, mostrarYuna, nomeMoeda }. Sem
// ele, o cartão fica no visual clássico. O chip usa o acento do tema
// com transparência — os emojis aparecem nele em qualquer tema.
// O nome da moeda do servidor vai no subtítulo ("Saldo em Estrelas"):
// as linhas do cartão só mostram valores, então é ali que o nome aparece.
async function gerarCardSaldo(user, carteira, opts = {}) {
  const tema = opts.tema ?? getTema('padrao');
  const mostrarYuna = opts.mostrarYuna !== false;
  const moedaNome = typeof opts.nomeMoeda === 'string' && opts.nomeMoeda.trim() ? opts.nomeMoeda.trim() : 'moedas';
  const ROXO = tema.acento;
  const CHIP = hexParaRgba(tema.acento, 0.22);
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, tema);

  // Header: arte da Yuna + "YUNA BANK" + "Saldo da conta" + pílula.
  // Sem a Yuna (toggle da loja), o cabeçalho segue sem ela.
  const yunaImg = mostrarYuna ? await carregarImagem(YUNA_ARTE) : null;
  desenharCabecalho(ctx, {
    yunaImg,
    titulo: 'YUNA BANK',
    subtitulo: `Saldo em ${moedaNome}`,
    pillTexto: '✓ SALDO',
    pillCor: ROXO,
    pillTextoCor: BRANCO,
  });

  // Avatar circular com anel roxo.
  const acx = W / 2;
  const acy = 262;
  const ar = 118;
  let avatarURL = null;
  try {
    avatarURL = user.displayAvatarURL({ extension: 'png', size: 256 });
  } catch {
    avatarURL = null;
  }
  const avatarImg = await carregarImagemComTimeout(avatarURL);
  desenharAvatar(ctx, avatarImg, acx, acy, ar, user.username);
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(acx, acy, ar + 8, 0, Math.PI * 2);
  ctx.stroke();

  // Pílula escura com o nome.
  const nome = user.username;
  const tamanhoNome = ajustarFonte(ctx, nome, 560, 60);
  const larguraNome = ctx.measureText(nome).width + 90;
  const pillY = 408;
  const pillH = 84;
  ctx.fillStyle = CAIXA;
  rr(ctx, (W - larguraNome) / 2, pillY, larguraNome, pillH, 42);
  ctx.fill();
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, (W - larguraNome) / 2, pillY, larguraNome, pillH, 42);
  ctx.stroke();
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${tamanhoNome}px Yuna`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nome, W / 2, pillY + pillH / 2 + 2);

  // Container escuro com as 3 linhas.
  const contX = 60;
  const contY = 540;
  const contW = W - 120;
  const rowH = 140;
  const gap = 20;
  const contH = 24 + 3 * rowH + 2 * gap + 24;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, contX, contY, contW, contH, 36);
  ctx.fill();
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, contX, contY, contW, contH, 36);
  ctx.stroke();

  const linhas = [
    { rotulo: 'Carteira', valor: carteira.moedas, emoji: await carregarEmoji('yuna_maleta.gif'), icone: 'carteira' },
    { rotulo: 'Banco', valor: carteira.banco, emoji: await carregarEmoji('yuna_banco.gif'), icone: 'banco' },
    { rotulo: 'Total', valor: carteira.moedas + carteira.banco, emoji: await carregarEmoji('yuna_moeda.gif'), icone: 'total' },
  ];
  const innerX = contX + 24;
  const innerW = contW - 48;
  let y = contY + 24;
  for (const linha of linhas) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    rr(ctx, innerX, y, innerW, rowH, 32);
    ctx.fill();
    // Chip roxo translúcido, só o lado esquerdo arredondado.
    ctx.fillStyle = CHIP;
    rr(ctx, innerX, y, 170, rowH, [32, 0, 0, 32]);
    ctx.fill();
    // Emoji personalizado da Yuna no chip; sem ele, o ícone desenhado.
    if (linha.emoji) {
      ctx.drawImage(linha.emoji, innerX + 30, y + 15, 110, 110);
    } else if (linha.icone === 'carteira') {
      desenharCarteira(ctx, innerX + 85, y + rowH / 2, 100);
    } else if (linha.icone === 'banco') {
      desenharBanco(ctx, innerX + 85, y + rowH / 2, 100);
    } else {
      desenharMoeda(ctx, innerX + 85, y + rowH / 2, 40);
    }
    // Textos: rótulo branco, valor dourado em destaque.
    const tx = innerX + 205;
    ctx.fillStyle = BRANCO;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 52px Yuna';
    ctx.fillText(linha.rotulo, tx, y + 60);
    const valorTexto = formatarValorSaldo(linha.valor);
    const tamanhoValor = ajustarFonte(ctx, valorTexto, innerW - 240, 48);
    ctx.fillStyle = OURO;
    ctx.font = `700 ${tamanhoValor}px Yuna`;
    ctx.fillText(valorTexto, tx, y + 116);
    y += rowH + gap;
  }

  // Rodapé discreto.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 20px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText(`Yuna Bank  •  ${formatarDataHora(Date.now())}`, W / 2, H - 26);

  return canvas.encode('png');
}

module.exports = { gerarCardSaldo, formatarValorSaldo, W, H };
