// Cartão de perfil em imagem PNG (1000px), no layout do print de
// referência do Vitor: banner do tema no topo, avatar em círculo
// sobrepondo o banner à direita, bio abaixo, painel com 4 pílulas
// de stats e nome em pílula. SÓ DADOS REAIS — a Yuna NÃO tem Badges
// nem Reps, então o cartão nunca mostra isso: Moedas (carteira+
// banco), Nível + XP (per-server, como o /rank), Sequência do daily
// e Mensagens (per-server). Sem bio, a frase padrão é
// "Use /bio para alterar esta frase."
// O banner e os acentos seguem o tema equipado na Loja; o toggle
// "mostrar Yuna" liga/desliga a arte da Yuna no banner.
// REGRA: a fonte do canvas NÃO tem glifos de emoji — os ícones das
// pílulas são os GIFs personalizados da Yuna (primeiro frame, como
// o /saldo já faz), com ícones desenhados como fallback.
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
  desenharEstrela,
} = require('./canvasBase');
const {
  pintarFundo,
  formatarDataHora,
} = require('../systems/yunapay/recibo');
const { getTema, hexParaRgba, desenharBannerTema } = require('../systems/loja/temas');

const { CAIXA, CINZA_TEXTO, CINZA_ESCURO, BRANCO, OURO } = CORES;

const W = 1000;
const H = 1080;
const BIO_PADRAO = 'Use /bio para alterar esta frase.';

const EMOJI_DIR = path.join(__dirname, '..', 'assets', 'emojis');

// Carrega o GIF do emoji personalizado (primeiro frame). Se falhar,
// devolve null e a pílula usa o ícone desenhado como fallback.
async function carregarEmoji(arquivo) {
  try {
    return await loadImage(path.join(EMOJI_DIR, arquivo));
  } catch {
    return null;
  }
}

// Balão de conversa desenhado (fallback do ícone de mensagens).
function desenharBalao(ctx, cx, cy, s) {
  ctx.save();
  ctx.fillStyle = '#8b5cf6';
  rr(ctx, cx - s / 2, cy - s * 0.42, s, s * 0.68, Math.round(s * 0.18));
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.18, cy + s * 0.26);
  ctx.lineTo(cx - s * 0.05, cy + s * 0.48);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Quebra o texto em até `maxLinhas` linhas que cabem em maxW
// (reticências na última linha quando não couber tudo).
function quebrarTexto(ctx, texto, maxW, maxLinhas) {
  const palavras = String(texto).split(' ');
  const linhas = [];
  let atual = '';
  let sobrou = false;
  for (const p of palavras) {
    const tentativa = atual ? `${atual} ${p}` : p;
    if (ctx.measureText(tentativa).width <= maxW) {
      atual = tentativa;
      continue;
    }
    if (!atual) {
      // Uma palavra só, maior que a linha: corta com reticências.
      let cortada = p;
      while (cortada.length > 0 && ctx.measureText(`${cortada}…`).width > maxW) {
        cortada = cortada.slice(0, -1);
      }
      linhas.push(`${cortada}…`);
      sobrou = true;
      break;
    }
    if (linhas.length + 1 >= maxLinhas) {
      sobrou = true;
      break;
    }
    linhas.push(atual);
    atual = p;
  }
  if (!sobrou && atual) linhas.push(atual);
  if (sobrou && linhas.length) {
    let ultima = linhas[linhas.length - 1].replace(/…$/, '');
    while (ultima.length > 0 && ctx.measureText(`${ultima}…`).width > maxW) {
      ultima = ultima.slice(0, -1);
    }
    linhas[linhas.length - 1] = `${ultima}…`;
  }
  return linhas.slice(0, maxLinhas);
}

