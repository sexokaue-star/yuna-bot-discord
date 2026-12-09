// Recibo da transferência em PNG (Yuna Pay): comprovante premium com
// logo, ID único, remetente e destinatário (nome + avatar), valor,
// data/hora, status e servidor. Preto/cinza/roxo, mesmo padrão visual
// do /leaderboard e do /top (canvasBase + fonte Yuna).
// Se um avatar não carregar, usa a inicial; se a arte da Yuna falhar,
// o cabeçalho segue sem ela.
const { createCanvas } = require('@napi-rs/canvas');
const { formatar } = require('../../database/economy');
const {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
} = require('../../utils/canvasBase');

const { ROXO, VIOLETA, FUNDO, CINZA_TEXTO, CINZA_ESCURO, BRANCO } = CORES;
const VERDE = '#22c55e';

const W = 1000;
const H = 680;
const HEADER_H = 130;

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

// dados: { guildNome, avatarYunaURL,
//   remetente: { nome, avatarURL }, destinatario: { nome, avatarURL },
//   valor, taxa, descricao, data, id }
async function gerarRecibo({ guildNome, avatarYunaURL, remetente, destinatario, valor, taxa = 0, descricao = '', data, id }) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Fundo quase preto + brilhos roxos discretos.
  ctx.fillStyle = FUNDO;
  ctx.fillRect(0, 0, W, H);
  let brilho = ctx.createRadialGradient(920, 40, 0, 920, 40, 520);
  brilho.addColorStop(0, 'rgba(139, 92, 246, 0.30)');
  brilho.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);
  brilho = ctx.createRadialGradient(60, H - 40, 0, 60, H - 40, 480);
  brilho.addColorStop(0, 'rgba(124, 58, 237, 0.22)');
  brilho.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);

  // Borda roxa fina.
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.45)';
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, W - 20, H - 20, 36);
  ctx.stroke();

  // Cabeçalho: arte da Yuna + "YUNA PAY"; pílula CONCLUÍDA à direita.
  const yunaImg = avatarYunaURL
    ? await carregarImagemComTimeout(avatarYunaURL)
    : await carregarImagem(YUNA_ARTE);
  let tituloX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 74, 64, 30, 'Y');
    tituloX = 120;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = '700 40px Yuna';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('YUNA PAY', tituloX, 60);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 24px Yuna';
  ctx.fillText('Comprovante de transferência', tituloX, 98);
  const rotulo = '✓ CONCLUÍDA';
  ctx.font = '700 26px Yuna';
  const larguraPill = ctx.measureText(rotulo).width + 44;
  ctx.fillStyle = VERDE;
  rr(ctx, W - 56 - larguraPill, 36, larguraPill, 54, 27);
  ctx.fill();
  ctx.fillStyle = '#06281a';
  ctx.textAlign = 'center';
  ctx.fillText(rotulo, W - 56 - larguraPill / 2, 73);

  // Avatares em paralelo (falha vira inicial).
  const [imgRem, imgDest] = await Promise.all([
    carregarImagemComTimeout(remetente.avatarURL),
    carregarImagemComTimeout(destinatario.avatarURL),
  ]);

  // De: remetente.
  let y = HEADER_H;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Yuna';
  ctx.textAlign = 'left';
  ctx.fillText('DE', 56, y + 22);
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
  ctx.stroke();
  desenharAvatar(ctx, imgRem, 96, y + 64, 30, remetente.nome);
  const nomeRemTamanho = ajustarFonte(ctx, remetente.nome, 620, 32);
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${nomeRemTamanho}px Yuna`;
  ctx.fillText(remetente.nome, 148, y + 75);

  // Seta entre os dois.
  y += 118;
  ctx.fillStyle = ROXO;
  ctx.font = '700 34px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText('↓', 96, y + 26);

  // Para: destinatário.
  y += 44;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Yuna';
  ctx.textAlign = 'left';
  ctx.fillText('PARA', 56, y + 22);
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(96, y + 64, 34, 0, Math.PI * 2);
  ctx.stroke();
  desenharAvatar(ctx, imgDest, 96, y + 64, 30, destinatario.nome);
  const nomeDestTamanho = ajustarFonte(ctx, destinatario.nome, 620, 32);
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${nomeDestTamanho}px Yuna`;
  ctx.fillText(destinatario.nome, 148, y + 75);

  // Valor em destaque (direita, alinhado com as duas linhas).
  const valorTexto = `${formatar(valor)} 🪙`;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 20px Yuna';
  ctx.textAlign = 'right';
  ctx.fillText('VALOR ENVIADO', 944, HEADER_H + 44);
  ctx.fillStyle = BRANCO;
  ctx.font = '700 44px Yuna';
  ctx.fillText(valorTexto, 944, HEADER_H + 96);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 24px Yuna';
  ctx.fillText('moedas', 944, HEADER_H + 132);
  if (taxa > 0) {
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 22px Yuna';
    ctx.fillText(`Taxa: ${formatar(taxa)} moedas`, 944, HEADER_H + 168);
  }

  // Caixa de detalhes.
  const caixaY = HEADER_H + 300;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  rr(ctx, 48, caixaY, 904, 150, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.35)';
  ctx.lineWidth = 2;
  rr(ctx, 48, caixaY, 904, 150, 24);
  ctx.stroke();
  const detalhes = [
    ['ID da transação', id],
    ['Data e hora', formatarDataHora(data)],
    ['Servidor', guildNome],
  ];
  if (descricao) detalhes.push(['Descrição', descricao]);
  detalhes.forEach(([rotuloLinha, valorLinha], i) => {
    const ly = caixaY + 36 + i * 34;
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 22px Yuna';
    ctx.textAlign = 'left';
    ctx.fillText(rotuloLinha, 76, ly);
    const textoValor = String(valorLinha);
    const tamanhoValor = ajustarFonte(ctx, textoValor, 560, 22);
    ctx.fillStyle = BRANCO;
    ctx.font = `700 ${tamanhoValor}px Yuna`;
    ctx.textAlign = 'right';
    ctx.fillText(textoValor, 924, ly);
  });

  // Rodapé.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText(`Yuna Pay  •  ${id}`, W / 2, H - 26);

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
  });
  return { buffer, transacao };
}

module.exports = { gerarRecibo, montarRecibo };
