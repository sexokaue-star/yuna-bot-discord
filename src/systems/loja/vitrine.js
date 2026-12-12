// Vitrine da Loja da Kurova: Temas, Banners e Decorações um item
// por vez, com prévia gerada (seu /perfil e /saldo lado a lado com
// o item aplicado sobre o seu visual atual — nada é aplicado de
// verdade, o override vive só no objeto de dados da prévia).
// Quem responde aos botões/selects é src/events/lojaInteractions.js:
//   btn_vitrine_nav:<executor>:<categoria>:<filtro>:<itemIdDestino>:<ant|prox>
//   btn_vitrine_comprar:<executor>:<categoria>:<itemId>
//   btn_vitrine_usar:<executor>:<categoria>:<itemId>
//   btn_vitrine_previa:<executor>:<categoria>:<itemId>
//   btn_vitrine_menu:<executor>
//   menu_vitrine_filtro:<executor>:<categoria>:<itemId>
//   menu_vitrine_ir:<executor>:<categoria>:<filtro>
// Fundos animados (Personalizados > Fundos) também têm prévia aqui
// (payloadFundoAnimado — o /perfil real do usuário em GIF com o
// fundo escolhido aplicado só na prévia):
//   menu_fundo:<executor> (valor = fundoId)
//   btn_fundo_comprar:<fundoId>:<executor>
//   btn_fundo_equipar:<fundoId>:<executor>
//   btn_fundo_desequipar:<executor>
//   btn_fundo_voltar:<executor>
// Este módulo NÃO importa painel.js (e painel.js não importa este)
// para não criar require circular. Container com no máximo 10
// componentes e SEM accent (visual padrão do Discord).
const {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { formatar, getCarteira, getDailyInfo } = require('../../database/economy');
const { getPerfil, xpParaProximoNivel } = require('../../database/levels');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { listarTemas, getTema } = require('./temas');
const { getLojaUser, getVisualUsuario } = require('./store');
const { getBannerAtivo } = require('./banner');
const { listarFundosAnimados, getFundoAnimado } = require('./fundosAnimados');

const CATEGORIAS_VITRINE = {
  temas: {
    label: 'Temas',
    singular: 'tema',
    descricao: 'Temas para os seus cartões',
    emoji: 'formato',
  },
  banners: {
    label: 'Banners',
    singular: 'banner',
    descricao: 'Banners prontos para o topo do /perfil',
    emoji: 'quadro',
  },
  decoracoes: {
    label: 'Decorações',
    singular: 'decoração',
    descricao: 'Enfeites para os seus cartões',
    emoji: 'estrela',
  },
};

const FILTROS_VITRINE = {
  todos: 'Todos os itens',
  possuidos: 'Possuídos',
  disponiveis: 'Disponíveis',
};

// Catálogo de banners prontos/decorações (catalogo.js). Require
// preguiçoso com fallback: se o arquivo ainda não existir (workers
// em paralelo) ou falhar, a vitrine mostra só o item grátis em vez
// de quebrar a /loja inteira.
function catalogo() {
  try {
    return require('./catalogo');
  } catch {
    return null;
  }
}

const ITEM_GRATIS_FALLBACK = {
  banners: {
    id: 'tema',
    nome: 'Banner do tema',
    descricao: 'O banner do tema equipado, sem enfeite extra.',
    preco: 0,
    emoji: 'quadro',
  },
  decoracoes: {
    id: 'nenhuma',
    nome: 'Nenhuma',
    descricao: 'Sem decoração nos cartões.',
    preco: 0,
    emoji: 'status_off',
  },
};

function normalizarItem(item, categoria) {
  return {
    id: String(item.id),
    nome: String(item.nome ?? item.id),
    descricao: String(item.descricao ?? ''),
    preco: Number.isFinite(item.preco) ? item.preco : 0,
    emoji: item.emoji ?? CATEGORIAS_VITRINE[categoria].emoji,
  };
}

// Itens normalizados { id, nome, descricao, preco, emoji } da
// categoria, na ordem do catálogo.
function itensDaCategoria(categoria) {
  const cat = CATEGORIAS_VITRINE[categoria] ? categoria : 'temas';
  if (cat === 'temas') {
    return listarTemas().map((t) => normalizarItem(t, cat));
  }
  const lista = cat === 'banners'
    ? catalogo()?.BANNERS_PRONTOS
    : catalogo()?.DECORACOES;
  const itens = Array.isArray(lista) && lista.length
    ? lista
    : [ITEM_GRATIS_FALLBACK[cat]];
  return itens.map((item) => normalizarItem(item, cat));
}

// Estado do item para o usuário: possui (comprado ou grátis) e em
// uso (equipado agora). `item` pode ser o objeto ou só o id.
function estadoItem(dados, categoria, item) {
  const id = typeof item === 'string' ? item : item?.id;
  const preco = typeof item === 'object' && item ? item.preco : null;
  const d = dados ?? {};
  if (categoria === 'banners') {
    const possui = id === 'tema'
      || preco === 0
      || (Array.isArray(d.bannersComprados) && d.bannersComprados.includes(id));
    const emUso = d.bannerEquipado === id
      || ((d.bannerEquipado == null || d.bannerEquipado === 'tema') && id === 'tema' && !d.customBanner?.ativo);
    return { possui, emUso };
  }
  if (categoria === 'decoracoes') {
    const possui = id === 'nenhuma'
      || preco === 0
      || (Array.isArray(d.decoracoes) && d.decoracoes.includes(id));
    const emUso = d.decoracaoEquipada === id
      || ((d.decoracaoEquipada == null || d.decoracaoEquipada === 'nenhuma') && id === 'nenhuma');
    return { possui, emUso };
  }
  const possui = id === 'padrao'
    || preco === 0
    || (Array.isArray(d.owned) && d.owned.includes(id));
  return { possui, emUso: (d.equippedTheme ?? 'padrao') === id };
}

// Itens da categoria no filtro ('todos' | 'possuidos' |
// 'disponiveis'; filtro inválido vira 'todos').
function filtrarItens(dados, categoria, filtro) {
  const itens = itensDaCategoria(categoria);
  if (filtro === 'possuidos') {
    return itens.filter((item) => estadoItem(dados, categoria, item).possui);
  }
  if (filtro === 'disponiveis') {
    return itens.filter((item) => !estadoItem(dados, categoria, item).possui);
  }
  return itens;
}

function filtroValido(filtro) {
  return FILTROS_VITRINE[filtro] ? filtro : 'todos';
}

// Emoji de um item: chave conhecida vira o emoji da aplicação;
// unicode cru passa direto; resto cai no emoji da categoria.
function emojiDeItem(item, categoria) {
  const bruto = item?.emoji;
  if (typeof bruto === 'string' && bruto) {
    const opcao = emojiOption(bruto);
    if (opcao) return opcao;
    if (!/^[a-z0-9_]+$/i.test(bruto)) return bruto;
  }
  return emojiOption(CATEGORIAS_VITRINE[categoria].emoji);
}

function emojiTextoDeItem(item, categoria) {
  const bruto = item?.emoji;
  if (typeof bruto === 'string' && bruto) {
    const texto = emojiText(bruto);
    if (texto) return texto;
    if (!/^[a-z0-9_]+$/i.test(bruto)) return bruto;
  }
  return emojiText(CATEGORIAS_VITRINE[categoria].emoji);
}

function precoTexto(item, nome) {
  return item.preco > 0 ? `**${formatar(item.preco)} ${nome}**` : '**Grátis**';
}

// Dados reais do usuário para os cartões da prévia (carteira, nível
// do servidor, daily, bio e visual atual), com o item da vitrine
// aplicado SÓ nestes objetos. Fundo animado desligado: a prévia é
// PNG estático e rápido (sem gerar GIF a cada navegação).
function dadosPrevia(user, categoria, item, guildId) {
  const carteira = getCarteira(user.id);
  const nome = nomeMoeda(guildId);
  const perfil = getPerfil(guildId, user.id);
  const daily = getDailyInfo(user.id);
  const visual = getVisualUsuario(user.id);
  const loja = getLojaUser(user.id);

  const dadosPerfil = {
    moedas: carteira.moedas,
    banco: carteira.banco,
    nomeMoeda: nome,
    nivel: perfil.nivel,
    xp: perfil.xp,
    necessario: xpParaProximoNivel(perfil.nivel),
    sequencia: daily.sequencia ?? 0,
    mensagens: perfil.mensagens ?? 0,
    bio: loja.bio,
    tema: visual.tema,
    mostrarYuna: visual.mostrarYuna,
    corFundo: visual.corFundo,
    corBarra: visual.corBarra,
    corCirculo: visual.corCirculo,
    fundoAnimado: null,
    bannerUrl: getBannerAtivo(user.id),
    bannerPronto: visual.bannerPronto ?? null,
    decoracao: visual.decoracao ?? loja.decoracaoEquipada ?? null,
  };
  const optsSaldo = {
    ...visual,
    tema: visual.tema,
    mostrarYuna: visual.mostrarYuna,
    nomeMoeda: nome,
    decoracao: visual.decoracao ?? loja.decoracaoEquipada ?? null,
  };

  if (categoria === 'temas') {
    const tema = getTema(item.id);
    dadosPerfil.tema = tema;
    // Equipar um tema aplica ele inteiro (a cor de fundo sai) — a
    // prévia mostra exatamente isso.
    dadosPerfil.corFundo = null;
    optsSaldo.tema = tema;
  } else if (categoria === 'banners') {
    // Banner pronto (ou o do tema = null, como getVisualUsuario)
    // no lugar do personalizado.
    dadosPerfil.bannerPronto = item.id === 'tema' ? null : item.id;
    dadosPerfil.bannerUrl = null;
  } else if (categoria === 'decoracoes') {
    const decoracao = item.id === 'nenhuma' ? null : item.id;
    dadosPerfil.decoracao = decoracao;
    optsSaldo.decoracao = decoracao;
  }
  return { carteira, dadosPerfil, optsSaldo };
}

// Gera os dois cartões com o item aplicado. Requires preguiçosos:
// se o canvas não carregar, quem chama cai para o texto.
async function gerarCartoesPrevia(user, categoria, item, guildId) {
  const { dadosPerfil, optsSaldo, carteira } = dadosPrevia(user, categoria, item, guildId);
  const { gerarCardPerfil } = require('../../utils/perfilCard');
  const { gerarCardSaldo } = require('../../utils/saldoCard');
  const [perfil, saldo] = await Promise.all([
    gerarCardPerfil(user, dadosPerfil),
    gerarCardSaldo(user, carteira, optsSaldo),
  ]);
  return { perfil, saldo };
}

// Compõe perfil + saldo lado a lado sobre preto, escalados para a
// mesma altura. Devolve o buffer PNG da prévia da vitrine.
async function gerarImagemPrevia(user, categoria, item, guildId) {
  const { perfil, saldo } = await gerarCartoesPrevia(user, categoria, item, guildId);
  const { createCanvas, loadImage } = require('@napi-rs/canvas');
  const [imgPerfil, imgSaldo] = await Promise.all([loadImage(perfil), loadImage(saldo)]);
  const altura = 680;
  const margem = 16;
  const larguraPerfil = Math.round((imgPerfil.width / imgPerfil.height) * altura);
  const larguraSaldo = Math.round((imgSaldo.width / imgSaldo.height) * altura);
  const canvas = createCanvas(
    margem * 2 + larguraPerfil + margem + larguraSaldo,
    altura + margem * 2,
  );
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(imgPerfil, margem, margem, larguraPerfil, altura);
  ctx.drawImage(imgSaldo, margem * 2 + larguraPerfil, margem, larguraSaldo, altura);
  return canvas.toBuffer('image/png');
}

function selectFiltro(userId, categoria, itemId, filtro) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`menu_vitrine_filtro:${userId}:${categoria}:${itemId}`)
      .setPlaceholder('Filtrar itens')
      .addOptions(
        Object.entries(FILTROS_VITRINE).map(([valor, label]) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(label)
            .setValue(valor)
            .setDefault(valor === filtro)),
      ),
  );
}

