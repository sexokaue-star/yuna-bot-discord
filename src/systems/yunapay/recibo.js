// Recibo e cartão de confirmação de transferência em PNG (premium, preto/
// cinza/roxo, mesmo padrão visual do /leaderboard e do /top —
// canvasBase + fonte Kurova). O recibo é o comprovante pós-pagamento
// (pílula verde "CONCLUÍDA"); o cartão de confirmação é o painel
// pré-pagamento (pílula âmbar "AGUARDANDO CONFIRMAÇÃO", saldos).
// Se um avatar não carregar, usa a inicial; se a arte da Kurova falhar,
// o cabeçalho segue sem ela.
const { createCanvas } = require('@napi-rs/canvas');
const { formatar } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const {
  YUNA_ARTE,
  CORES,
  rr,
  caberTexto,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
} = require('../../utils/canvasBase');
const { getVisualUsuario } = require('../loja/store');

const { ROXO, VIOLETA, FUNDO, CINZA_TEXTO, CINZA_ESCURO, BRANCO, OURO } = CORES;
const VERDE = '#22c55e';
const AMBAR = '#f59e0b';
const AMBAR_ESCURO = '#451a03';

const W = 1000;
const H = 680;
const HEADER_H = 130;

// Sem tema ou tema Padrão = preto todo (pills/moeda em branco/cinza);
// tema comprado mantém verde/âmbar/dourado de estado.
function ehPadrao(tema) {
  return !tema || tema.id === 'padrao';
}

function formatarDataHora(ts) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Recife',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ts));
}

// Fundo quase preto + brilhos + borda fina. `w`/`h` são opcionais: o
// recibo e o KUROVA BANK usam 1000×680, mas outros cartões (ex.:
// /saldo) passam as suas dimensões. `tema` é opcional (Loja da Kurova):
// sem ele, o fundo é o roxo clássico; com ele, fundo, brilhos e
// borda seguem o tema equipado. As nuvens do Céu Roxo NÃO vão no
// fundo — elas só vivem no banner do /perfil (desenharBannerTema):
// no fundo inteiro elas viram borrões por cima do conteúdo.
function pintarFundo(ctx, w = W, h = H, tema = null) {
  // Padrão: fundo totalmente preto, sem brilho e com moldura neutra
  // discreta. Tema escolhido na loja traz fundo/brilhos dele; a
  // moldura continua neutra em todos os temas.
  ctx.fillStyle = tema?.fundo ?? FUNDO;
  ctx.fillRect(0, 0, w, h);
  if (tema?.brilho1 && !tema.brilho1.endsWith(', 0)')) {
    let brilho = ctx.createRadialGradient(w - 80, 40, 0, w - 80, 40, 520);
    brilho.addColorStop(0, tema.brilho1);
    brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(0, 0, w, h);
    brilho = ctx.createRadialGradient(60, h - 40, 0, 60, h - 40, 480);
    brilho.addColorStop(0, tema.brilho2);
    brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = brilho;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.strokeStyle = tema?.borda ?? CORES.BORDA;
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, w - 20, h - 20, 36);
  ctx.stroke();
}

// Cabeçalho: arte da Kurova + título + subtítulo + pílula de
// estado à direita (cor e texto variam: verde/concluída, âmbar/
// aguardando). `titulo` é "TRANSFERÊNCIA" no recibo/cartão de confirmação
// e "BANCO" no cartão de saque/depósito (cartaoBanco.js).
function desenharCabecalho(ctx, { yunaImg, titulo = 'TRANSFERÊNCIA', subtitulo, pillTexto, pillCor, pillTextoCor }) {
  let tituloX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 74, 64, 30, 'K');
    tituloX = 120;
  }
  ctx.font = '700 26px Kurova';
  const larguraPill = ctx.measureText(pillTexto).width + 44;
  // O título encolhe para nunca invadir a pílula de estado
  // ("TRANSFERÊNCIA" + "AGUARDANDO CONFIRMAÇÃO" se sobrepunham).
  const tituloCaber = caberTexto(ctx, titulo, W - 56 - larguraPill - tituloX - 20, 40, 24);
  ctx.fillStyle = BRANCO;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(tituloCaber.texto, tituloX, 60);
  ctx.font = '700 26px Kurova';
  const sub = caberTexto(ctx, subtitulo, W - 56 - larguraPill - tituloX - 20, 24, 14);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.textAlign = 'left';
  ctx.fillText(sub.texto, tituloX, 98);
  ctx.fillStyle = pillCor;
  rr(ctx, W - 56 - larguraPill, 36, larguraPill, 54, 27);
  ctx.fill();
  ctx.fillStyle = pillTextoCor;
  ctx.textAlign = 'center';
  ctx.fillText(pillTexto, W - 56 - larguraPill / 2, 73);
}

