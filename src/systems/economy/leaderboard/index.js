// /top em imagem PNG, estilo gamer premium: fundo preto/roxo, pódio
// (ouro/prata/bronze) com avatar para os 3 primeiros, linhas compactas
// do 4º ao 10º, botões do Discord abaixo da imagem (Anterior /
// Atualizar / Próximo) que geram uma nova imagem a cada mudança de
// página. Mesma base do /leaderboard (src/utils/leaderboardCard.js).
// Dados reais do banco (economia.json, moedas globais), ranking só
// deste servidor — ninguém de outro servidor aparece. Os avatares são
// os reais; se um não carregar, usa a inicial; se a arte da Yuna
// falhar, o cabeçalho segue sem ela.
// Se a imagem falhar por qualquer motivo, o comando cai para uma lista
// em texto em vez de mostrar erro.
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { createCanvas } = require('@napi-rs/canvas');
const { formatarNumero, paginaRanking, POR_PAGINA } = require('../../../utils/ranking');
const { todasCarteiras, formatar } = require('../../../database/economy');
const { nomeMoeda } = require('../../../database/config');
const { emojiOption } = require('../../../utils/emojis');
const {
  YUNA_ARTE,
  CORES,
  rr,
  ajustarFonte,
  carregarImagem,
  carregarImagemComTimeout,
  desenharAvatar,
  desenharMoeda,
} = require('../../../utils/canvasBase');
const { getTema } = require('../../loja/temas');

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

