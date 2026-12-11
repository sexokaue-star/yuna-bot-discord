// Cartão de perfil em imagem PNG (1000px), no layout do print de
// referência do Vitor: banner do tema no topo, avatar em círculo
// sobrepondo o banner à direita, bio abaixo, painel com 4 pílulas
// de stats e nome em pílula. SÓ DADOS REAIS — a Kurova NÃO tem Badges
// nem Reps, então o cartão nunca mostra isso: Moedas (carteira+
// banco), Nível + XP (per-server, como o /rank), Sequência do daily
// e Mensagens (per-server). Sem bio, a frase padrão é
// "Use /bio definir para alterar esta frase."
// O banner e os acentos seguem o tema equipado na Loja; o toggle
// "mostrar Kurova" liga/desliga a arte da Kurova no banner.
// REGRA: a fonte do canvas NÃO tem glifos de emoji — os ícones das
// pílulas são os GIFs personalizados da Kurova (primeiro frame, como
// o /saldo já faz), com ícones desenhados como fallback.
const path = require('node:path');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { formatar } = require('../database/economy');
const {
  YUNA_ARTE,
  CORES,
  rr,
  caberTexto,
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
const BIO_PADRAO = 'Use /bio definir para alterar esta frase.';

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
  ctx.fillStyle = '#d4d4d8';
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
      // `atual` é a última linha permitida: ela entra (truncada com
      // "…" se precisar) em vez de ser descartada — antes, a segunda
      // linha da bio se perdia e só a primeira aparecia com "…".
      let ultima = atual;
      while (ultima.length > 0 && ctx.measureText(`${ultima}…`).width > maxW) {
        ultima = ultima.slice(0, -1);
      }
      linhas.push(`${ultima}…`);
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

// Textos das 4 pílulas de stats, só dados reais. Textos formais e
// consistentes com o embed de fallback do /perfil: rótulos com
// inicial maiúscula, sem abreviação ("Nv" virou só o número, o
// rótulo já diz "Nível") e subtítulos completos ("Carteira + Banco",
// "Dias de daily", "Neste servidor"). Exportada para os testes
// conferirem a redação e o tamanho de cada texto.
// O rótulo da pílula de moedas é o nome da moeda do servidor
// (dados.nomeMoeda, padrão "Moedas"): nome longo encolhe/trunca
// pelo ajustarLinhaInline na hora de desenhar, sem estourar a pílula.
function montarPilulas(dados) {
  const nome = dados.nomeMoeda ?? 'Moedas';
  return [
    {
      // Rótulo com inicial maiúscula (como os outros rótulos): só a
      // caixa da primeira letra muda, o nome em si vai como está.
      rotulo: nome.charAt(0).toUpperCase() + nome.slice(1),
      valor: formatar((dados.moedas ?? 0) + (dados.banco ?? 0)),
      sub: 'Carteira + Banco',
      emojiArquivo: 'yuna_moeda.gif',
      fallback: 'moeda',
    },
    {
      rotulo: 'Nível',
      valor: String(dados.nivel ?? 1),
      sub: `${dados.xp ?? 0} / ${dados.necessario ?? 100} XP`,
      emojiArquivo: 'yuna_estrela.gif',
      fallback: 'estrela',
    },
    {
      rotulo: 'Sequência',
      valor: `${dados.sequencia ?? 0} ${dados.sequencia === 1 ? 'dia' : 'dias'}`,
      sub: 'Dias de daily',
      emojiArquivo: 'yuna_fogo.gif',
      fallback: 'fogo',
    },
    {
      rotulo: 'Mensagens',
      valor: String(dados.mensagens ?? 0),
      sub: 'Neste servidor',
      emojiArquivo: 'yuna_msg.gif',
      fallback: 'balao',
    },
  ];
}

// Ajusta rótulo + valor para caberem na MESMA linha (inline) dentro
// de maxW: encolhe o valor primeiro (40→22), depois o rótulo
// (24→16); se ainda não couber, trunca o valor com "…". Devolve
// { rotulo, valor, tamanhoRotulo, tamanhoValor }. Exportada para os
// testes conferirem a linha inline nos piores casos.
function ajustarLinhaInline(ctx, rotulo, valor, maxW) {
  const GAP = 10;
  let tR = 24;
  let tV = 40;
  let v = String(valor);
  const largura = (val) => {
    ctx.font = `700 ${tR}px Kurova`;
    const wR = ctx.measureText(rotulo).width;
    ctx.font = `700 ${tV}px Kurova`;
    return wR + GAP + ctx.measureText(val).width;
  };
  while (largura(v) > maxW && tV > 22) tV -= 2;
  while (largura(v) > maxW && tR > 16) tR -= 2;
  let r = String(rotulo);
  if (largura(v) > maxW) {
    // O valor é o dado: quem trunca é o rótulo (ex.: nome de moeda
    // longo), nunca o número.
    const larguraCom = (rot) => {
      ctx.font = `700 ${tR}px Kurova`;
      const wR = ctx.measureText(rot).width;
      ctx.font = `700 ${tV}px Kurova`;
      return wR + GAP + ctx.measureText(v).width;
    };
    while (r.length > 0 && larguraCom(`${r}…`) > maxW) r = r.slice(0, -1);
    r = `${r}…`;
    // Último recurso (valor absurdo que sozinho não cabe): trunca o
    // valor também, para a linha nunca estourar a pílula.
    if (larguraCom(r) > maxW) {
      while (v.length > 1 && larguraCom(r) > maxW) {
        v = `${v.slice(0, -2)}…`;
      }
    }
  }
  return { rotulo: r, valor: v, tamanhoRotulo: tR, tamanhoValor: tV };
}

// bannerUrl é o banner personalizado do usuário (quando ativo): se
// carregar, substitui o banner do tema; se falhar, cai para o tema.
async function gerarCardPerfil(user, dados) {
  const tema = dados.tema ?? getTema('padrao');
  const mostrarYuna = dados.mostrarYuna !== false;
  // Cor de fundo escolhida na loja (só o fundo do cartão, abaixo
  // do banner): quando definida, só o `fundo` do tema muda — os
  // brilhos, a borda, os acentos, o banner e as pílulas continuam
  // os do tema equipado. null = fundo do tema (comportamento atual).
  const corFundo = typeof dados.corFundo === 'string' && /^#[0-9a-f]{6}$/i.test(dados.corFundo)
    ? dados.corFundo
    : null;
  const temaEfetivo = corFundo ? { ...tema, fundo: corFundo } : tema;
  const bio = typeof dados.bio === 'string' && dados.bio.trim() ? dados.bio.trim() : null;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, temaEfetivo);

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

  // Arte da Kurova no banner (canto superior esquerdo), salvo quando o
  // toggle da loja está desligado. Fica no topo para não cobrir a bio.
  if (mostrarYuna) {
    const yunaImg = await carregarImagem(YUNA_ARTE);
    if (yunaImg) {
      ctx.strokeStyle = BRANCO;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(105, 105, 44, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, yunaImg, 105, 105, 40, 'K');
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

  // Pílula com o nome, abaixo do avatar. O nome é ajustado (fonte
  // menor e, se precisar, truncado com "…") para caber em 300px:
  // a pílula tem no máximo 364px e nunca sai da borda do cartão.
  const nome = caberTexto(ctx, user.username, 300, 52, 20);
  const larguraNome = ctx.measureText(nome.texto).width + 64;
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
  ctx.font = `700 ${nome.tamanho}px Kurova`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nome.texto, acx, pillY + pillH / 2 + 2);

  // Tema equipado, discreto, abaixo do nome. Baseline 30px abaixo
  // da pílula (e o painel desce para y=670) para o texto não
  // encostar na borda do painel de stats.
  const rotuloTema = caberTexto(
    ctx,
    bannerPersonalizado ? 'Banner personalizado' : `Tema: ${tema.nome}`,
    340, 24, 16,
  );
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = `700 ${rotuloTema.tamanho}px Kurova`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(rotuloTema.texto, acx, pillY + pillH + 30);

  // Bio, à esquerda, abaixo do banner.
  ctx.textAlign = 'left';
  ctx.font = bio ? '700 32px Kurova' : '700 28px Kurova';
  ctx.fillStyle = bio ? BRANCO : CINZA_TEXTO;
  const linhasBio = quebrarTexto(ctx, bio ?? BIO_PADRAO, 560, 2);
  let bioY = banY + banH + 52;
  for (const linha of linhasBio) {
    ctx.fillText(linha, 60, bioY);
    bioY += 42;
  }

  // Painel com as 4 pílulas de stats (2×2), só dados reais. O painel
  // ocupa a largura do cartão (60–940) para rótulo + valor caberem
  // na mesma linha (inline) com o valor em destaque.
  const panX = 60;
  const panY = 670;
  const panW = 880;
  const panH = 340;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, panX, panY, panW, panH, 36);
  ctx.fill();
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 2;
  rr(ctx, panX, panY, panW, panH, 36);
  ctx.stroke();

  const pilulas = montarPilulas(dados);
  const emojis = await Promise.all(pilulas.map((p) => carregarEmoji(p.emojiArquivo)));
  pilulas.forEach((p, i) => { p.emoji = emojis[i]; });
  const pilH = 140;
  const gapX = 20;
  const gapY = 20;
  const pad = 20;
  const pilW = (panW - pad * 2 - gapX) / 2;
  pilulas.forEach((p, i) => {
    const col = i % 2;
    const lin = Math.floor(i / 2);
    const x = panX + pad + col * (pilW + gapX);
    const y = panY + pad + lin * (pilH + gapY);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    rr(ctx, x, y, pilW, pilH, 28);
    ctx.fill();
    // Chip com o ícone, só o lado esquerdo arredondado. O chip é
    // mais estreito (84px) para o texto ter 152px de largura com
    // 12px de margem interna até a borda da pílula.
    ctx.fillStyle = hexParaRgba(tema.acento, 0.22);
    rr(ctx, x, y, 84, pilH, [28, 0, 0, 28]);
    ctx.fill();
    if (p.emoji) {
      ctx.drawImage(p.emoji, x + 12, y + 40, 60, 60);
    } else if (p.fallback === 'moeda') {
      desenharMoeda(ctx, x + 42, y + pilH / 2, 26);
    } else if (p.fallback === 'estrela') {
      desenharEstrela(ctx, x + 42, y + pilH / 2, 26);
    } else if (p.fallback === 'fogo') {
      desenharEstrela(ctx, x + 42, y + pilH / 2, 26, '#f97316');
    } else {
      desenharBalao(ctx, x + 42, y + pilH / 2, 56);
    }
    // Linha inline: rótulo + valor na mesma linha, com o valor em
    // destaque na mesma baseline. O subtítulo fica abaixo. Tudo
    // passa por ajuste de medida para caber dentro da pílula com
    // 12px de margem interna até a borda.
    const tx = x + 96;
    const textoMaxW = pilW - 96 - 12;
    const linha = ajustarLinhaInline(ctx, p.rotulo, p.valor, textoMaxW);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = `700 ${linha.tamanhoRotulo}px Kurova`;
    ctx.fillText(linha.rotulo, tx, y + 64);
    const wRotulo = ctx.measureText(linha.rotulo).width;
    ctx.fillStyle = OURO;
    ctx.font = `700 ${linha.tamanhoValor}px Kurova`;
    ctx.fillText(linha.valor, tx + wRotulo + 10, y + 64);
    const sub = caberTexto(ctx, p.sub, textoMaxW, 20, 12);
    ctx.fillStyle = CINZA_ESCURO;
    ctx.font = `700 ${sub.tamanho}px Kurova`;
    ctx.fillText(sub.texto, tx, y + 118);
  });

  // Rodapé discreto.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText(formatarDataHora(Date.now()), W / 2, H - 26);

  return canvas.encode('png');
}

module.exports = { gerarCardPerfil, montarPilulas, quebrarTexto, ajustarLinhaInline, BIO_PADRAO, W, H };
