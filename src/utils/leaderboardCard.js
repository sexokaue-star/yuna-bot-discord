// Leaderboard em imagem PNG, estilo gamer premium: fundo preto/roxo,
// título "Ranking da Kurova", pódio (ouro/prata/bronze) com avatar para
// os 3 primeiros, linhas compactas do 4º ao 10º, botões do Discord
// abaixo da imagem (Anterior / Atualizar / Próximo) que geram uma
// nova imagem a cada mudança de página.
// Dados reais do banco (levels.json por servidor), ranking só deste
// servidor — ninguém de outro servidor aparece. Os avatares são
// os reais; se um não carregar, usa a inicial; se a arte da Kurova
// falhar, o cabeçalho segue sem ela.
// Helpers de desenho em src/utils/canvasBase.js (compartilhado com o
// cartão do /rank).
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const { formatarNumero } = require('./ranking');
const { emojiOption } = require('./emojis');
const {
  POR_PAGINA,
  rankingDoServidor,
  paginaRanking,
  idsMembrosDoServidor,
} = require('./ranking');
const {
  YUNA_ARTE,
  CORES,
  rr,
  caberTexto,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
} = require('./canvasBase');
const { getTema } = require('../systems/loja/temas');

const { FUNDO, CINZA_TEXTO, CINZA_ESCURO, BRANCO, OURO, PRATA, BRONZE } = CORES;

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
// Tema Padrão preto todo: pódio em branco/cinza, sem ouro/bronze.
const MEDALHAS_MONO = [
  { cor: '#f5f5f5', fundo: 'rgba(255, 255, 255, 0.12)', borda: 'rgba(255, 255, 255, 0.45)' },
  { cor: '#a3a3a3', fundo: 'rgba(163, 163, 163, 0.10)', borda: 'rgba(163, 163, 163, 0.45)' },
  { cor: '#737373', fundo: 'rgba(115, 115, 115, 0.10)', borda: 'rgba(115, 115, 115, 0.40)' },
];