function selectIrDireto(userId, categoria, filtro, lista, dados, itemAtual, nome) {
  const opcoes = lista.slice(0, 25).map((item, i) => {
    const estado = estadoItem(dados, categoria, item);
    const situacao = estado.emUso
      ? 'Em uso'
      : estado.possui
        ? 'Comprado'
        : item.preco > 0
          ? `${formatar(item.preco)} ${nome}`
          : 'Grátis';
    return new StringSelectMenuOptionBuilder()
      .setLabel(`${i + 1}. ${item.nome}`.slice(0, 100))
      .setValue(item.id)
      .setDescription(situacao.slice(0, 100))
      .setEmoji(emojiDeItem(item, categoria))
      .setDefault(item.id === itemAtual?.id);
  });
  if (opcoes.length === 0) {
    opcoes.push(
      new StringSelectMenuOptionBuilder()
        .setLabel('Nenhum item neste filtro')
        .setValue('vazio'),
    );
  }
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`menu_vitrine_ir:${userId}:${categoria}:${filtro}`)
      .setPlaceholder('Ir direto para um item')
      .setDisabled(lista.length === 0)
      .addOptions(opcoes),
  );
}

function botaoVoltarMenu(userId) {
  return new ButtonBuilder()
    .setCustomId(`btn_vitrine_menu:${userId}`)
    .setLabel('Voltar ao menu')
    .setEmoji(emojiOption('presente'))
    .setStyle(ButtonStyle.Secondary);
}

