// Cartão BANCO em PNG (estilo Canva): comprovante de saque e
// depósito. Mesmo renderer do recibo de transferência (pintarFundo,
// desenharCabecalho e formatarDataHora de recibo.js, sem duplicar),
// 1000×680, header com arte da Kurova + "BANCO" + pílula verde
// "✓ CONCLUÍDO", valor em destaque com moeda desenhada e caixa de
// saldos com Carteira e Banco lado a lado.
// O layout em texto quebrava no celular (a linha pareada de saldos
// caía em linhas separadas) — no PNG nada quebra.
// REGRA: a fonte do canvas NÃO tem glifos de emoji (🪙 💼 🏦 viram
// quadrado vazio) — carteira e banco são DESENHADOS aqui, nunca
// fillText com emoji.
const { AttachmentBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags } = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const { formatar } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');
const {
  YUNA_ARTE,
  CORES,
  rr,
  caberTexto,
  carregarImagem,
  carregarImagemComTimeout,
  desenharMoeda,
} = require('../../utils/canvasBase');
const {
  pintarFundo,
  desenharCabecalho,
  formatarDataHora,
  ehPadrao,
} = require('../yunapay/recibo');
const { getTema } = require('../loja/temas');

const { ROXO, CINZA_TEXTO, CINZA_ESCURO, BRANCO } = CORES;
const VERDE = '#22c55e';
const ROXO_CLARO = '#d4d4d4';

const W = 1000;
const H = 680;

const OPERACOES = {
  saque: {
    subtitulo: 'Saque concluído',
    rotuloValor: 'VALOR SACADO',
    sucesso: 'Saque realizado com sucesso!',
  },
  deposito: {
    subtitulo: 'Depósito concluído',
    rotuloValor: 'VALOR DEPOSITADO',
    sucesso: 'Depósito realizado com sucesso!',
  },
};

// Carteira desenhada (corpo roxo + bolso interno escuro + aba clara
// + fecho dourado), centrada em (cx, cy), largura aproximada `s`.
function desenharCarteira(ctx, cx, cy, s, mono = false) {
  const w = s;
  const h = s * 0.68;
  const x = cx - w / 2;
  const y = cy - h / 2;
  ctx.save();
  // Corpo com contorno sutil.
  ctx.fillStyle = ROXO;
  rr(ctx, x, y, w, h, Math.round(s * 0.12));
  ctx.fill();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, Math.round(s * 0.12));
  ctx.stroke();
  // Bolso interno (faixa mais escura no topo).
  ctx.fillStyle = '#404040';
  rr(ctx, x + 3, y + 3, w - 6, h * 0.3, Math.round(s * 0.06));
  ctx.fill();
  // Aba da carteira (lado direito).
  ctx.fillStyle = ROXO_CLARO;
  rr(ctx, x + w * 0.5, y + h * 0.22, w * 0.44, h * 0.52, Math.round(s * 0.07));
  ctx.fill();
  // Fecho dourado com contorno.
  ctx.beginPath();
  ctx.arc(x + w * 0.72, y + h * 0.48, Math.max(4, s * 0.08), 0, Math.PI * 2);
  ctx.fillStyle = mono ? '#d4d4d4' : CORES.OURO;
  ctx.fill();
  ctx.strokeStyle = mono ? '#737373' : '#92400e';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