function botoesLeaderboard(pagina, totalPaginas) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_lb_pag:${pagina - 1}`)
      .setLabel('Anterior')
      .setEmoji(emojiOption('seta_esq'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_lb_atualizar:${pagina}`)
      .setLabel('Atualizar')
      .setEmoji(emojiOption('atualizar'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_lb_pag:${pagina + 1}`)
      .setLabel('Próximo')
      .setEmoji(emojiOption('seta_dir'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

// linhas: [{ posicao, nome, avatarURL, nivel, totalXp }]
// avatarYunaURL: URL do avatar do bot (ou null).
// `tema`/`mostrarYuna` são da Loja (opcionais — o tema é de quem
// está vendo o ranking; sem eles, o visual clássico).
async function gerarImagemLeaderboard({ guildNome, avatarYunaURL, linhas, pagina, totalPaginas, total, tema = null, mostrarYuna = true }) {
  const T = tema ?? getTema('padrao');
  const ROXO = T.acento;
  const VIOLETA = T.acento2;
  const n = linhas.length;
  const nPodio = Math.min(n, 3);
  const nCompacto = Math.max(0, n - 3);
  const H = n === 0
    ? HEADER_H + 140 + FOOTER_H
    : HEADER_H + nPodio * PODIUM_H + nCompacto * ROW_H + FOOTER_H;

  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');

  // Fundo + brilhos do tema.
  ctx.fillStyle = T.fundo;
  ctx.fillRect(0, 0, W, H);
  let brilho = ctx.createRadialGradient(920, 40, 0, 920, 40, 520);
  brilho.addColorStop(0, T.brilho1);
  brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);
  brilho = ctx.createRadialGradient(60, H - 40, 0, 60, H - 40, 480);
  brilho.addColorStop(0, T.brilho2);
  brilho.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);

  // Borda do tema.
  ctx.strokeStyle = T.borda;
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, W - 20, H - 20, 36);
  ctx.stroke();

  // Cabeçalho: arte da Kurova + título; pílula TOP 10 à direita.
  // Sem a Kurova (toggle da loja), o cabeçalho segue só com o título.
  const yunaImg = mostrarYuna
    ? (avatarYunaURL
      ? await carregarImagemComTimeout(avatarYunaURL)
      : await carregarImagem(YUNA_ARTE))
    : null;
  let tituloX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 74, 66, 30, 'K');
    tituloX = 120;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = '700 40px Kurova';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('RANKING', tituloX, 62);
  const sub = caberTexto(ctx, `${guildNome}  •  Top 10 por nível e XP`, 620, 24, 14);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.fillText(sub.texto, tituloX, 100);
  const rotulo = 'TOP 10';
  ctx.font = '700 28px Kurova';
  const larguraPill = ctx.measureText(rotulo).width + 44;
  ctx.fillStyle = '#1c1c1c';
  rr(ctx, W - 56 - larguraPill, 38, larguraPill, 56, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  rr(ctx, W - 56 - larguraPill, 38, larguraPill, 56, 28);
  ctx.stroke();
  ctx.fillStyle = BRANCO;
  ctx.textAlign = 'center';
  ctx.fillText(rotulo, W - 56 - larguraPill / 2, 76);

  if (n === 0) {
    ctx.fillStyle = BRANCO;
    ctx.font = '700 30px Kurova';
    ctx.textAlign = 'center';
    ctx.fillText('Ninguém tem XP ainda neste servidor.', W / 2, HEADER_H + 64);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 24px Kurova';
    ctx.fillText('Envie mensagens no chat para ganhar XP.', W / 2, HEADER_H + 104);
  } else {
    // Avatares em paralelo (cada um com tempo limite; falha vira inicial).
    const imgs = await Promise.all(linhas.map((l) => carregarImagemComTimeout(l.avatarURL)));

    // Pódio: 3 primeiros, com medalha e avatar em destaque.
    for (let i = 0; i < nPodio; i++) {
      const l = linhas[i];
      const medalhas = T.id === 'padrao' ? MEDALHAS_MONO : MEDALHAS;
      const m = medalhas[l.posicao - 1] ?? medalhas[2];
      const y = HEADER_H + i * PODIUM_H;
      ctx.fillStyle = m.fundo;
      rr(ctx, 48, y + 8, 904, 92, 24);
      ctx.fill();
      ctx.strokeStyle = m.borda;
      ctx.lineWidth = 2;
      rr(ctx, 48, y + 8, 904, 92, 24);
      ctx.stroke();
      // Círculo da medalha com a posição.
      ctx.fillStyle = m.cor;
      ctx.beginPath();
      ctx.arc(112, y + 54, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = FUNDO;
      ctx.font = '700 30px Kurova';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(l.posicao), 112, y + 56);
      // Avatar com anel na cor da medalha.
      ctx.strokeStyle = m.cor;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(198, y + 54, 43, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, imgs[i], 198, y + 54, 38, l.nome);
      // Nome + nível.
      const nomePodio = caberTexto(ctx, l.nome, 430, 34, 16);
      ctx.fillStyle = BRANCO;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(nomePodio.texto, 258, y + 48);
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 24px Kurova';
      ctx.fillText(`Nível ${l.nivel}`, 258, y + 82);
      // XP total à direita.
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 18px Kurova';
      ctx.textAlign = 'right';
      ctx.fillText('XP TOTAL', 928, y + 38);
      ctx.fillStyle = BRANCO;
      ctx.font = '700 32px Kurova';
      ctx.fillText(`${formatarNumero(l.totalXp)} XP`, 928, y + 76);
    }

    // Linhas compactas: 4º ao 10º.
    for (let j = 0; j < nCompacto; j++) {
      const l = linhas[3 + j];
      const y = HEADER_H + nPodio * PODIUM_H + j * ROW_H;
      if (j > 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.fillRect(48, y, 904, 1);
      }
      // Posição.
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 26px Kurova';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`#${l.posicao}`, 76, y + 36);
      // Avatar com anel roxo.
      ctx.strokeStyle = ROXO;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(140, y + 34, 27, 0, Math.PI * 2);
      ctx.stroke();
      desenharAvatar(ctx, imgs[3 + j], 140, y + 34, 24, l.nome);
      // Nível + XP à direita (medidos antes: o nome encolhe/trunca
      // para nunca invadir as estatísticas, mesmo com XP enorme).
      const xpTexto = `${formatarNumero(l.totalXp)} XP`;
      const nivelTexto = `Nível ${l.nivel}  •  `;
      ctx.font = '700 26px Kurova';
      const larguraXp = ctx.measureText(xpTexto).width;
      ctx.font = '700 24px Kurova';
      const larguraNivel = ctx.measureText(nivelTexto).width;
      const nomeLinha = caberTexto(ctx, l.nome, 952 - larguraXp - larguraNivel - 8 - 180 - 16, 26, 14);
      ctx.fillStyle = BRANCO;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(nomeLinha.texto, 180, y + 43);
      ctx.font = '700 24px Kurova';
      ctx.fillStyle = CINZA_TEXTO;
      ctx.textAlign = 'right';
      ctx.fillText(nivelTexto, 952 - larguraXp - 8, y + 43);
      ctx.fillStyle = BRANCO;
      ctx.font = '700 26px Kurova';
      ctx.fillText(xpTexto, 952, y + 43);
    }
  }

  // Rodapé.
  const palavra = total === 1 ? 'membro' : 'membros';
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Kurova';
  ctx.textAlign = 'center';
  ctx.fillText(`Página ${pagina} de ${totalPaginas}  •  ${total} ${palavra} no ranking`, W / 2, H - 24);

  return canvas.encode('png');
}

// Busca os membros do servidor, filtra o ranking, monta a página pedida
// e gera a imagem. Devolve também a página final (corrigida) para o
// comando e os botões saberem em qual página ficaram.
async function montarLeaderboardImagem(client, guild, paginaPedida, opts = {}) {
  const ids = await idsMembrosDoServidor(guild);
  const entradas = rankingDoServidor(guild.id, ids);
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
      nivel: p.nivel,
      totalXp: p.totalXp,
    };
  }));
  let avatarYunaURL = null;
  try {
    avatarYunaURL = client.user.displayAvatarURL({ size: 128 });
  } catch {
    avatarYunaURL = null;
  }
  const buffer = await gerarImagemLeaderboard({
    guildNome: guild.name,
    avatarYunaURL,
    linhas,
    pagina,
    totalPaginas,
    total,
    tema: opts.tema ?? null,
    mostrarYuna: opts.mostrarYuna !== false,
  });
  return { buffer, pagina, totalPaginas, total };
}

module.exports = { gerarImagemLeaderboard, montarLeaderboardImagem, botoesLeaderboard };