// Payload completo da vitrine (Components V2 efêmero), pronto para
// reply/update. Um item por vez; navegação circula dentro do
// filtro. Se a prévia falhar, o payload vai sem files, só texto —
// nunca quebra.
async function payloadVitrine(user, categoria, itemId, filtro = 'todos', guildId = null, aviso = null) {
  const cat = CATEGORIAS_VITRINE[categoria] ? categoria : 'temas';
  const filtroAtual = filtroValido(filtro);
  const info = CATEGORIAS_VITRINE[cat];
  const dados = getLojaUser(user.id);
  const carteira = getCarteira(user.id);
  const nome = nomeMoeda(guildId);
  const lista = filtrarItens(dados, cat, filtroAtual);
  const flags = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText(info.emoji)} ${info.label} da Kurova`),
  );

  if (lista.length === 0) {
    const primeiroId = itensDaCategoria(cat)[0]?.id ?? 'inicio';
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `• Nenhum ${info.singular} neste filtro (${FILTROS_VITRINE[filtroAtual].toLowerCase()}).\n`
        + '◦ Troque o filtro abaixo para ver os outros itens.'
        + (aviso ? `\n${aviso}` : ''),
      ),
    );
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addActionRowComponents(selectFiltro(user.id, cat, itemId ?? primeiroId, filtroAtual));
    container.addActionRowComponents(selectIrDireto(user.id, cat, filtroAtual, lista, dados, null, nome));
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(botaoVoltarMenu(user.id)),
    );
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `-# Item 0/0 • Sua carteira: **${formatar(carteira.moedas)} ${nome}**`,
      ),
    );
    return { components: [container], files: [], flags };
  }

  let indice = lista.findIndex((item) => item.id === itemId);
  if (indice < 0) indice = 0;
  const item = lista[indice];
  const estado = estadoItem(dados, cat, item);
  const anterior = lista[(indice - 1 + lista.length) % lista.length];
  const proximo = lista[(indice + 1) % lista.length];

  let files = [];
  try {
    const buffer = await gerarImagemPrevia(user, cat, item, guildId);
    const nomeArquivo = `vitrine-${cat}-${item.id}.png`;
    files = [new AttachmentBuilder(buffer, { name: nomeArquivo })];
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder()
          .setURL(`attachment://${nomeArquivo}`)
          .setDescription(`Prévia de ${item.nome} no /perfil e no /saldo`),
      ),
    );
  } catch (err) {
    console.error('[vitrine] Não consegui gerar a prévia, seguindo sem imagem:', err.message);
    files = [];
  }

  const situacao = estado.possui
    ? (item.preco > 0 ? 'Comprado' : 'Grátis')
    : 'Não possui';
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## ${emojiTextoDeItem(item, cat)} ${item.nome}\n`
      + (item.descricao ? `${item.descricao}\n` : '')
      + `• **Preço:** ${precoTexto(item, nome)}\n`
      + `◦ **Situação:** ${situacao}`
      + (estado.emUso ? `\n◦ ${emojiText('status_on')} **Em uso** nos seus cartões` : '')
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  const botaoAcao = estado.emUso
    ? new ButtonBuilder()
      .setCustomId(`btn_vitrine_usar:${user.id}:${cat}:${item.id}`)
      .setLabel('Usando')
      .setEmoji(emojiOption('status_on'))
      .setStyle(ButtonStyle.Success)
      .setDisabled(true)
    : estado.possui
      ? new ButtonBuilder()
        .setCustomId(`btn_vitrine_usar:${user.id}:${cat}:${item.id}`)
        .setLabel('Usar')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Primary)
      : new ButtonBuilder()
        .setCustomId(`btn_vitrine_comprar:${user.id}:${cat}:${item.id}`)
        .setLabel('Comprar')
        .setEmoji(emojiOption('presente'))
        .setStyle(ButtonStyle.Primary);
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_nav:${user.id}:${cat}:${filtroAtual}:${anterior.id}:ant`)
        .setLabel('←')
        .setStyle(ButtonStyle.Secondary),
      botaoAcao,
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_previa:${user.id}:${cat}:${item.id}`)
        .setLabel('Prévia')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Secondary),
      botaoVoltarMenu(user.id),
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_nav:${user.id}:${cat}:${filtroAtual}:${proximo.id}:prox`)
        .setLabel('→')
        .setStyle(ButtonStyle.Secondary),
    ),
  );
  container.addActionRowComponents(selectFiltro(user.id, cat, item.id, filtroAtual));
  container.addActionRowComponents(selectIrDireto(user.id, cat, filtroAtual, lista, dados, item, nome));
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# Item ${indice + 1}/${lista.length} • Sua carteira: **${formatar(carteira.moedas)} ${nome}**`,
    ),
  );

  return { components: [container], files, flags };
}

