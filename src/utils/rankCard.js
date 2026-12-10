// Cartão de rank em imagem PNG, estilo gamer premium: fundo quase preto,
// brilhos roxos/violetas, avatar em destaque, barra de progresso com
// gradiente e 3 caixas de estatísticas. Usa @napi-rs/canvas com a fonte
// DejaVuSans-Bold que vai no repositório (assets/fonts/).
// Se o avatar não carregar, desenha um círculo roxo com a inicial.
// Se a arte da Yuna não carregar, o cabeçalho segue só com o nome.
// Helpers de desenho em src/utils/canvasBase.js (compartilhado com o
// cartão do /leaderboard).
const { createCanvas } = require('@napi-rs/canvas');
const { formatarNumero } = require('./ranking');
const {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
} = require('./canvasBase');
const { getTema, hexParaRgba } = require('../systems/loja/temas');

const { FUNDO, CAIXA, CINZA_TEXTO, CINZA_ESCURO, BRANCO } = CORES;

const W = 1000;
const H = 780;

// perfil: { xp, nivel, totalXp, mensagens } — dados reais do levels.js.
// necessario: XP para o próximo nível. posicao: posição no ranking do
// servidor (null quando o usuário não está no ranking).
// `opts` é da Loja (opcional): { tema, mostrarYuna }. Sem ele, o cartão
// fica no visual clássico.
async function gerarCardRank(user, perfil, necessario, posicao, opts = {}) {
  const tema = opts.tema ?? getTema('padrao');
  const mostrarYuna = opts.mostrarYuna !== false;
  const ROXO = tema.acento;
  const VIOLETA = tema.acento2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Fundo + brilhos do tema.
  ctx.fillStyle = tema.fundo;
  ctx.fillRect(0, 0, W, H);
  let brilho = ctx.createRadialGradient(920, 40, 0, 920, 40, 520);
  brilho.addColorStop(0, tema.brilho1);
  brilho.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);
  brilho = ctx.createRadialGradient(60, 740, 0, 60, 740, 480);
  brilho.addColorStop(0, tema.brilho2);
  brilho.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);

  // Borda do tema.
  ctx.strokeStyle = tema.borda;
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, W - 20, H - 20, 36);
  ctx.stroke();

  // Cabeçalho: arte da Yuna + nome dela; pílula RANK à direita.
  // Sem a Yuna (toggle da loja), o cabeçalho segue só com o nome.
  const yunaImg = mostrarYuna ? await carregarImagem(YUNA_ARTE) : null;
  let marcaX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 88, 76, 32, 'Y');
    marcaX = 136;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = '700 38px Yuna';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('YUNA', marcaX, 78);
  const rotuloRank = 'RANK';
  ctx.font = '700 28px Yuna';
  const larguraRank = ctx.measureText(rotuloRank).width + 44;
  const gradPill = ctx.createLinearGradient(W - 56 - larguraRank, 0, W - 56, 0);
  gradPill.addColorStop(0, ROXO);
  gradPill.addColorStop(1, VIOLETA);
  ctx.fillStyle = gradPill;
  rr(ctx, W - 56 - larguraRank, 48, larguraRank, 56, 28);
  ctx.fill();
  ctx.fillStyle = BRANCO;
  ctx.textAlign = 'center';
  ctx.fillText(rotuloRank, W - 56 - larguraRank / 2, 78);

  // Avatar do usuário em destaque, com anel roxo.
  const acx = 175;
  const acy = 285;
  const ar = 105;
  ctx.fillStyle = hexParaRgba(tema.acento, 0.25);
  ctx.beginPath();
  ctx.arc(acx, acy, ar + 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = ROXO;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(acx, acy, ar + 6, 0, Math.PI * 2);
  ctx.stroke();
  let avatarImg = null;
  try {
    avatarImg = await carregarImagemComTimeout(user.displayAvatarURL({ extension: 'png', size: 256 }));
  } catch {
    avatarImg = null;
  }
  desenharAvatar(ctx, avatarImg, acx, acy, ar, user.username);

  // Nome + identificação, à direita do avatar.
  const tx = 320;
  const nomeTamanho = ajustarFonte(ctx, user.username, 620, 62);
  ctx.fillStyle = BRANCO;
  ctx.font = `700 ${nomeTamanho}px Yuna`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(user.username, tx, 268);
  ctx.fillStyle = CINZA_TEXTO;
  const tagTamanho = ajustarFonte(ctx, user.tag ?? user.username, 620, 30);
  ctx.font = `700 ${tagTamanho}px Yuna`;
  ctx.fillText(user.tag ?? user.username, tx, 318);

  // Nível em destaque.
  ctx.fillStyle = ROXO;
  ctx.font = '700 30px Yuna';
  ctx.fillText('NÍVEL', tx, 392);
  const larguraNivel = ctx.measureText('NÍVEL ').width;
  ctx.fillStyle = BRANCO;
  ctx.font = '700 84px Yuna';
  ctx.fillText(String(perfil.nivel), tx + larguraNivel, 398);

  // Barra de progresso.
  const progresso = Math.max(0, Math.min(1, necessario > 0 ? perfil.xp / necessario : 0));
  const pct = Math.round(progresso * 100);
  const barraX = 60;
  const barraY = 470;
  const barraW = W - 120;
  const barraH = 36;
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = '700 28px Yuna';
  ctx.textAlign = 'left';
  ctx.fillText(`XP ${formatarNumero(perfil.xp)} / ${formatarNumero(necessario)}`, barraX, barraY - 14);
  ctx.textAlign = 'right';
  ctx.fillStyle = BRANCO;
  ctx.fillText(`${pct}%`, barraX + barraW, barraY - 14);
  ctx.fillStyle = '#26262e';
  rr(ctx, barraX, barraY, barraW, barraH, 18);
  ctx.fill();
  if (progresso > 0) {
    const gradBarra = ctx.createLinearGradient(barraX, 0, barraX + barraW, 0);
    gradBarra.addColorStop(0, ROXO);
    gradBarra.addColorStop(1, VIOLETA);
    ctx.fillStyle = gradBarra;
    rr(ctx, barraX, barraY, Math.max(barraH, barraW * progresso), barraH, 18);
    ctx.fill();
  }

  // 3 caixas de estatísticas: XP total, mensagens, posição.
  const caixas = [
    { rotulo: 'XP TOTAL', valor: formatarNumero(perfil.totalXp) },
    { rotulo: 'MENSAGENS', valor: formatarNumero(perfil.mensagens) },
    { rotulo: 'POSIÇÃO', valor: posicao ? `#${posicao}` : '—' },
  ];
  const caixaW = 280;
  const caixaH = 132;
  const caixaY = 556;
  const gap = 20;
  caixas.forEach((c, i) => {
    const x = 60 + i * (caixaW + gap);
    ctx.fillStyle = CAIXA;
    rr(ctx, x, caixaY, caixaW, caixaH, 28);
    ctx.fill();
    // Filete roxo fino no topo da caixa.
    ctx.fillStyle = ROXO;
    rr(ctx, x + 6, caixaY + 5, caixaW - 12, 6, 3);
    ctx.fill();
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 26px Yuna';
    ctx.textAlign = 'center';
    ctx.fillText(c.rotulo, x + caixaW / 2, caixaY + 48);
    ctx.fillStyle = BRANCO;
    const valorTamanho = ajustarFonte(ctx, c.valor, caixaW - 40, 56);
    ctx.font = `700 ${valorTamanho}px Yuna`;
    ctx.fillText(c.valor, x + caixaW / 2, caixaY + 104);
  });

  // Rodapé.
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 24px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText('Yuna  •  ranking do servidor', W / 2, 736);

  return canvas.encode('png');
}

module.exports = { gerarCardRank };