// Bloco De → Para (esquerda): avatar + nome do remetente, seta,
// avatar + nome do destinatário. Começa em y = HEADER_H.
function desenharDePara(ctx, imgRem, nomeRem, imgDest, nomeDest) {
  let y = HEADER_H;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'left';
  ctx.fillText('DE', 56, y + 22);
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
  ctx.stroke();
  desenharAvatar(ctx, imgRem, 96, y + 64, 30, nomeRem);
  const nomeRemCaber = caberTexto(ctx, nomeRem, 500, 32, 16);
  ctx.fillStyle = BRANCO;
  ctx.fillText(nomeRemCaber.texto, 148, y + 75);

  // Seta entre os dois.
  y += 118;
  ctx.fillStyle = ROXO;
  ctx.font = '700 34px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText('↓', 96, y + 26);

  // Para: destinatário.
  y += 44;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'left';
  ctx.fillText('PARA', 56, y + 22);
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
  ctx.stroke();
  desenharAvatar(ctx, imgDest, 96, y + 64, 30, nomeDest);
  const nomeDestCaber = caberTexto(ctx, nomeDest, 780, 32, 16);
  ctx.fillStyle = BRANCO;
  ctx.fillText(nomeDestCaber.texto, 148, y + 75);
}

// Moedinha dourada da Kurova (desenhada — o glifo 🪙 não existe na
// fonte do canvas e renderizava como quadrado vazio).
// `mono: true` = moeda cinza (tema Padrão preto todo, sem dourado).
function desenharMoeda(ctx, cx, cy, r, mono = false) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = mono ? '#d4d4d4' : OURO;
  ctx.fill();
  ctx.lineWidth = Math.max(2, r * 0.12);
  ctx.strokeStyle = mono ? '#737373' : '#b45309';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = mono ? 'rgba(115, 115, 115, 0.7)' : 'rgba(180, 83, 9, 0.7)';
  ctx.lineWidth = Math.max(1.5, r * 0.08);
  ctx.stroke();
  ctx.fillStyle = mono ? '#404040' : '#92400e';
  ctx.font = `700 ${Math.round(r * 0.95)}px Kurova`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K', cx, cy + r * 0.04);
  ctx.restore();
}

// Valor em destaque à direita (rótulo + número grande + moeda).
// `rotulo` é "VALOR ENVIADO" no recibo e "VALOR" no cartão.
// `nome` é o nome da moeda do servidor (padrão "moedas").
function desenharValorDireita(ctx, { rotulo, valor, taxa = 0, nome = 'moedas', mono = false }) {
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'right';
  ctx.fillText(rotulo, 944, HEADER_H + 44);
  const valorTexto = formatar(valor);
  ctx.fillStyle = BRANCO;
  ctx.font = '700 44px Kurova';
  ctx.fillText(valorTexto, 944 - 44, HEADER_H + 96);
  desenharMoeda(ctx, 944 - 16, HEADER_H + 96 - 16, 16, mono);
  const nomeCaber = caberTexto(ctx, nome, 420, 24, 14);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.textAlign = 'right';
  ctx.fillText(nomeCaber.texto, 944, HEADER_H + 132);
  if (taxa > 0) {
    const taxaCaber = caberTexto(ctx, `Taxa: ${formatar(taxa)} ${nome}`, 420, 22, 14);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.textAlign = 'right';
    ctx.fillText(taxaCaber.texto, 944, HEADER_H + 168);
  }
}

