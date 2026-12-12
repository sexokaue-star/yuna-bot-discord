// Cartão de perfil em imagem PNG (1000×1080) — black premium
// (opção 3 aprovada pelo Vitor em 2026-12-11): moldura dupla fina,
// banner no topo, avatar à direita sobrepondo o banner, nome + bio,
// barra de XP branca e grade 2×2 de stats com ícones monocromáticos,
// valores brancos (nada de roxo/amarelo padrão) e marca d'água do
// corvo. SÓ DADOS REAIS — a Kurova NÃO tem Badges nem Reps, então o
// cartão nunca mostra isso: Moedas (carteira+banco), Nível + XP
// (per-server, como o /rank), Sequência do daily e Mensagens
// (per-server). Sem bio, a frase padrão é
// "Use /bio definir para alterar esta frase."
// Personalização da loja preservada: banner personalizado no topo,
// tema equipado colore fundo/brilhos/moldura/barra de XP, corFundo
// troca o fundo e o toggle "mostrar Kurova" esconde marca d'água e
// corvo do rodapé. Sem tema equipado = black puro.
// Fundo animado equipado (dados.fundoAnimado, seção Fundos animados
// da /loja): o cartão vira GIF (14 frames, loop) com o fundo se
// mexendo atrás de tudo. Precedência: o fundo animado substitui só
// a camada de fundo do corpo (brilhos/veios do tema saem; a base
// continua sendo a cor de fundo escolhida ou o fundo do tema) —
// banner (personalizado ou do tema), moldura/acento do tema, cores
// da barra/círculo, pet e marca d'água continuam por cima, iguais.
// Sem fundo equipado (ou se o GIF falhar), é o PNG de sempre.
// Pet equipado (dados.pet, botão no /pet): selo no canto inferior
// esquerdo do banner com o emoji monocromático da espécie, nome e
// nível — sobre o banner (tema ou personalizado), sem mexer no
// resto do layout. Sem pet ou desequipado, o cartão é o de sempre.
// REGRA: a fonte do canvas NÃO tem glifos de emoji — os ícones da
// grade são os PNGs monocromáticos da Kurova, com ícones desenhados
// como fallback.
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
const { formatarDataHora } = require('../systems/yunapay/recibo');
const { getTema, hexParaRgba, misturarHex, desenharVeios, desenharBannerTema } = require('../systems/loja/temas');
const {
  getFundoAnimado,
  desenharFundoAnimado,
  criarCodificadorGif,
  FRAMES_FUNDO_ANIMADO,
} = require('../systems/loja/fundosAnimados');
const {
  getBannerPronto,
  desenharBannerPronto,
  getDecoracao,
  desenharDecoracao,
} = require('../systems/loja/catalogo');

const { CINZA_TEXTO, CINZA_ESCURO, BRANCO } = CORES;

const W = 1000;
const H = 1080;
const BIO_PADRAO = 'Use /bio definir para alterar esta frase.';

const EMOJI_DIR = path.join(__dirname, '..', '..', 'assets', 'emojis');

// Carrega o PNG do emoji personalizado. Se falhar,
// devolve null e a célula usa o ícone desenhado como fallback.
async function carregarEmoji(arquivo) {
  try {
    return await loadImage(path.join(EMOJI_DIR, arquivo));
  } catch {
    return null;
  }
}

// Texto com espaçamento entre letras (rótulos da grade/barra),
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

// Rótulo espaçado que encolhe (fonte e espaçamento) até caber em
// maxW; se nem no mínimo couber, trunca com "…".
function desenharRotuloEspacado(ctx, texto, x, y, maxW) {
  let tamanho = 21;
  let espacamento = 4;
  let rotulo = String(texto).toUpperCase();
  ctx.font = `700 ${tamanho}px Kurova`;
  while (larguraEspacado(ctx, rotulo, espacamento) > maxW && tamanho > 13) {
    tamanho -= 2;
    espacamento = Math.max(1, espacamento - 1);
    ctx.font = `700 ${tamanho}px Kurova`;
  }
  if (larguraEspacado(ctx, rotulo, espacamento) > maxW) {
    while (rotulo.length > 1 && larguraEspacado(ctx, `${rotulo}…`, espacamento) > maxW) {
      rotulo = rotulo.slice(0, -1);
    }
    rotulo = `${rotulo}…`;
  }
  textoEspacado(ctx, rotulo, x, y, espacamento);
}