// Banco desenhado (frontão triangular + 3 colunas + base), centrado
// em (cx, cy), largura aproximada `s`.
function desenharBanco(ctx, cx, cy, s, mono = false) {
  const w = s;
  const topo = cy - s * 0.5;
  const base = cy + s * 0.42;
  ctx.save();
  ctx.fillStyle = ROXO;
  // Frontão.
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, topo + s * 0.22);
  ctx.lineTo(cx, topo);
  ctx.lineTo(cx + w / 2, topo + s * 0.22);
  ctx.closePath();
  ctx.fill();
  // Colunas.
  const colW = Math.max(4, s * 0.11);
  const colH = s * 0.34;
  const colY = topo + s * 0.26;
  const espacos = [-1, 0, 1];
  for (const k of espacos) {
    ctx.fillRect(cx + k * s * 0.32 - colW / 2, colY, colW, colH);
  }
  // Base.
  ctx.fillRect(cx - w / 2, base - s * 0.08, w, s * 0.08);
  // Ponto dourado no frontão (mesmo detalhe do ícone do banco).
  ctx.beginPath();
  ctx.arc(cx, topo + s * 0.13, Math.max(3, s * 0.06), 0, Math.PI * 2);
  ctx.fillStyle = mono ? '#d4d4d4' : CORES.OURO;
  ctx.fill();
  ctx.restore();
}

// Uma coluna da caixa de saldos: ícone desenhado + rótulo + valor.
// `icone` é 'carteira' ou 'banco'. `nomeMoeda` é o nome da moeda do
// servidor (padrão "moedas"); o texto encolhe para caber em 380px.
function desenharColunaSaldo(ctx, cx, icone, rotulo, valor, topoY, nome = 'moedas', mono = false) {
  const s = 52;
  if (icone === 'carteira') desenharCarteira(ctx, cx, topoY + 26, s, mono);
  else desenharBanco(ctx, cx, topoY + 26, s, mono);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(rotulo, cx, topoY + 92);
  const valorCaber = caberTexto(ctx, `${formatar(valor)} ${nome}`, 380, 36, 16);
  ctx.fillStyle = BRANCO;
  ctx.fillText(valorCaber.texto, cx, topoY + 140);
}