// Caixa de detalhes (rótulo à esquerda, valor à direita).
function desenharCaixaDetalhes(ctx, caixaY, detalhes) {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, 48, caixaY, 904, 150, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 2;
  rr(ctx, 48, caixaY, 904, 150, 24);
  ctx.stroke();
  detalhes.forEach(([rotuloLinha, valorLinha], i) => {
    const ly = caixaY + 36 + i * 34;
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 22px Kurova';
    ctx.textAlign = 'left';
    ctx.fillText(rotuloLinha, 76, ly);
    const larguraRotulo = ctx.measureText(rotuloLinha).width;
    const valorCaber = caberTexto(ctx, String(valorLinha), 924 - 76 - larguraRotulo - 28, 22, 13);
    ctx.fillStyle = BRANCO;
    ctx.textAlign = 'right';
    ctx.fillText(valorCaber.texto, 924, ly);
  });
}

// dados: { guildNome, avatarYunaURL,
//   remetente: { nome, avatarURL }, destinatario: { nome, avatarURL },
//   valor, taxa, descricao, data, id, tema, mostrarYuna, nomeMoeda }
// `tema`/`mostrarYuna` são da Loja (opcionais — sem eles, o recibo
// fica no visual clássico). Sem a arte da Kurova, o cabeçalho segue
// só com o título. `nomeMoeda` é o nome da moeda do servidor.
async function gerarRecibo({ guildNome, avatarYunaURL, remetente, destinatario, valor, taxa = 0, descricao = '', data, id, tema = null, mostrarYuna = true, nomeMoeda: nome = 'moedas' }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, tema);

  const yunaImg = mostrarYuna
    ? (avatarYunaURL
      ? await carregarImagemComTimeout(avatarYunaURL)
      : await carregarImagem(YUNA_ARTE))
    : null;
  desenharCabecalho(ctx, {
    yunaImg,
    subtitulo: 'Comprovante de transferência',
    pillTexto: '✓ CONCLUÍDA',
    pillCor: ehPadrao(tema) ? '#f5f5f5' : VERDE,
    pillTextoCor: ehPadrao(tema) ? '#000000' : '#06281a',
  });

  // Avatares em paralelo (falha vira inicial).
  const [imgRem, imgDest] = await Promise.all([
    carregarImagemComTimeout(remetente.avatarURL),
    carregarImagemComTimeout(destinatario.avatarURL),
  ]);
  desenharDePara(ctx, imgRem, remetente.nome, imgDest, destinatario.nome);
  desenharValorDireita(ctx, { rotulo: 'VALOR ENVIADO', valor, taxa, nome, mono: ehPadrao(tema) });

  // Caixa de detalhes.
  const detalhes = [
    ['ID da transação', id],
    ['Data e hora', formatarDataHora(data)],
    ['Servidor', guildNome],
  ];
  if (descricao) detalhes.push(['Descrição', descricao]);
  desenharCaixaDetalhes(ctx, HEADER_H + 300, detalhes);

  // Rodapé.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText(`Comprovante  •  ${id}`, W / 2, H - 26);

  return canvas.encode('png');
}

