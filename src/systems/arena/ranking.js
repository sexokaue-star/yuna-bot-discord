// Ranking competitivo da Yuna Arena + cards PNG.
// - rankingArena: ordena por pontos (vitória = 3, empate = 1), depois
//   vitórias, depois taxa de acertos. Só quem jogou e é membro do
//   servidor aparece.
// - Card do ranking: mesmo estilo gamer do /leaderboard (fundo
//   preto/roxo, pódio ouro/prata/bronze, 10 por página).
// - Card do resultado: o placar do duelo com os dois jogadores,
//   vencedor em destaque e XP ganho.
// Os avatares são os reais; se um não carregar, usa a inicial; se a
// arte da Yuna falhar, o cabeçalho segue sem ela.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const { formatarNumero, paginaRanking, POR_PAGINA } = require('../../utils/ranking');
const { emojiOption } = require('../../utils/emojis');
const store = require('./store');
const {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
  desenharEstrela,
} = require('../../utils/canvasBase');

const { ROXO, VIOLETA, FUNDO, CINZA_TEXTO, CINZA_ESCURO, BRANCO, OURO, PRATA, BRONZE } = CORES;

const W = 1000;
const HEADER_H = 132;
const PODIUM_H = 108;
const ROW_H = 68;
const FOOTER_H = 56;

const MEDALHAS = [
  { cor: OURO, fundo: 'rgba(251, 191, 36, 0.12)', borda: 'rgba(251, 191, 36, 0.45)' },
  { cor: PRATA, fundo: 'rgba(209, 213, 219, 0.10)', borda: 'rgba(209, 213, 219, 0.45)' },
  { cor: BRONZE, fundo: 'rgba(217, 119, 6, 0.12)', borda: 'rgba(217, 119, 6, 0.45)' },
];