// Prévia grande do item: /perfil e /saldo separados, com o item
// aplicado (o handler manda efêmero). Se a geração falhar, volta
// só o texto explicando — nunca quebra.
async function payloadPreviaItem(user, categoria, itemId, guildId = null) {
  const cat = CATEGORIAS_VITRINE[categoria] ? categoria : 'temas';
  const info = CATEGORIAS_VITRINE[cat];
  const item = itensDaCategoria(cat).find((i) => i.id === itemId)
    ?? itensDaCategoria(cat)[0];
  try {
    const { perfil, saldo } = await gerarCartoesPrevia(user, cat, item, guildId);
    const ehGif = perfil.toString('ascii', 0, 6) === 'GIF89a';
    return {
      content: `-# Prévia de **${item.nome}** (${info.singular}) no seu /perfil e /saldo — nada foi aplicado de verdade.`,
      files: [
        new AttachmentBuilder(perfil, { name: ehGif ? 'perfil-previa.gif' : 'perfil-previa.png' }),
        new AttachmentBuilder(saldo, { name: 'saldo-previa.png' }),
      ],
    };
  } catch (err) {
    console.error('[vitrine] Não consegui gerar a prévia do item:', err.message);
    return {
      content: `-# Não consegui gerar a prévia de **${item.nome}** agora. Tente de novo em instantes.`,
      files: [],
    };
  }
}

