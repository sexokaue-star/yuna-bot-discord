// Leaderboard em Components V2: pódio com avatar para os 3 primeiros da
// página, linhas compactas do 4º ao 10º, botões Anterior / Atualizar /
// Próximo e rodapé com a página atual. No máximo 9 componentes no
// container (limite do Discord é 10).
// montarLeaderboard() faz todo o trabalho (buscar membros, filtrar o
// ranking do servidor, buscar os usuários da página e montar o container)
// e é usada tanto pelo comando quanto pelos botões de paginação.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { emojiText, emojiOption } = require('./emojis');
const {
  POR_PAGINA,
  rankingDoServidor,
  paginaRanking,
  idsMembrosDoServidor,
  formatarNumero,
} = require('./ranking');

const ROXO = 0x8b5cf6;
const MEDALHAS = ['medalha_ouro', 'medalha_prata', 'medalha_bronze'];

function botoesLeaderboard(pagina, totalPaginas) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_lb_pag:${pagina - 1}`)
      .setLabel('Anterior')
      .setEmoji('◀️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_lb_atualizar:${pagina}`)
      .setLabel('Atualizar')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_lb_pag:${pagina + 1}`)
      .setLabel('Próximo')
      .setEmoji('▶️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

function rodapeLeaderboard(pagina, totalPaginas, total, usuario) {
  const quem = usuario ? ` • por ${usuario.displayName ?? usuario.username}` : '';
  const palavra = total === 1 ? 'membro' : 'membros';
  return new TextDisplayBuilder().setContent(
    `-# Página **${pagina}** de **${totalPaginas}** • ${total} ${palavra} no ranking${quem} ${emojiText('coracao')}`,
  );
}

// Linhas: [{ posicao, nome, avatarURL, nivel, totalXp }]
function containerLeaderboard(client, guild, linhas, pagina, totalPaginas, total, usuario) {
  const avatarYuna = client.user.displayAvatarURL({ size: 128 });
  const container = new ContainerBuilder().setAccentColor(ROXO);
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`# ${emojiText('trofeu')} Leaderboard`),
        new TextDisplayBuilder().setContent(`Os melhores de **${guild.name}** por nível e XP.`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarYuna)),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  if (linhas.length === 0) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `Ninguém tem XP ainda neste servidor. Fala alguma coisa no chat! ${emojiText('msg')}`,
      ),
    );
  } else {
    // Os 3 primeiros da página ganham seção com avatar; o resto vai em
    // linhas compactas num único TextDisplay.
    const destaque = linhas.slice(0, 3);
    const resto = linhas.slice(3);
    for (const l of destaque) {
      const medalha = l.posicao <= 3 ? emojiText(MEDALHAS[l.posicao - 1]) : `#${l.posicao}`;
      const secao = new SectionBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(`${medalha} **${l.nome}**`),
        new TextDisplayBuilder().setContent(`-# Nível **${l.nivel}** • ${formatarNumero(l.totalXp)} XP total`),
      );
      if (l.avatarURL) secao.setThumbnailAccessory(new ThumbnailBuilder().setURL(l.avatarURL));
      container.addSectionComponents(secao);
    }
    if (resto.length > 0) {
      const texto = resto
        .map((l) => `#${l.posicao} **${l.nome}** — nível **${l.nivel}** (${formatarNumero(l.totalXp)} XP)`)
        .join('\n');
      container.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
    }
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addActionRowComponents(botoesLeaderboard(pagina, totalPaginas));
  }

  container.addTextDisplayComponents(rodapeLeaderboard(pagina, totalPaginas, total, usuario));
  return container;
}

// Busca os membros do servidor, filtra o ranking, monta a página pedida
// e devolve o container pronto. Devolve também a página final (corrigida)
// para o handler saber em qual página ficou.
async function montarLeaderboard(client, guild, paginaPedida, usuario) {
  const ids = await idsMembrosDoServidor(guild);
  const entradas = rankingDoServidor(ids);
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
  const container = containerLeaderboard(client, guild, linhas, pagina, totalPaginas, total, usuario);
  return { container, pagina, totalPaginas, total };
}

module.exports = { containerLeaderboard, montarLeaderboard, botoesLeaderboard };