// dados: { operacao: 'saque' | 'deposito', valor, carteira, banco,
//   avatarYunaURL, usuarioNome, data, tema, mostrarYuna, nomeMoeda }
// `tema`/`mostrarYuna` são da Loja (opcionais — sem eles, o cartão
// fica no visual clássico). `nomeMoeda` é o nome da moeda do servidor
// (padrão "moedas"); ele aparece no valor em destaque e nos saldos.
async function gerarCartaoBanco({ operacao, valor, carteira, banco, avatarYunaURL, usuarioNome = '', data = Date.now(), tema = null, mostrarYuna = true, nomeMoeda: nome = 'moedas' }) {
  const T = tema ?? getTema('padrao');
  const op = OPERACOES[operacao] ?? OPERACOES.saque;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  pintarFundo(ctx, W, H, T);

  const yunaImg = mostrarYuna
    ? (avatarYunaURL
      ? await carregarImagemComTimeout(avatarYunaURL)
      : await carregarImagem(YUNA_ARTE))
    : null;
  desenharCabecalho(ctx, {
    yunaImg,
    titulo: 'BANCO',
    subtitulo: op.subtitulo,
    pillTexto: '✓ CONCLUÍDO',
    pillCor: ehPadrao(T) ? '#f5f5f5' : VERDE,
    pillTextoCor: ehPadrao(T) ? '#000000' : '#06281a',
  });

  // Valor em destaque, centralizado: rótulo + moeda desenhada +
  // "+<valor>" grande + "moedas" + linha de sucesso.
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(op.rotuloValor, W / 2, 186);

  const valorTexto = `+${formatar(valor)}`;
  const valorCaber = caberTexto(ctx, valorTexto, 560, 72, 28);
  const tamanhoValor = valorCaber.tamanho;
  ctx.font = `700 ${tamanhoValor}px Kurova`;
  const larguraNumero = ctx.measureText(valorTexto).width;
  const tamanhoMoedas = Math.round(tamanhoValor * 0.55);
  ctx.font = `700 ${tamanhoMoedas}px Kurova`;
  const nomeCaber = caberTexto(ctx, ` ${nome}`, 340, tamanhoMoedas, 16);
  const textoNome = nomeCaber.texto;
  ctx.font = `700 ${nomeCaber.tamanho}px Kurova`;
  const larguraMoedas = ctx.measureText(textoNome).width;
  const larguraTotal = 52 + 14 + larguraNumero + larguraMoedas;
  let x = W / 2 - larguraTotal / 2;
  desenharMoeda(ctx, x + 26, 252, 26, ehPadrao(T));
  x += 52 + 14;
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${tamanhoValor}px Kurova`;
  ctx.textAlign = 'left';
  ctx.fillText(valorTexto, x, 274);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = `700 ${nomeCaber.tamanho}px Kurova`;
  ctx.fillText(textoNome, x + larguraNumero, 274);

  ctx.fillStyle = BRANCO;
  ctx.font = '700 26px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText(op.sucesso, W / 2, 330);

  // Caixa de saldos: Carteira e Banco lado a lado, com divisória.
  const caixaY = 378;
  const caixaH = 178;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, 48, caixaY, 904, caixaH, 24);
  ctx.fill();
  ctx.strokeStyle = T.borda;
  ctx.lineWidth = 2;
  rr(ctx, 48, caixaY, 904, caixaH, 24);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2, caixaY + 22);
  ctx.lineTo(W / 2, caixaY + caixaH - 22);
  ctx.stroke();
  desenharColunaSaldo(ctx, 48 + 904 / 4, 'carteira', 'CARTEIRA', carteira, caixaY + 14, nome, ehPadrao(T));
  desenharColunaSaldo(ctx, 48 + (904 * 3) / 4, 'banco', 'BANCO', banco, caixaY + 14, nome, ehPadrao(T));

  // Rodapé discreto: usuário + data/hora.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 20px Kurova';
  ctx.textAlign = 'center';
  const rodape = caberTexto(ctx, `${usuarioNome}  •  ${formatarDataHora(data)}`, 880, 20, 13);
  ctx.fillText(rodape.texto, W / 2, H - 26);

  return canvas.encode('png');
}

// Responde a interação (já com defer) com o cartão PNG via
// MediaGallery (Components V2, sem campo `content` — o campo legado
// quebra a edição de mensagem V2 com erro 50035). Se a geração do
// cartão falhar, usa o painel de texto atual como fallback (nunca
// deixa o usuário sem resposta). Se até a edição falhar, avisa por
// followUp efêmero — pós-defer, nunca falhar em silêncio.
// `containerFallback` é o container de texto do comando (sacar ou
// depositar). Chama o gerador pelo objeto do módulo para os testes
// poderem simular a falha (stub em gerarCartaoBanco).
async function responderCartaoBanco(interaction, { operacao, valor, carteira, banco, containerFallback, tema = null, mostrarYuna = true, nomeMoeda: nome = 'moedas' }) {
  const nomeArquivo = `kurova-bank-${operacao}-${interaction.user.id}-${Date.now()}.png`;
  let buffer = null;
  try {
    buffer = await module.exports.gerarCartaoBanco({
      operacao,
      valor,
      carteira,
      banco,
      avatarYunaURL: interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null,
      usuarioNome: interaction.user.displayName ?? interaction.user.username,
      data: Date.now(),
      tema,
      mostrarYuna,
      nomeMoeda: nome,
    });
  } catch {
    buffer = null;
  }
  const payload = buffer
    ? {
        files: [new AttachmentBuilder(buffer, { name: nomeArquivo })],
        components: [
          new MediaGalleryBuilder().addItems(
            new MediaGalleryItemBuilder().setURL(`attachment://${nomeArquivo}`),
          ),
        ],
        flags: MessageFlags.IsComponentsV2,
      }
    : { components: [containerFallback], flags: MessageFlags.IsComponentsV2 };
  try {
    await interaction.editReply(payload);
  } catch {
    await interaction.followUp({
      content: `${emojiText('status_off')} A operação foi concluída, mas não consegui mostrar o cartão. Seus saldos: carteira **${formatar(carteira)} ${nome}**, banco **${formatar(banco)} ${nome}**.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
}

module.exports = { gerarCartaoBanco, responderCartaoBanco, desenharCarteira, desenharBanco, W, H };