// Select menu dos fundos animados na prévia: DUPLICADO de
// painel.js menuFundos (mesmo customId menu_fundo:<executor> e
// mesmo formato de opção) de propósito — vitrine.js não importa
// painel.js nem vice-versa, para não criar require circular (o
// mesmo já acontece com emojiDeItem). Mexeu num, mexe no outro.
function menuFundosPrevia(userId, dados, nome, selecionadoId) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_fundo:${userId}`)
    .setPlaceholder('Escolha um fundo animado para ver a prévia')
    .addOptions(
      listarFundosAnimados().map((fundo) => {
        const equipado = dados?.fundoAnimadoEquipado === fundo.id;
        const possui = (dados?.fundosAnimados ?? []).includes(fundo.id);
        const situacao = equipado ? 'Em uso' : possui ? 'Possui' : 'Não possui';
        return new StringSelectMenuOptionBuilder()
          .setLabel(fundo.nome.slice(0, 100))
          .setValue(fundo.id)
          .setDescription(`${formatar(fundo.preco)} ${nome} • ${situacao}`.slice(0, 100))
          .setEmoji(emojiOption(fundo.emoji))
          .setDefault(fundo.id === selecionadoId);
      }),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Prévia de um fundo animado (Components V2 efêmero), na mesma
// mensagem da /loja: o GIF real do /perfil do usuário com o fundo
// escolhido aplicado SÓ nestes dados (nada é equipado de verdade),
// preço, situação, o select para trocar de fundo e Comprar/Usar/
// Usando + Desequipar + Voltar. fundoId inválido cai para o
// equipado ou o primeiro da lista; se o GIF falhar, o payload vai
// sem files, só texto — nunca quebra.
async function payloadFundoAnimado(user, fundoId, guildId = null, aviso = null) {
  const dados = getLojaUser(user.id);
  const carteira = getCarteira(user.id);
  const nome = nomeMoeda(guildId);
  const lista = listarFundosAnimados();
  const fundo = getFundoAnimado(fundoId)
    ?? getFundoAnimado(dados.fundoAnimadoEquipado)
    ?? lista[0];
  const indice = lista.findIndex((f) => f.id === fundo.id);
  const possui = (dados.fundosAnimados ?? []).includes(fundo.id);
  const equipado = dados.fundoAnimadoEquipado === fundo.id;
  const flags = MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral;

  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('brilho')} Fundos animados`),
  );

  let files = [];
  try {
    // Dados reais como em dadosPrevia (carteira, nível, daily, bio
    // e visual atual), mas com o fundo escolhido no lugar do
    // equipado — o /perfil vira GIF animado de verdade.
    const perfil = getPerfil(guildId, user.id);
    const daily = getDailyInfo(user.id);
    const visual = getVisualUsuario(user.id);
    const { gerarCardPerfil } = require('../../utils/perfilCard');
    const buffer = await gerarCardPerfil(user, {
      moedas: carteira.moedas,
      banco: carteira.banco,
      nomeMoeda: nome,
      nivel: perfil.nivel,
      xp: perfil.xp,
      necessario: xpParaProximoNivel(perfil.nivel),
      sequencia: daily.sequencia ?? 0,
      mensagens: perfil.mensagens ?? 0,
      bio: dados.bio,
      tema: visual.tema,
      mostrarYuna: visual.mostrarYuna,
      corFundo: visual.corFundo,
      corBarra: visual.corBarra,
      corCirculo: visual.corCirculo,
      fundoAnimado: fundo.id,
      bannerUrl: getBannerAtivo(user.id),
      bannerPronto: visual.bannerPronto ?? null,
      decoracao: visual.decoracao ?? dados.decoracaoEquipada ?? null,
    });
    const ehGif = buffer.toString('ascii', 0, 6) === 'GIF89a';
    const nomeArquivo = `fundo-previa-${fundo.id}.${ehGif ? 'gif' : 'png'}`;
    files = [new AttachmentBuilder(buffer, { name: nomeArquivo })];
    container.addMediaGalleryComponents(
      new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder()
          .setURL(`attachment://${nomeArquivo}`)
          .setDescription(`Prévia animada de ${fundo.nome} no seu /perfil`),
      ),
    );
  } catch (err) {
    console.error('[vitrine] Não consegui gerar a prévia do fundo, seguindo sem imagem:', err.message);
    files = [];
  }

  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## ${emojiText(fundo.emoji)} ${fundo.nome}\n`
      + (fundo.descricao ? `${fundo.descricao}\n` : '')
      + `• **Preço:** **${formatar(fundo.preco)} ${nome}**\n`
      + `◦ **Situação:** ${possui ? 'Comprado' : 'Não possui'}`
      + (equipado ? `\n◦ ${emojiText('status_on')} **Em uso** no seu /perfil` : '')
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuFundosPrevia(user.id, dados, nome, fundo.id));

  const botaoAcao = equipado
    ? new ButtonBuilder()
      .setCustomId(`btn_fundo_equipar:${fundo.id}:${user.id}`)
      .setLabel('Usando')
      .setEmoji(emojiOption('status_on'))
      .setStyle(ButtonStyle.Success)
      .setDisabled(true)
    : possui
      ? new ButtonBuilder()
        .setCustomId(`btn_fundo_equipar:${fundo.id}:${user.id}`)
        .setLabel('Usar')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Primary)
      : new ButtonBuilder()
        .setCustomId(`btn_fundo_comprar:${fundo.id}:${user.id}`)
        .setLabel('Comprar')
        .setEmoji(emojiOption('presente'))
        .setStyle(ButtonStyle.Primary);
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botaoAcao,
      new ButtonBuilder()
        .setCustomId(`btn_fundo_desequipar:${user.id}`)
        .setLabel('Desequipar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!dados.fundoAnimadoEquipado),
      new ButtonBuilder()
        .setCustomId(`btn_fundo_voltar:${user.id}`)
        .setLabel('Voltar')
        .setEmoji(emojiOption('brilho'))
        .setStyle(ButtonStyle.Secondary),
    ),
  );
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `-# Fundo ${indice + 1}/${lista.length} • Sua carteira: **${formatar(carteira.moedas)} ${nome}**`,
    ),
  );

  return { components: [container], files, flags };
}

module.exports = {
  CATEGORIAS_VITRINE,
  FILTROS_VITRINE,
  itensDaCategoria,
  estadoItem,
  filtrarItens,
  payloadVitrine,
  payloadPreviaItem,
  payloadFundoAnimado,
  gerarImagemPrevia,
};