function botoesTop(pagina, totalPaginas) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_top_pag:${pagina - 1}`)
      .setLabel('Anterior')
      .setEmoji(emojiOption('seta_esq'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_top_atualizar:${pagina}`)
      .setLabel('Atualizar')
      .setEmoji(emojiOption('atualizar'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_top_pag:${pagina + 1}`)
      .setLabel('Próximo')
      .setEmoji(emojiOption('seta_dir'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

// Ranking de riqueza deste servidor: só quem tem moedas E é membro.
// (guild.members.fetch() sem argumento usa RequestGuildMembers e pode
// travar — aqui usamos o cache e confirmamos por REST, um por um, só
// quem tem moedas e não está no cache. Mesmo padrão do /leaderboard.)
async function rankingRiquezaDoServidor(guild) {
  const carteiras = todasCarteiras();
  const comMoedas = Object.entries(carteiras)
    .filter(([, c]) => (c.moedas ?? 0) > 0)
    .map(([userId, c]) => ({ userId, moedas: c.moedas }))
    .sort((a, b) => b.moedas - a.moedas);
  const ids = new Set(guild.members.cache.keys());
  const membros = [];
  for (const p of comMoedas) {
    if (ids.has(p.userId)) {
      membros.push(p);
      continue;
    }
    const membro = await guild.members.fetch(p.userId).catch(() => null);
    if (membro) {
      ids.add(p.userId);
      membros.push(p);
    }
  }
  return membros;
}

// linhas: [{ posicao, nome, avatarURL, moedas }]
// avatarYunaURL: URL do avatar do bot (ou null).
// `tema`/`mostrarYuna` são da Loja (opcionais — o tema é de quem
// está vendo o ranking; sem eles, o visual clássico).
// `nomeMoeda` é o nome da moeda do servidor (padrão "moedas"): vai
// no subtítulo, no cabeçalho da coluna do pódio e na mensagem de vazio.
async function gerarImagemTop({ guildNome, avatarYunaURL, linhas, pagina, totalPaginas, total, tema = null, mostrarYuna = true, nomeMoeda: nome = 'moedas' }) {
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
  brilho.addColorStop(1, 'rgba(139, 92, 246, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);
  brilho = ctx.createRadialGradient(60, H - 40, 0, 60, H - 40, 480);
  brilho.addColorStop(0, T.brilho2);
  brilho.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = brilho;
  ctx.fillRect(0, 0, W, H);

  // Borda do tema.
  ctx.strokeStyle = T.borda;
  ctx.lineWidth = 3;
  rr(ctx, 10, 10, W - 20, H - 20, 36);
  ctx.stroke();

  // Cabeçalho: arte da Yuna + título; pílula TOP 10 à direita.
  // Sem a Yuna (toggle da loja), o cabeçalho segue só com o título.
  const yunaImg = mostrarYuna
    ? (avatarYunaURL
      ? await carregarImagemComTimeout(avatarYunaURL)
      : await carregarImagem(YUNA_ARTE))
    : null;
  let tituloX = 56;
  if (yunaImg) {
    desenharAvatar(ctx, yunaImg, 74, 66, 30, 'Y');
    tituloX = 120;
  }
  ctx.fillStyle = BRANCO;
  ctx.font = '700 40px Yuna';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('TOP MAIS RICOS', tituloX, 62);
  const sub = `${guildNome}  •  Top 10 por ${nome}`;
  const subTamanho = ajustarFonte(ctx, sub, 620, 24);
  ctx.fillStyle = CINZA_TEXTO;
  ctx.font = `700 ${subTamanho}px Yuna`;
  ctx.fillText(sub, tituloX, 100);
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

  if (n === 0) {
    const msgVazio = `Ninguém tem ${nome} ainda neste servidor.`;
    const tamanhoVazio = ajustarFonte(ctx, msgVazio, 900, 30);
    ctx.fillStyle = BRANCO;
    ctx.font = `700 ${tamanhoVazio}px Yuna`;
    ctx.textAlign = 'center';
    ctx.fillText(msgVazio, W / 2, HEADER_H + 64);
    ctx.fillStyle = CINZA_TEXTO;
    ctx.font = '700 24px Yuna';
    ctx.fillText('Use o /daily pra começar!', W / 2, HEADER_H + 104);
  } else {
    // Avatares em paralelo (cada um com tempo limite; falha vira inicial).
    const imgs = await Promise.all(linhas.map((l) => carregarImagemComTimeout(l.avatarURL)));

    // Pódio: 3 primeiros, com medalha e avatar em destaque.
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
      // Círculo da medalha com a posição.
      ctx.fillStyle = m.cor;
      ctx.beginPath();
      ctx.arc(112, y + 54, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = FUNDO;
      ctx.font = '700 30px Yuna';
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
      // Nome.
      const nomeTamanho = ajustarFonte(ctx, l.nome, 470, 34);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${nomeTamanho}px Yuna`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(l.nome, 258, y + 48);
      ctx.fillStyle = CINZA_TEXTO;
      ctx.font = '700 24px Yuna';
      ctx.fillText('Carteira', 258, y + 82);
      // Moedas à direita (rótulo = nome da moeda do servidor, em
      // maiúsculas; encolhe para caber se o nome for longo).
      ctx.fillStyle = CINZA_TEXTO;
      const rotuloMoedas = nome.toUpperCase();
      const tamanhoRotulo = ajustarFonte(ctx, rotuloMoedas, 220, 18);
      ctx.font = `700 ${tamanhoRotulo}px Yuna`;
      ctx.textAlign = 'right';
      ctx.fillText(rotuloMoedas, 952, y + 38);
      ctx.fillStyle = BRANCO;
      ctx.font = '700 32px Yuna';
      ctx.fillText(formatar(l.moedas), 924, y + 76);
      desenharMoeda(ctx, 941, y + 65, 11);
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
      ctx.font = '700 26px Yuna';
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
      // Nome.
      const nomeTamanho = ajustarFonte(ctx, l.nome, 460, 26);
      ctx.fillStyle = BRANCO;
      ctx.font = `700 ${nomeTamanho}px Yuna`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(l.nome, 180, y + 43);
      // Moedas à direita.
      ctx.fillStyle = BRANCO;
      ctx.font = '700 26px Yuna';
      ctx.textAlign = 'right';
      ctx.fillText(formatar(l.moedas), 928, y + 43);
      desenharMoeda(ctx, 943, y + 34, 9);
    }
  }

  // Rodapé.
  const palavra = total === 1 ? 'membro' : 'membros';
  ctx.fillStyle = CINZA_ESCURO;
  ctx.font = '700 22px Yuna';
  ctx.textAlign = 'center';
  ctx.fillText(`Yuna  •  Página ${pagina} de ${totalPaginas}  •  ${total} ${palavra} no ranking`, W / 2, H - 24);

  return canvas.encode('png');
}

// Busca os membros do servidor, filtra o ranking, monta a página pedida
// e gera a imagem. Devolve também a página final (corrigida) para o
// comando e os botões saberem em qual página ficaram.
async function montarTopImagem(client, guild, paginaPedida, opts = {}) {
  const entradas = await rankingRiquezaDoServidor(guild);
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
      moedas: p.moedas,
    };
  }));
  let avatarYunaURL = null;
  try {
    avatarYunaURL = client.user.displayAvatarURL({ size: 128 });
  } catch {
    avatarYunaURL = null;
  }
  const buffer = await gerarImagemTop({
    guildNome: guild.name,
    avatarYunaURL,
    linhas,
    pagina,
    totalPaginas,
    total,
    tema: opts.tema ?? null,
    mostrarYuna: opts.mostrarYuna !== false,
    nomeMoeda: nomeMoeda(guild.id),
  });
  return { buffer, pagina, totalPaginas, total };
}

module.exports = { gerarImagemTop, montarTopImagem, botoesTop, rankingRiquezaDoServidor };