function botoesArenaRanking(pagina, totalPaginas) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_arena_rank_pag:${pagina - 1}`)
      .setLabel('Anterior')
      .setEmoji(emojiOption('seta_esq'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_arena_rank_atualizar:${pagina}`)
      .setLabel('Atualizar')
      .setEmoji(emojiOption('atualizar'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_arena_rank_pag:${pagina + 1}`)
      .setLabel('Próximo')
      .setEmoji(emojiOption('seta_dir'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

function taxaAcertos(perfil) {
  if (!perfil.totalPerguntas) return 0;
  return Math.round((perfil.acertos / perfil.totalPerguntas) * 100);
}

// Ranking do servidor, só com quem jogou e é membro dele.
function rankingArena(guildId, idsMembros) {
  const membros = new Set(idsMembros);
  const guilda = store.getGuilda(guildId);
  return Object.entries(guilda.usuarios)
    .filter(([, p]) => p.partidas > 0)
    .map(([userId, p]) => ({ userId, ...p, taxa: taxaAcertos(p) }))
    .sort((a, b) => b.pontos - a.pontos || b.vitorias - a.vitorias || b.taxa - a.taxa)
    .filter((p) => membros.has(p.userId));
}

function posicaoDoUsuario(guildId, userId, idsMembros) {
  const lista = rankingArena(guildId, idsMembros);
  const idx = lista.findIndex((p) => p.userId === userId);
  return idx === -1 ? null : idx + 1;
}

function fundoBase(ctx, H) {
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
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.45)';
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, W - 20, H - 20, 36);
  ctx.stroke();
}

async function cabecalho(ctx, yunaImg, titulo, subtitulo) {
  let tituloX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 74, 66, 30, 'Y');
    tituloX = 120;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = '700 40px Yuna';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(titulo, tituloX, 62);
  const subTamanho = ajustarFonte(ctx, subtitulo, 620, 24);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = `700 ${subTamanho}px Yuna`;
  ctx.fillText(subtitulo, tituloX, 100);
  const rotulo = 'TOP 10';
  ctx.font = '700 28px Yuna';
  const larguraPill = ctx.measureText(rotulo).width + 44;
  const gradPill = ctx.createLinearGradient(W - 56 - larguraPill, 0, W - 56, 0);
  gradPill.addColorStop(0, ROXO);
  gradPill.addColorStop(1, VIOLETA);
  ctx.fillStyle = gradPill;
  rr(ctx, W - 56 - larguraPill, 38, larguraPill, 56, 28);
  ctx.fill();
  ctx.fillStyle = BRANCO;
  ctx.textAlign = 'center';
  ctx.fillText(rotulo, W - 56 - larguraPill / 2, 76);
}

// linhas: [{ posicao, nome, avatarURL, vitorias, derrotas, pontos, taxa }]
async function gerarImagemRankingArena({ guildNome, avatarYunaURL, linhas, pagina, totalPaginas, total }) {
  const n = linhas.length;
  const nPodio = Math.min(n, 3);
  const nCompacto = Math.max(0, n - 3);
  const H = n === 0
    ? HEADER_H + 140 + FOOTER_H
    : HEADER_H + nPodio * PODIUM_H + nCompacto * ROW_H + FOOTER_H;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  fundoBase(ctx, H);

  const yunaImg = avatarYunaURL
    ? await carregarImagemComTimeout(avatarYunaURL)
    : await carregarImagem(YUNA_ARTE);
  await cabecalho(ctx, yunaImg, 'ARENA DA YUNA', `${guildNome}  •  Top 10 por pontos`);

  if (n === 0) {
    ctx.fillStyle = BRANCO;
    ctx.font = '700 30px Yuna';
    ctx.textAlign = 'center';
    ctx.fillText('Ninguém jogou na Arena ainda.', W / 2, HEADER_H + 64);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 24px Yuna';
    ctx.fillText('Use o /apostar e desafie alguém!', W / 2, HEADER_H + 104);
  } else {
    const imgs = await Promise.all(linhas.map((l) => carregarImagemComTimeout(l.avatarURL)));

    for (let i = 0; i < nPodio; i++) {
      const l = linhas[i];
      const m = MEDALHAS[l.posicao - 1] ?? MEDALHAS[2];
      const y = HEADER_H + i * PODIUM_H;
      ctx.fillStyle = m.fundo;
      rr(ctx, 48, y + 8, 904, 92, 24);
      ctx.fill();
      ctx.strokeStyle = m.borda;
      ctx.lineWidth = 2;
      rr(ctx, 48, y + 8, 904, 92, 24);
      ctx.stroke();
      ctx.fillStyle = m.cor;
      ctx.beginPath();
      ctx.arc(112, y + 54, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = FUNDO;
      ctx.font = '700 30px Yuna';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(l.posicao), 112, y + 56);
      ctx.strokeStyle = m.cor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(198, y + 54, 43, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, imgs[i], 198, y + 54, 38, l.nome);
      const nomeTamanho = ajustarFonte(ctx, l.nome, 470, 34);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${nomeTamanho}px Yuna`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(l.nome, 258, y + 48);
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 24px Yuna';
      ctx.fillText(`${l.vitorias}V • ${l.derrotas}D • ${l.taxa}% de acertos`, 258, y + 82);
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 18px Yuna';
      ctx.textAlign = 'right';
      ctx.fillText('PONTOS', 952, y + 38);
      ctx.fillStyle = BRANCO;
      ctx.font = '700 32px Yuna';
      ctx.fillText(String(l.pontos), 952, y + 76);
    }

    for (let j = 0; j < nCompacto; j++) {
      const l = linhas[3 + j];
      const y = HEADER_H + nPodio * PODIUM_H + j * ROW_H;
      if (j > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.fillRect(48, y, 904, 1);
      }
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 26px Yuna';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${l.posicao}`, 76, y + 36);
      ctx.strokeStyle = ROXO;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(140, y + 34, 27, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, imgs[3 + j], 140, y + 34, 24, l.nome);
      const nomeTamanho = ajustarFonte(ctx, l.nome, 460, 26);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${nomeTamanho}px Yuna`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(l.nome, 180, y + 43);
      const dir = `${l.pontos} pts • ${l.vitorias}V/${l.derrotas}D`;
      ctx.fillStyle = BRANCO;
      ctx.font = '700 26px Yuna';
      ctx.textAlign = 'right';
      ctx.fillText(dir, 952, y + 43);
    }
  }

  const palavra = total === 1 ? 'membro' : 'membros';
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText(`Yuna Arena  •  Página ${pagina} de ${totalPaginas}  •  ${total} ${palavra} no ranking`, W / 2, H - 24);

  return canvas.encode('png');
}

// jogador: { nome, avatarURL, placar, acertos, xp }
// vencedorId: 'A' | 'B' | 'empate'
async function gerarImagemResultado({ jogadorA, jogadorB, vencedorId, categoriaNome, dificuldadeNome, avatarYunaURL }) {
  const H = 560;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  fundoBase(ctx, H);

  const yunaImg = avatarYunaURL
    ? await carregarImagemComTimeout(avatarYunaURL)
    : await carregarImagem(YUNA_ARTE);
  await cabecalho(ctx, yunaImg, 'RESULTADO DO DUELO', `${categoriaNome}  •  ${dificuldadeNome}`);

  const imgs = await Promise.all([
    carregarImagemComTimeout(jogadorA.avatarURL),
    carregarImagemComTimeout(jogadorB.avatarURL),
  ]);
  const jogadores = [jogadorA, jogadorB];
  for (let i = 0; i < 2; i++) {
    const j = jogadores[i];
    const venceu = vencedorId === (i === 0 ? 'A' : 'B');
    const y = HEADER_H + 8 + i * 132;
    const cor = venceu ? OURO : ROXO;
    ctx.fillStyle = venceu ? 'rgba(251, 191, 36, 0.12)' : 'rgba(139, 92, 246, 0.10)';
    rr(ctx, 48, y, 904, 116, 24);
    ctx.fill();
    ctx.strokeStyle = venceu ? 'rgba(251, 191, 36, 0.45)' : 'rgba(139, 92, 246, 0.45)';
    ctx.lineWidth = 2;
    rr(ctx, 48, y, 904, 116, 24);
    ctx.stroke();
    ctx.strokeStyle = cor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(128, y + 58, 43, 0, Math.PI * 2);
    ctx.stroke();
    desenharAvatar(ctx, imgs[i], 128, y + 58, 38, j.nome);
    const nomeTamanho = ajustarFonte(ctx, j.nome, 460, 34);
    ctx.fillStyle = BRANCO;
    ctx.font = `700 ${nomeTamanho}px Yuna`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(j.nome, 192, y + 52);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 24px Yuna';
    ctx.fillText(`${j.acertos} ${j.acertos === 1 ? 'acerto' : 'acertos'}  •  +${j.xp} XP`, 192, y + 88);
    ctx.fillStyle = venceu ? OURO : BRANCO;
    ctx.font = '700 56px Yuna';
    ctx.textAlign = 'right';
    ctx.fillText(String(j.placar), 952, y + 76);
    if (venceu) {
      ctx.fillStyle = OURO;
      ctx.font = '700 22px Yuna';
      ctx.textAlign = 'right';
      const larguraRotulo = ctx.measureText('VENCEDOR').width;
      desenharEstrela(ctx, 952 - larguraRotulo - 17, y + 104 - 7, 10);
      ctx.fillText('VENCEDOR', 952, y + 104);
    }
  }

  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Yuna';
  ctx.textAlign = 'center';
  const rodape = vencedorId === 'empate'
    ? 'Yuna Arena  •  Empate — os dois ganharam +25 XP'
    : 'Yuna Arena  •  Vencedor +50 XP  •  Perdedor +10 XP';
  ctx.fillText(rodape, W / 2, H - 24);

  return canvas.encode('png');
}

async function montarArenaRankingImagem(client, guild, paginaPedida) {
  const guilda = store.getGuilda(guild.id);
  const ids = new Set(guild.members.cache.keys());
  for (const userId of Object.keys(guilda.usuarios)) {
    if (guilda.usuarios[userId].partidas <= 0) continue;
    if (ids.has(userId)) continue;
    const membro = await guild.members.fetch(userId).catch(() => null);
    if (membro) ids.add(userId);
  }
  const entradas = rankingArena(guild.id, [...ids]);
  const { itens, pagina, totalPaginas, total } = paginaRanking(entradas, paginaPedida, POR_PAGINA);
  const inicio = (pagina - 1) * POR_PAGINA;
  const linhas = await Promise.all(itens.map(async (p, i) => {
    let nome = p.userId;
    let avatarURL = null;
    try {
      const membro = guild.members.cache.get(p.userId)
        ?? await guild.members.fetch(p.userId).catch(() => null);
      if (membro) {
        nome = membro.displayName ?? membro.user.username;
        avatarURL = membro.user.displayAvatarURL({ size: 128 });
      } else {
        const user = await client.users.fetch(p.userId).catch(() => null);
        if (user) {
          nome = user.username;
          avatarURL = user.displayAvatarURL({ size: 128 });
        }
      }
    } catch {
      // Sem nome/avatar: a linha segue só com o ID.
    }
    return {
      posicao: inicio + i + 1,
      nome,
      avatarURL,
      vitorias: p.vitorias,
      derrotas: p.derrotas,
      pontos: p.pontos,
      taxa: p.taxa,
    };
  }));
  let avatarYunaURL = null;
  try {
    avatarYunaURL = client.user.displayAvatarURL({ size: 128 });
  } catch {
    avatarYunaURL = null;
  }
  const buffer = await gerarImagemRankingArena({
    guildNome: guild.name,
    avatarYunaURL,
    linhas,
    pagina,
    totalPaginas,
    total,
  });
  return { buffer, pagina, totalPaginas, total };
}

module.exports = {
  botoesArenaRanking,
  taxaAcertos,
  rankingArena,
  posicaoDoUsuario,
  gerarImagemRankingArena,
  gerarImagemResultado,
  montarArenaRankingImagem,
};