// dados: { moedas, banco, nivel, xp, necessario, sequencia, mensagens,
//   bio, tema, mostrarYuna, bannerUrl }
// bannerUrl é o banner personalizado do usuário (quando ativo): se
// carregar, substitui o banner do tema; se falhar, cai para o tema.
async function gerarCardPerfil(user, dados) {
  const tema = dados.tema ?? getTema('padrao');
  const mostrarYuna = dados.mostrarYuna !== false;
  const bio = typeof dados.bio === 'string' && dados.bio.trim() ? dados.bio.trim() : null;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, tema);

  // Banner no topo: o personalizado do usuário (quando ativo) cobre
  // a área inteira (cover, com recorte nos cantos); se ele não
  // carregar, cai para o banner desenhado do tema equipado.
  const banX = 40;
  const banY = 40;
  const banW = W - 80;
  const banH = 360;
  let bannerPersonalizado = false;
  if (typeof dados.bannerUrl === 'string' && dados.bannerUrl) {
    const imgBanner = await carregarImagemComTimeout(dados.bannerUrl, 5000);
    if (imgBanner?.width && imgBanner?.height) {
      bannerPersonalizado = true;
      ctx.save();
      rr(ctx, banX, banY, banW, banH, 32);
      ctx.clip();
      const escala = Math.max(banW / imgBanner.width, banH / imgBanner.height);
      const dw = imgBanner.width * escala;
      const dh = imgBanner.height * escala;
      ctx.drawImage(imgBanner, banX + (banW - dw) / 2, banY + (banH - dh) / 2, dw, dh);
      ctx.restore();
    }
  }
  if (!bannerPersonalizado) {
    desenharBannerTema(ctx, tema, banX, banY, banW, banH);
  }
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, banX, banY, banW, banH, 32);
  ctx.stroke();

  // Arte da Yuna no banner (canto superior esquerdo), salvo quando o
  // toggle da loja está desligado. Fica no topo para não cobrir a bio.
  if (mostrarYuna) {
    const yunaImg = await carregarImagem(YUNA_ARTE);
    if (yunaImg) {
      ctx.strokeStyle = BRANCO;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(105, 105, 44, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, yunaImg, 105, 105, 40, 'Y');
    }
  }

  // Avatar do usuário em círculo sobrepondo o banner, à direita,
  // com anel branco (como no print de referência).
  const acx = 780;
  const acy = banY + banH;
  const ar = 125;
  let avatarURL = null;
  try {
    avatarURL = user.displayAvatarURL({ extension: 'png', size: 256 });
  } catch {
    avatarURL = null;
  }
  const avatarImg = await carregarImagemComTimeout(avatarURL);
  ctx.strokeStyle = BRANCO;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(acx, acy, ar + 4, 0, Math.PI * 2);
  ctx.stroke();
  desenharAvatar(ctx, avatarImg, acx, acy, ar, user.username);

  // Pílula com o nome, abaixo do avatar.
  const nome = user.username;
  const tamanhoNome = ajustarFonte(ctx, nome, 300, 52);
  const larguraNome = ctx.measureText(nome).width + 64;
  const pillY = acy + ar + 24;
  const pillH = 76;
  ctx.fillStyle = CAIXA;
  rr(ctx, acx - larguraNome / 2, pillY, larguraNome, pillH, 38);
  ctx.fill();
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, acx - larguraNome / 2, pillY, larguraNome, pillH, 38);
  ctx.stroke();
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${tamanhoNome}px Yuna`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nome, acx, pillY + pillH / 2 + 2);

  // Tema equipado, discreto, abaixo do nome.
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 24px Yuna';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(bannerPersonalizado ? 'Banner personalizado' : `Tema: ${tema.nome}`, acx, pillY + pillH + 40);

  // Bio, à esquerda, abaixo do banner.
  ctx.textAlign = 'left';
  ctx.font = bio ? '700 32px Yuna' : '700 28px Yuna';
  ctx.fillStyle = bio ? BRANCO : CINZA_TEXTO;
  const linhasBio = quebrarTexto(ctx, bio ?? BIO_PADRAO, 560, 2);
  let bioY = banY + banH + 52;
  for (const linha of linhasBio) {
    ctx.fillText(linha, 60, bioY);
    bioY += 42;
  }

  // Painel com as 4 pílulas de stats (2×2), só dados reais.
  const panX = 60;
  const panY = 660;
  const panW = 580;
  const panH = 340;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, panX, panY, panW, panH, 36);
  ctx.fill();
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, panX, panY, panW, panH, 36);
  ctx.stroke();

  const [emojiMoeda, emojiEstrela, emojiFogo, emojiMsg] = await Promise.all([
    carregarEmoji('yuna_moeda.gif'),
    carregarEmoji('yuna_estrela.gif'),
    carregarEmoji('yuna_fogo.gif'),
    carregarEmoji('yuna_msg.gif'),
  ]);
  const pilulas = [
    {
      rotulo: 'Moedas',
      valor: formatar((dados.moedas ?? 0) + (dados.banco ?? 0)),
      sub: 'carteira + banco',
      emoji: emojiMoeda,
      fallback: 'moeda',
    },
    {
      rotulo: 'Nível',
      valor: `Nv ${dados.nivel ?? 1}`,
      sub: `${dados.xp ?? 0} / ${dados.necessario ?? 100} XP`,
      emoji: emojiEstrela,
      fallback: 'estrela',
    },
    {
      rotulo: 'Sequência',
      valor: `${dados.sequencia ?? 0} ${dados.sequencia === 1 ? 'dia' : 'dias'}`,
      sub: 'de daily',
      emoji: emojiFogo,
      fallback: 'fogo',
    },
    {
      rotulo: 'Mensagens',
      valor: String(dados.mensagens ?? 0),
      sub: 'neste servidor',
      emoji: emojiMsg,
      fallback: 'balao',
    },
  ];
  const pilW = 260;
  const pilH = 140;
  const gapX = 20;
  const gapY = 20;
  const pad = 20;
  pilulas.forEach((p, i) => {
    const col = i % 2;
    const lin = Math.floor(i / 2);
    const x = panX + pad + col * (pilW + gapX);
    const y = panY + pad + lin * (pilH + gapY);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    rr(ctx, x, y, pilW, pilH, 28);
    ctx.fill();
    // Chip com o ícone, só o lado esquerdo arredondado.
    ctx.fillStyle = hexParaRgba(tema.acento, 0.22);
    rr(ctx, x, y, 92, pilH, [28, 0, 0, 28]);
    ctx.fill();
    if (p.emoji) {
      ctx.drawImage(p.emoji, x + 14, y + 38, 64, 64);
    } else if (p.fallback === 'moeda') {
      desenharMoeda(ctx, x + 46, y + pilH / 2, 26);
    } else if (p.fallback === 'estrela') {
      desenharEstrela(ctx, x + 46, y + pilH / 2, 26);
    } else if (p.fallback === 'fogo') {
      desenharEstrela(ctx, x + 46, y + pilH / 2, 26, '#f97316');
    } else {
      desenharBalao(ctx, x + 46, y + pilH / 2, 56);
    }
    const tx = x + 108;
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 24px Yuna';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(p.rotulo, tx, y + 40);
    const tamanhoValor = ajustarFonte(ctx, p.valor, pilW - 124, 44);
    ctx.fillStyle = OURO;
    ctx.font = `700 ${tamanhoValor}px Yuna`;
    ctx.fillText(p.valor, tx, y + 92);
    ctx.fillStyle = CINZA_ESCURO;
    const tamanhoSub = ajustarFonte(ctx, p.sub, pilW - 124, 20);
    ctx.font = `700 ${tamanhoSub}px Yuna`;
    ctx.fillText(p.sub, tx, y + 122);
  });

  // Rodapé discreto.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 20px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText(`Yuna  •  ${formatarDataHora(Date.now())}`, W / 2, H - 26);

  return canvas.encode('png');
}

module.exports = { gerarCardPerfil, BIO_PADRAO, W, H };