// Cartão de confirmação (pré-pagamento): mesmo padrão visual do
// recibo, mas com pílula âmbar "AGUARDANDO CONFIRMAÇÃO", valor em
// destaque, caixa com os saldos e rodapé com a expiração + ID.
// dados: { guildNome, avatarYunaURL,
//   remetente: { nome, avatarURL }, destinatario: { nome, avatarURL },
//   valor, taxa, saldoAntes, saldoDepois, id, expiraMinutos, tema, mostrarYuna, nomeMoeda }
async function gerarCartaoConfirmacao({ avatarYunaURL, remetente, destinatario, valor, taxa = 0, saldoAntes, saldoDepois, id, expiraMinutos = 5, tema = null, mostrarYuna = true, nomeMoeda: nome = 'moedas' }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, tema);

  const yunaImg = mostrarYuna
    ? (avatarYunaURL
      ? await carregarImagemComTimeout(avatarYunaURL)
      : await carregarImagem(YUNA_ARTE))
    : null;
  desenharCabecalho(ctx, {
    yunaImg,
    subtitulo: 'Confirme a transferência',
    pillTexto: 'AGUARDANDO CONFIRMAÇÃO',
    pillCor: ehPadrao(tema) ? '#d4d4d4' : AMBAR,
    pillTextoCor: ehPadrao(tema) ? '#000000' : AMBAR_ESCURO,
  });

  // Avatares em paralelo (falha vira inicial).
  const [imgRem, imgDest] = await Promise.all([
    carregarImagemComTimeout(remetente.avatarURL),
    carregarImagemComTimeout(destinatario.avatarURL),
  ]);
  desenharDePara(ctx, imgRem, remetente.nome, imgDest, destinatario.nome);
  desenharValorDireita(ctx, { rotulo: 'VALOR', valor, taxa: 0, nome, mono: ehPadrao(tema) });

  // Caixa de saldos (taxa só aparece se for maior que zero).
  const detalhes = [
    ['Saldo anterior', `${formatar(saldoAntes)} ${nome}`],
  ];
  if (taxa > 0) detalhes.push(['Taxa', `${formatar(taxa)} ${nome}`]);
  detalhes.push(['Saldo após o envio', `${formatar(saldoDepois)} ${nome}`]);
  desenharCaixaDetalhes(ctx, HEADER_H + 300, detalhes);

  // Rodapé: expiração + ID da transação.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText(`Só você pode confirmar ou cancelar  •  Expira em ${expiraMinutos} minutos`, W / 2, H - 54);
  ctx.fillText(`ID  •  ${id}`, W / 2, H - 24);

  return canvas.encode('png');
}

// Resolve nomes/avatares (cache → membro → usuário, como o /top) e
// gera o recibo da transação.
async function montarRecibo(client, guild, transacao) {
  async function resolver(userId) {
    let nome = userId;
    let avatarURL = null;
    try {
      const membro = guild.members.cache.get(userId)
        ?? await guild.members.fetch(userId).catch(() => null);
      if (membro) {
        nome = membro.displayName ?? membro.user.username;
        avatarURL = membro.user.displayAvatarURL({ size: 128 });
      } else {
        const user = await client.users.fetch(userId).catch(() => null);
        if (user) {
          nome = user.username;
          avatarURL = user.displayAvatarURL({ size: 128 });
        }
      }
    } catch {
      // Sem nome/avatar: segue só com o ID.
    }
    return { nome, avatarURL };
  }
  const [remetente, destinatario] = await Promise.all([
    resolver(transacao.remetenteId),
    resolver(transacao.destinatarioId),
  ]);
  let avatarYunaURL = null;
  try {
    avatarYunaURL = client.user.displayAvatarURL({ size: 128 });
  } catch {
    avatarYunaURL = null;
  }
  // O recibo é do remetente: fundo e Kurova seguem o tema dele.
  const visual = getVisualUsuario(transacao.remetenteId);
  const buffer = await gerarRecibo({
    guildNome: guild.name,
    avatarYunaURL,
    remetente,
    destinatario,
    valor: transacao.valor,
    taxa: transacao.taxa ?? 0,
    descricao: transacao.descricao ?? '',
    data: transacao.data,
    id: transacao.id,
    tema: visual.tema,
    mostrarYuna: visual.mostrarYuna,
    nomeMoeda: nomeMoeda(transacao.guildId),
  });
  return { buffer, transacao };
}

module.exports = {
  gerarRecibo,
  montarRecibo,
  gerarCartaoConfirmacao,
  // Helpers reutilizados pelo cartão BANCO (cartaoBanco.js) —
  // mesmo renderer, sem duplicar o fundo/cabeçalho/caixa.
  pintarFundo,
  desenharCabecalho,
  ehPadrao,
  desenharCaixaDetalhes,
  formatarDataHora,
};