// Corvo (logo) com 'screen': o fundo preto do PNG some sobre o
// cartão escuro e fica só o corvo claro. Recorte central porque a
// borda do PNG não é preto puro e marcaria um retângulo.
function desenharCorvo(ctx, img, x, y, s, alpha = 1) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = alpha;
  const rec = img.width * 0.12;
  ctx.drawImage(img, rec, rec, img.width - 2 * rec, img.height - 2 * rec, x, y, s, s);
  ctx.restore();
}

// Balão de conversa desenhado (fallback do ícone de mensagens).
function desenharBalao(ctx, cx, cy, s) {
  ctx.save();
  ctx.fillStyle = '#d4d4d4';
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
      emojiArquivo: 'yuna_moeda.png',
      fallback: 'moeda',
    },
    {
      rotulo: 'Nível',
      valor: String(dados.nivel ?? 1),
      sub: `${dados.xp ?? 0} / ${dados.necessario ?? 100} XP`,
      emojiArquivo: 'yuna_estrela.png',
      fallback: 'estrela',
    },
    {
      rotulo: 'Sequência',
      valor: `${dados.sequencia ?? 0} ${dados.sequencia === 1 ? 'dia' : 'dias'}`,
      sub: 'Dias de daily',
      emojiArquivo: 'yuna_fogo.png',
      fallback: 'fogo',
    },
    {
      rotulo: 'Mensagens',
      valor: String(dados.mensagens ?? 0),
      sub: 'Neste servidor',
      emojiArquivo: 'yuna_msg.png',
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
  const padrao = tema.id === 'padrao';
  // Cor de fundo escolhida na loja: troca só o fundo do cartão —
  // brilhos, moldura, banner e barra de XP continuam os do tema.
  const corFundo = typeof dados.corFundo === 'string' && /^#[0-9a-f]{6}$/i.test(dados.corFundo)
    ? dados.corFundo
    : null;
  // Cores personalizadas da barra de XP e do círculo do avatar
  // (loja): quando escolhidas, vencem a cor do tema.
  const hexValido = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  const corBarra = hexValido(dados.corBarra);
  const corCirculo = hexValido(dados.corCirculo);
  const bio = typeof dados.bio === 'string' && dados.bio.trim() ? dados.bio.trim() : null;
  // Fundo animado equipado (id do catálogo da loja): com ele o
  // cartão é GIF; sem ele (ou id inválido), PNG estático.
  const fundoAnimado = getFundoAnimado(dados.fundoAnimado);
  // Banner pronto equipado (id comprável da loja) e decoração do
  // avatar: sem esses campos, o cartão é idêntico ao de sempre.
  const bannerPronto = getBannerPronto(dados.bannerPronto);
  const bannerProntoItem = bannerPronto && bannerPronto.id !== 'tema' ? bannerPronto : null;
  const decoracao = getDecoracao(dados.decoracao);
  const decoracaoId = decoracao && decoracao.id !== 'nenhuma' ? decoracao.id : null;

  // Assets carregados UMA vez, antes de desenhar: no GIF o cartão é
  // redesenhado a cada frame e baixar banner/avatar de novo por
  // frame seria lento e instável.
  const corvo = mostrarYuna ? await carregarImagem(YUNA_ARTE) : null;
  const banX = 64;
  const banY = 64;
  const banW = W - 128;
  const banH = 300;
  const imgBanner = (typeof dados.bannerUrl === 'string' && dados.bannerUrl)
    ? await carregarImagemComTimeout(dados.bannerUrl, 5000)
    : null;
  const bannerPersonalizado = !!(imgBanner?.width && imgBanner?.height);
  const pet = dados.pet && typeof dados.pet.nome === 'string' && dados.pet.nome.trim()
    ? dados.pet
    : null;
  const iconePet = pet
    ? await carregarEmoji(/^[a-z0-9_]+\.png$/i.test(pet.emojiArquivo ?? '') ? pet.emojiArquivo : 'yuna_pata.png')
    : null;
  let avatarURL = null;
  try {
    avatarURL = user.displayAvatarURL({ extension: 'png', size: 256 });
  } catch {
    avatarURL = null;
  }
  const avatarImg = await carregarImagemComTimeout(avatarURL);
  const pilulas = montarPilulas(dados);
  const emojisPilulas = await Promise.all(pilulas.map((p) => carregarEmoji(p.emojiArquivo)));
  pilulas.forEach((p, i) => { p.emoji = emojisPilulas[i]; });

  // Desenha o cartão inteiro no ctx. `tFundo` é o instante do fundo
  // animado (0..1); null = cartão estático (PNG de sempre).
  function desenhar(ctx, tFundo) {
    // Fundo externo preto puro; com corFundo da loja, a cor escolhida
    // é o fundo inteiro do cartão (margem inclusa), como antes.
    ctx.fillStyle = corFundo ?? '#000000';
    ctx.fillRect(0, 0, W, H);

    // Corpo do cartão com moldura dupla fina. Sem tema: gradiente
    // black; com tema: fundo do tema (ou corFundo) + brilhos dele.
    const cx0 = 28;
    const cy0 = 28;
    const cw = W - 56;
    const ch = H - 56;
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (corFundo) {
      grad.addColorStop(0, corFundo);
      grad.addColorStop(1, '#000000');
    } else if (padrao) {
      // Padrão preto todo: preto puro com respiro cinza neutro no topo.
      grad.addColorStop(0, '#0d0d0d');
      grad.addColorStop(1, '#000000');
    } else {
      grad.addColorStop(0, tema.fundo);
      grad.addColorStop(1, '#000000');
    }
    rr(ctx, cx0, cy0, cw, ch, 36);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.save();
    rr(ctx, cx0, cy0, cw, ch, 36);
    ctx.clip();
    if (fundoAnimado && tFundo !== null) {
      // Fundo animado: substitui brilhos/veios do tema nesta camada;
      // a base (cor de fundo ou fundo do tema) já foi pintada acima.
      desenharFundoAnimado(ctx, fundoAnimado.id, cx0, cy0, cw, ch, tFundo, tema);
    } else if (tema.brilho1 && !tema.brilho1.endsWith(', 0)')) {
      let brilho = ctx.createRadialGradient(W - 60, 20, 0, W - 60, 20, 560);
      brilho.addColorStop(0, tema.brilho1);
      brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = brilho;
      ctx.fillRect(cx0, cy0, cw, ch);
      brilho = ctx.createRadialGradient(40, H - 20, 0, 40, H - 20, 520);
      brilho.addColorStop(0, tema.brilho2);
      brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = brilho;
      ctx.fillRect(cx0, cy0, cw, ch);
    }
    // Veios da Obsidiana também no corpo do cartão (mockup aprovado).
    // Com fundo animado eles saem: quem se mexe é o fundo equipado.
    if (tema.veios && !(fundoAnimado && tFundo !== null)) desenharVeios(ctx, cx0, cy0, cw, ch);
    // Nuvens do tema ficam só no banner (desenharBannerTema): sobre o
    // corpo inteiro elas viram manchas escuras por cima da grade.
    // Marca d'água: corvo grande e quase invisível no canto inferior.
    if (corvo) desenharCorvo(ctx, corvo, W - 480, H - 520, 520, 0.08);
    ctx.restore();

    // Moldura dupla: externa mais visível, interna discreta. Com tema
    // equipado, a externa ganha a cor de acento dele.
    ctx.strokeStyle = padrao ? 'rgba(255, 255, 255, 0.22)' : hexParaRgba(tema.acento, 0.45);
    ctx.lineWidth = 2;
    rr(ctx, cx0, cy0, cw, ch, 36);
    ctx.stroke();
    ctx.strokeStyle = padrao ? 'rgba(255, 255, 255, 0.08)' : hexParaRgba(tema.acento, 0.18);
    rr(ctx, 44, 44, W - 88, H - 88, 28);
    ctx.stroke();

    // Banner no topo: o personalizado do usuário (quando ativo) cobre
    // a área inteira (cover, com recorte nos cantos); se ele não
    // carregar, cai para o banner desenhado do tema equipado.
    if (bannerPersonalizado) {
      ctx.save();
      rr(ctx, banX, banY, banW, banH, 28);
      ctx.clip();
      const escala = Math.max(banW / imgBanner.width, banH / imgBanner.height);
      const dw = imgBanner.width * escala;
      const dh = imgBanner.height * escala;
      ctx.drawImage(imgBanner, banX + (banW - dw) / 2, banY + (banH - dh) / 2, dw, dh);
      ctx.restore();
    }
    if (!bannerPersonalizado && bannerProntoItem) {
      // Banner pronto da loja: só quando o personalizado não
      // carregou (sem URL, removido ou imagem fora do ar).
      desenharBannerPronto(ctx, bannerProntoItem, banX, banY, banW, banH);
    }
    if (!bannerPersonalizado && !bannerProntoItem) {
      desenharBannerTema(ctx, tema, banX, banY, banW, banH);
      if (padrao) {
        // Banner padrão black não pode ser um retângulo vazio: textura
        // diagonal discreta + corvo em marca d'água (como na prévia).
        ctx.save();
        rr(ctx, banX, banY, banW, banH, 28);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.lineWidth = 2;
        for (let i = -banH; i < banW; i += 64) {
          ctx.beginPath();
          ctx.moveTo(banX + i, banY + banH);
          ctx.lineTo(banX + i + banH, banY);
          ctx.stroke();
        }
        if (corvo) desenharCorvo(ctx, corvo, banX + banW - banH * 0.95, banY - banH * 0.08, banH * 1.15, 0.16);
        ctx.restore();
      }
    }
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 2;
    rr(ctx, banX, banY, banW, banH, 28);
    ctx.stroke();

    // Pet equipado: selo no canto inferior esquerdo do banner (o
    // avatar fica à direita, sem encostar). Fundo preto translúcido
    // para ler sobre qualquer banner/tema; ícone é o PNG
    // monocromático da espécie, como os ícones da grade.
    if (pet) {
      const subPet = `${pet.especie ?? 'Pet'} • nível ${pet.nivel ?? 1}`;
      ctx.font = '700 27px Kurova';
      const wNome = ctx.measureText(pet.nome).width;
      ctx.font = '700 19px Kurova';
      const wSub = ctx.measureText(subPet).width;
      const chipH = 64;
      const chipW = Math.min(560, Math.max(220, 66 + Math.max(wNome, wSub) + 20));
      const chipX = banX + 20;
      const chipY = banY + banH - chipH - 20;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      rr(ctx, chipX, chipY, chipW, chipH, 20);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 2;
      rr(ctx, chipX, chipY, chipW, chipH, 20);
      ctx.stroke();
      if (iconePet) {
        ctx.drawImage(iconePet, chipX + 7, chipY + 6, 52, 52);
      } else {
        desenharEstrela(ctx, chipX + 34, chipY + 32, 18, '#d4d4d4');
      }
      const nomePet = caberTexto(ctx, pet.nome, chipW - 86, 27, 16);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${nomePet.tamanho}px Kurova`;
      ctx.fillText(nomePet.texto, chipX + 66, chipY + 30);
      const sub = caberTexto(ctx, subPet, chipW - 86, 19, 12);
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = `700 ${sub.tamanho}px Kurova`;
      ctx.fillText(sub.texto, chipX + 66, chipY + 54);
    }

    // Avatar do usuário em círculo sobrepondo o banner, à direita,
    // com anel branco.
    const acx = 800;
    const acy = banY + banH;
    const ar = 105;
    // Círculo do avatar: cor personalizada da loja, senão branco.
    ctx.strokeStyle = corCirculo ?? BRANCO;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(acx, acy, ar + 3, 0, Math.PI * 2);
    ctx.stroke();
    desenharAvatar(ctx, avatarImg, acx, acy, ar, user.username);
    // Decoração da loja: moldura sobre o anel do avatar.
    if (decoracaoId) desenharDecoracao(ctx, decoracaoId, acx, acy, ar, tema);

    // Nome grande à esquerda, abaixo do banner (encolhe/trunca para
    // não encostar no avatar).
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    const nome = caberTexto(ctx, user.username, 600, 64, 24);
    ctx.fillStyle = BRANCO;
    ctx.font = `700 ${nome.tamanho}px Kurova`;
    ctx.fillText(nome.texto, 64, 452);

    // Bio abaixo do nome, até 2 linhas dentro de 600px.
    ctx.font = bio ? '700 29px Kurova' : '700 26px Kurova';
    ctx.fillStyle = bio ? CINZA_TEXTO : CINZA_ESCURO;
    const linhasBio = quebrarTexto(ctx, bio ?? BIO_PADRAO, 600, 2);
    let bioY = 498;
    for (const linha of linhasBio) {
      ctx.fillText(linha, 66, bioY);
      bioY += 38;
    }

    // Banner personalizado ou tema equipado, discreto. Com bio de 1
    // linha fica à esquerda (como na prévia aprovada); com 2 linhas
    // vai para a direita, abaixo do avatar, sem encostar na bio.
    const rotuloTema = (bannerPersonalizado
      ? 'Banner personalizado'
      : bannerProntoItem
        ? `Banner: ${bannerProntoItem.nome} • Tema: ${tema.nome}`
        : `Tema: ${tema.nome}`)
      + (fundoAnimado ? ` • ${fundoAnimado.nome}` : '');
    ctx.fillStyle = CINZA_ESCURO;
    ctx.font = '700 19px Kurova';
    if (linhasBio.length <= 1) {
      desenharRotuloEspacado(ctx, rotuloTema, 66, 540, 600);
    } else {
      const texto = rotuloTema.toUpperCase();
      const w = larguraEspacado(ctx, texto, 4);
      if (w <= 600) {
        textoEspacado(ctx, texto, W - 64 - w, 540, 4);
      } else {
        // Rótulo longo (banner pronto + tema + fundo): encolhe
        // dentro dos mesmos 600px em vez de invadir a bio.
        desenharRotuloEspacado(ctx, rotuloTema, W - 64 - 600, 540, 600);
      }
    }

    // Barra de XP: nível à esquerda, XP à direita, preenchimento
    // branco no padrão e no gradiente do tema quando equipado.
    const bx = 64;
    const bw = W - 128;
    const by = 578;
    const nivel = dados.nivel ?? 1;
    const xp = dados.xp ?? 0;
    const necessario = Math.max(1, dados.necessario ?? 100);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 22px Kurova';
    textoEspacado(ctx, `NÍVEL ${nivel}`, bx, by, 5);
    ctx.textAlign = 'right';
    ctx.fillText(`${xp} / ${necessario} XP`, bx + bw, by);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    rr(ctx, bx, by + 18, bw, 16, 8);
    ctx.fill();
    const pct = Math.min(1, Math.max(0, xp / necessario));
    if (pct > 0) {
      if (corBarra) {
        // Cor personalizada da loja vence a do tema (gradiente dela
        // para uma versão mais clara).
        const gradXp = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gradXp.addColorStop(0, corBarra);
        gradXp.addColorStop(1, misturarHex(corBarra, '#ffffff', 0.35));
        ctx.fillStyle = gradXp;
      } else if (padrao) {
        ctx.fillStyle = BRANCO;
      } else {
        const gradXp = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        gradXp.addColorStop(0, tema.acento);
        gradXp.addColorStop(1, tema.acento2);
        ctx.fillStyle = gradXp;
      }
      rr(ctx, bx, by + 18, Math.max(16, bw * pct), 16, 8);
      ctx.fill();
    }

    // Grade 2×2 de stats, só dados reais: ícone monocromático,
    // rótulo espaçado, valor branco em destaque e subtítulo discreto.
    const gx = 64;
    const gy = 660;
    const gw = (bw - 20) / 2;
    const gh = 150;
    pilulas.forEach((p, i) => {
      const x = gx + (i % 2) * (gw + 20);
      const y = gy + Math.floor(i / 2) * (gh + 20);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
      rr(ctx, x, y, gw, gh, 26);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 2;
      rr(ctx, x, y, gw, gh, 26);
      ctx.stroke();
      if (p.emoji) {
        ctx.drawImage(p.emoji, x + 28, y + 28, 52, 52);
      } else if (p.fallback === 'moeda') {
        desenharMoeda(ctx, x + 54, y + 54, 24);
      } else if (p.fallback === 'estrela' || p.fallback === 'fogo') {
        desenharEstrela(ctx, x + 54, y + 54, 24, '#d4d4d4');
      } else {
        desenharBalao(ctx, x + 54, y + 54, 52);
      }
      const tx = x + 100;
      const textoMaxW = gw - 100 - 20;
      ctx.fillStyle = CINZA_TEXTO;
      desenharRotuloEspacado(ctx, p.rotulo, tx, y + 62, textoMaxW);
      const valor = caberTexto(ctx, p.valor, textoMaxW, 48, 20);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${valor.tamanho}px Kurova`;
      ctx.fillText(valor.texto, tx, y + 104);
      const sub = caberTexto(ctx, p.sub, textoMaxW, 19, 12);
      ctx.fillStyle = CINZA_ESCURO;
      ctx.font = `700 ${sub.tamanho}px Kurova`;
      ctx.fillText(sub.texto, tx, y + gh - 16);
    });

    // Rodapé: corvo discreto à esquerda, data/hora à direita.
    if (corvo) desenharCorvo(ctx, corvo, 64, H - 112, 52, 0.9);
    ctx.fillStyle = CINZA_ESCURO;
    ctx.font = '700 20px Kurova';
    ctx.textAlign = 'right';
    ctx.fillText(formatarDataHora(Date.now()), W - 64, H - 66);
  }

  // Sem fundo animado: o PNG de sempre, nas mesmas dimensões.
  if (!fundoAnimado) {
    const canvas = createCanvas(W, H);
    desenhar(canvas.getContext('2d'), null);
    return canvas.encode('png');
  }
  // Com fundo animado: GIF em loop nas dimensões do cartão
  // (1000×1080, 14 frames). Se o encoder falhar, cai para o PNG
  // estático com o primeiro frame do fundo — o /perfil nunca quebra
  // por causa do fundo.
  try {
    const codificador = criarCodificadorGif(W, H);
    for (let frame = 0; frame < FRAMES_FUNDO_ANIMADO; frame += 1) {
      const canvas = createCanvas(W, H);
      desenhar(canvas.getContext('2d'), frame / FRAMES_FUNDO_ANIMADO);
      codificador.addCanvas(canvas);
    }
    return codificador.finish();
  } catch (err) {
    console.error('[perfil] Não consegui gerar o GIF do fundo animado, usando PNG:', err.message);
    const canvas = createCanvas(W, H);
    desenhar(canvas.getContext('2d'), 0);
    return canvas.encode('png');
  }
}

module.exports = { gerarCardPerfil, montarPilulas, quebrarTexto, ajustarLinhaInline, BIO_PADRAO, W, H };
