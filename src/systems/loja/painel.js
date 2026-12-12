// Painéis V2 da Loja da Kurova (Components V2, efêmeros).
// A /loja é o HUB ÚNICO de loja/inventário/banner/cor de fundo/ração
// do pet/fundos animados: um select menu no topo troca entre as
// seções "Comprar temas", "Fundos animados", "Ração do pet", "Meu
// inventário", "Banner personalizado", "Cor de fundo" e "Cores do
// perfil" (edit na mesma mensagem).
// /inventario e /banner não existem mais como
// comandos — tudo passa por aqui.
// Os botões viajam com o customId (btn_loja_*/btn_inv_*/btn_banner_*);
// quem responde é src/events/lojaInteractions.js.
// REGRA: Section SEMPRE com accessory — aqui só usamos TextDisplays
// e ActionRows, que não têm esse problema. Container com no máximo
// 10 componentes.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { listarTemas } = require('./temas');
const { getLojaUser, CORES_FUNDO, getCorFundo, CORES_PERFIL, PACOTES_RACAO } = require('./store');
const { listarFundosAnimados, getFundoAnimado } = require('./fundosAnimados');
const { PRECO_BANNER, podeDefinir, formatarTempoRestante } = require('./banner');

// Seções do hub da /loja: o select menu troca entre elas.
const SECOES_LOJA = {
  comprar: { label: 'Comprar temas', descricao: 'Temas para os seus cartões', emoji: 'presente' },
  fundos: { label: 'Fundos animados', descricao: 'Fundo animado do seu /perfil', emoji: 'brilho' },
  racao: { label: 'Ração do pet', descricao: 'Comida para alimentar seu pet', emoji: 'pata' },
  inventario: { label: 'Meu inventário', descricao: 'Temas, bio, banner e rações', emoji: 'caixa' },
  banner: { label: 'Banner personalizado', descricao: 'Sua imagem no topo do /perfil', emoji: 'quadro' },
  corfundo: { label: 'Cor de fundo', descricao: 'Cor do fundo do seu /perfil', emoji: 'formato' },
  cores: { label: 'Cores do perfil', descricao: 'Barra de XP e círculo do avatar', emoji: 'formato' },
};

// Nome da cor de fundo atual (ou "Padrão do tema", quando null).
function nomeCorFundo(corFundo) {
  if (!corFundo) return 'Padrão do tema';
  const cor = CORES_FUNDO.find((c) => c.hex.toLowerCase() === String(corFundo).toLowerCase());
  return cor ? `${cor.nome} (${cor.hex})` : 'Padrão do tema';
}

// Nome da cor da barra/círculo atual (ou "Padrão do tema").
function nomeCorPerfil(hex) {
  if (!hex) return 'Padrão do tema';
  const cor = CORES_PERFIL.find((c) => c.hex.toLowerCase() === String(hex).toLowerCase());
  return cor ? `${cor.nome} (${cor.hex})` : 'Padrão do tema';
}

// Select menu do hub. O customId carrega o executor — só ele navega
// (outro usuário recebe rejeição efêmera no handler).
function menuLoja(userId, secao) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_loja:${userId}`)
    .setPlaceholder('Escolha uma seção da loja')
    .addOptions(
      Object.entries(SECOES_LOJA).map(([valor, s]) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(s.label)
          .setValue(valor)
          .setDescription(s.descricao)
          .setEmoji(emojiOption(s.emoji))
          .setDefault(valor === secao),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Subtítulo do hub por seção. `nome` é o nome da moeda do servidor.
function subtituloSecao(secao, carteira, dados = null, nome = 'moedas') {
  if (secao === 'fundos') {
    const equipado = getFundoAnimado(dados?.fundoAnimadoEquipado);
    return `Fundo animado atrás do seu /perfil — pague com a carteira e o fundo é seu para sempre.\nSua carteira: **${formatar(carteira.moedas)} ${nome}** • **Equipado:** **${equipado ? equipado.nome : 'nenhum'}**`;
  }
  if (secao === 'racao') {
    return `Ração para alimentar seu pet no /pet — pague com a carteira.\nSua carteira: **${formatar(carteira.moedas)} ${nome}** • **Rações:** **${dados?.racoes ?? 0}**`;
  }
  if (secao === 'inventario') {
    return 'O que você já comprou — equipar temas, Kurova no fundo, bio, banner e rações do pet.';
  }
  if (secao === 'banner') {
    return `Banner personalizado do seu /perfil — **${formatar(PRECO_BANNER)} ${nome}** por mudança, cooldown de 1h.`;
  }
  if (secao === 'corfundo') {
    return `Cor do fundo do seu /perfil — grátis, cooldown de 5 min.\n**Atual:** **${nomeCorFundo(dados?.corFundo)}**`;
  }
  if (secao === 'cores') {
    return `Cor da barra de XP e do círculo do avatar do seu /perfil — grátis, cooldown de 5 min em cada uma.`;
  }
  return `Temas para os seus cartões — pague com a carteira e o tema é seu para sempre.\nSua carteira: **${formatar(carteira.moedas)} ${nome}**\n-# Equipar um tema aplica ele inteiro: o fundo do /perfil volta a ser o do tema (a cor de fundo pode ser escolhida de novo depois, grátis).`;
}

// Uma linha por tema: nome, preço (ou GRÁTIS), descrição e estado
// (Equipado / Possui / preço). O botão de cada tema vai na ActionRow.
function linhaTema(tema, dados, nome = 'moedas') {
  const equipado = dados.equippedTheme === tema.id;
  const possui = tema.id === 'padrao' || dados.owned.includes(tema.id);
  const estado = equipado
    ? `${emojiText('status_on')} **Equipado**`
    : possui
      ? `${emojiText('caixa')} Possui — pode equipar`
      : tema.preco === 0
        ? 'Grátis'
        : `**${formatar(tema.preco)} ${nome}**`;
  return `**${tema.nome}** — ${tema.descricao}\n-# ${estado}`;
}

function botaoTema(tema, dados) {
  const equipado = dados.equippedTheme === tema.id;
  const possui = tema.id === 'padrao' || dados.owned.includes(tema.id);
  const botao = new ButtonBuilder()
    .setCustomId(`btn_loja_equipar:${tema.id}`)
    .setLabel(tema.nome)
    .setEmoji(emojiOption('quadro'));
  if (equipado) {
    return botao.setStyle(ButtonStyle.Success).setDisabled(true);
  }
  if (possui) {
    return botao.setStyle(ButtonStyle.Secondary);
  }
  return botao
    .setCustomId(`btn_loja_comprar:${tema.id}`)
    .setStyle(ButtonStyle.Primary);
}

// Botão Atualizar do hub: recarrega a seção atual com dados frescos
// (saldo, temas, cores, banner) sem fechar e reabrir a /loja. O
// customId carrega a seção e o executor — só ele clica (handler em
// lojaInteractions.js). Entra na última linha de botões da seção
// para não estourar o limite de 10 componentes do container.
function botaoAtualizarLoja(userId, secao) {
  return new ButtonBuilder()
    .setCustomId(`btn_loja_atualizar:${secao}:${userId}`)
    .setLabel('Atualizar')
    .setEmoji(emojiOption('atualizar'))
    .setStyle(ButtonStyle.Secondary);
}

// Conteúdo da seção "Comprar temas" (lista + botões de compra/equipar).
function conteudoComprar(container, userId, dados, nome = 'moedas') {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      listarTemas().map((t) => linhaTema(t, dados, nome)).join('\n\n'),
    ),
  );
  // No máximo 5 botões por linha (são 6 temas com a Obsidiana).
  const botoes = [...listarTemas().map((t) => botaoTema(t, dados)), botaoAtualizarLoja(userId, 'comprar')];
  for (let i = 0; i < botoes.length; i += 5) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(botoes.slice(i, i + 5)),
    );
  }
}

// Conteúdo da seção "Fundos animados": os 3 fundos prontos (1.500
// moedas cada), estado de cada um (Equipado / Possui / preço) e um
// botão por fundo + Desequipar + Atualizar. Comprar passa pela
// confirmação (containerConfirmarFundo), igual aos temas; equipar e
// desequipar são grátis, um equipado por vez.
function conteudoFundos(container, userId, dados, nome = 'moedas', aviso = null) {
  const linhas = listarFundosAnimados().map((fundo) => {
    const equipado = dados.fundoAnimadoEquipado === fundo.id;
    const possui = (dados.fundosAnimados ?? []).includes(fundo.id);
    const estado = equipado
      ? `${emojiText('status_on')} **Equipado** — seu /perfil está animado`
      : possui
        ? `${emojiText('caixa')} Possui — pode equipar`
        : `**${formatar(fundo.preco)} ${nome}**`;
    return `• **${fundo.nome}** — ${fundo.descricao}\n  ◦ ${estado}`;
  });
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${linhas.join('\n')}\n`
      + `-# Com um fundo equipado, o /perfil vira uma imagem animada. Banner, tema e cores continuam por cima; sem fundo equipado, o /perfil volta ao normal.`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  const botoes = listarFundosAnimados().map((fundo) => {
    const equipado = dados.fundoAnimadoEquipado === fundo.id;
    const possui = (dados.fundosAnimados ?? []).includes(fundo.id);
    const botao = new ButtonBuilder()
      .setLabel(fundo.nome)
      .setEmoji(emojiOption(fundo.emoji));
    if (equipado) {
      return botao
        .setCustomId(`btn_fundo_equipar:${fundo.id}:${userId}`)
        .setStyle(ButtonStyle.Success)
        .setDisabled(true);
    }
    if (possui) {
      return botao
        .setCustomId(`btn_fundo_equipar:${fundo.id}:${userId}`)
        .setStyle(ButtonStyle.Secondary);
    }
    return botao
      .setCustomId(`btn_fundo_comprar:${fundo.id}:${userId}`)
      .setStyle(ButtonStyle.Primary);
  });
  botoes.push(
    new ButtonBuilder()
      .setCustomId(`btn_fundo_desequipar:${userId}`)
      .setLabel('Desequipar')
      .setEmoji(emojiOption('status_off'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(!dados.fundoAnimadoEquipado),
    botaoAtualizarLoja(userId, 'fundos'),
  );
  container.addActionRowComponents(new ActionRowBuilder().addComponents(botoes));
}

// Conteúdo da seção "Ração do pet": pacotes com desconto por
// volume, estoque atual e um botão por pacote (com o executor no
// customId — só ele compra). A compra passa pela confirmação
// (containerConfirmarRacao), igual aos temas. Pode comprar sem ter
// pet: o estoque fica guardado.
function conteudoRacao(container, userId, dados, nome = 'moedas', aviso = null) {
  const linhas = PACOTES_RACAO.map((pacote) => {
    const rotulo = pacote.quantidade === 1 ? '1 ração' : `${pacote.quantidade} rações`;
    const detalhe = pacote.quantidade === 1
      ? 'Para alimentar seu pet uma vez.'
      : `Sai por ${formatar(pacote.preco / pacote.quantidade)} ${nome} cada — economiza ${formatar(pacote.quantidade * PACOTES_RACAO[0].preco - pacote.preco)}.`;
    return `• **${rotulo}** — **${formatar(pacote.preco)} ${nome}**\n  ◦ ${detalhe}`;
  });
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${linhas.join('\n')}\n`
      + `-# Seu estoque: ${dados.racoes ?? 0} ${(dados.racoes ?? 0) === 1 ? 'ração' : 'rações'} • Alimentar no /pet consome 1 ração.`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      ...PACOTES_RACAO.map((pacote) => new ButtonBuilder()
        .setCustomId(`btn_racao_comprar:${pacote.id}:${userId}`)
        .setLabel(`Comprar ${pacote.quantidade} (${formatar(pacote.preco)})`)
        .setEmoji(emojiOption('pata'))
        .setStyle(ButtonStyle.Primary)),
      botaoAtualizarLoja(userId, 'racao'),
    ),
  );
}

// Conteúdo da seção "Meu inventário" (status, temas possuídos, Kurova,
// bio e banner). O botão "Definir banner" abre a seção do banner.
function conteudoInventario(container, userId, dados) {
  const temas = listarTemas();
  const equipado = temas.find((t) => t.id === dados.equippedTheme) ?? temas[0];
  const possuidos = temas.filter((t) => t.id === 'padrao' || dados.owned.includes(t.id));
  const banner = dados.customBanner;
  const statusBanner = !banner
    ? 'nenhum (o /perfil usa o banner do tema)'
    : banner.ativo
      ? 'ativo no seu /perfil'
      : 'salvo, mas desativado (dá pra usar de novo de graça)';
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Tema equipado:** **${equipado.nome}**\n`
      + `**Kurova no fundo dos cartões:** **${dados.mostrarYuna ? 'ligada' : 'desligada'}**\n`
      + `**Bio:** ${dados.bio ? `“${dados.bio}”` : 'nenhuma (o /perfil mostra a frase padrão)'}\n`
      + `**Banner personalizado:** **${statusBanner}**\n`
      + `**Cor de fundo do /perfil:** **${nomeCorFundo(dados.corFundo)}**\n`
      + `**Cor da barra de XP:** **${nomeCorPerfil(dados.corBarra)}**\n`
      + `**Cor do círculo do avatar:** **${nomeCorPerfil(dados.corCirculo)}**\n`
      + `**Rações do pet:** **${dados.racoes ?? 0}**\n`
      + `**Fundo animado:** **${getFundoAnimado(dados.fundoAnimadoEquipado)?.nome ?? 'nenhum'}**${(dados.fundosAnimados ?? []).length ? ` (${dados.fundosAnimados.length} ${dados.fundosAnimados.length === 1 ? 'comprado' : 'comprados'} — equipar na seção Fundos animados)` : ''}\n\n`
      // Lista de temas no mesmo bloco: com os 6 temas possuídos, um
      // bloco separado estourava o limite de 10 componentes.
      + possuidos.map((t) => `${t.id === dados.equippedTheme ? `${emojiText('status_on')} ` : ''}**${t.nome}**${t.id === dados.equippedTheme ? ' — equipado' : ''}`).join('\n'),
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  // Linha(s) de equipar: um botão por tema possuído (menos o equipado)
  // + Desequipar. No máximo 5 botões por linha.
  const botoesEquipar = possuidos
    .filter((t) => t.id !== dados.equippedTheme)
    .map((t) => new ButtonBuilder()
      .setCustomId(`btn_inv_equipar:${t.id}`)
      .setLabel(`Equipar ${t.nome}`)
      .setEmoji(emojiOption('quadro'))
      .setStyle(ButtonStyle.Secondary));
  botoesEquipar.push(
    new ButtonBuilder()
      .setCustomId('btn_inv_desequipar')
      .setLabel('Desequipar')
      .setEmoji(emojiOption('status_off'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(dados.equippedTheme === 'padrao'),
  );
  for (let i = 0; i < botoesEquipar.length; i += 5) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(botoesEquipar.slice(i, i + 5)),
    );
  }
  // Linha de ações: Kurova, bio.
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_inv_yuna')
        .setLabel(dados.mostrarYuna ? 'Tirar a Kurova do fundo' : 'Colocar a Kurova no fundo')
        .setEmoji(emojiOption('toggle'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_inv_bio')
        .setLabel('Definir bio')
        .setEmoji(emojiOption('msg'))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_inv_bio_remover')
        .setLabel('Remover bio')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!dados.bio),
    ),
  );
  // Linha do banner: abrir a seção do banner, remover (grátis, volta
  // ao tema) e usar o banner já salvo (grátis).
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_definir')
        .setLabel('Definir banner')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_remover')
        .setLabel('Remover banner')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!banner?.ativo),
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_usar')
        .setLabel('Usar meu banner')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!banner || banner.ativo),
      botaoAtualizarLoja(userId, 'inventario'),
    ),
  );
}

// Conteúdo da seção "Banner personalizado": status, preço/cooldown e
// as 4 ações (enviar imagem, URL, remover, usar o salvo).
function conteudoBanner(container, userId, dados, carteira, nome = 'moedas') {
  const banner = dados.customBanner;
  const statusBanner = !banner
    ? 'nenhum (o /perfil usa o banner do tema)'
    : banner.ativo
      ? 'ativo no seu /perfil'
      : 'salvo, mas desativado (dá pra usar de novo de graça)';
  const cooldown = podeDefinir(userId);
  const linhaCooldown = cooldown.ok
    ? 'Você pode trocar o banner agora.'
    : `Troca de novo em: **${formatarTempoRestante(cooldown.faltaMs)}**`;
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Banner personalizado:** **${statusBanner}**\n`
      + `Preço por mudança: **${formatar(PRECO_BANNER)} ${nome}** • Cooldown: **1h**\n`
      + `${linhaCooldown}\n`
      + `**Sua carteira:** **${formatar(carteira.moedas)} ${nome}**`,
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_banner_enviar')
        .setLabel('Enviar imagem')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_banner_url')
        .setLabel('Usar URL')
        .setEmoji(emojiOption('mundo'))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_banner_remover')
        .setLabel('Remover banner')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!banner?.ativo),
      new ButtonBuilder()
        .setCustomId('btn_banner_usar')
        .setLabel('Usar meu banner')
        .setEmoji(emojiOption('atualizar'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!banner || banner.ativo),
      botaoAtualizarLoja(userId, 'banner'),
    ),
  );
}

// Select menu da cor de fundo do /perfil: 8 cores escuras +
// "Padrão do tema" (volta ao fundo do tema equipado, grátis).
// O customId carrega o executor — só ele escolhe.
function menuCorFundo(userId, corAtualHex) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_corfundo:${userId}`)
    .setPlaceholder('Escolha a cor do fundo do seu /perfil')
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('Padrão do tema')
        .setValue('padrao')
        .setDescription('O fundo do tema equipado')
        .setEmoji(emojiOption('atualizar'))
        .setDefault(!corAtualHex),
      ...CORES_FUNDO.map((c) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(c.nome)
          .setValue(c.id)
          .setDescription(`${c.descricao} (${c.hex})`)
          .setEmoji(emojiOption('formato'))
          .setDefault(corAtualHex?.toLowerCase() === c.hex.toLowerCase()),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Conteúdo da seção "Cor de fundo": a cor atual, o aviso (ex.:
// cooldown) e o select menu com as cores. Trocar é grátis.
function conteudoCorFundo(container, userId, dados, aviso = null) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Cor atual:** **${nomeCorFundo(dados.corFundo)}**\n`
      + `-# Só o fundo do cartão muda — o banner (tema ou personalizado), as pílulas e os textos continuam iguais. Trocar é grátis, com cooldown de 5 min. Voltar ao padrão do tema também é grátis e não entra no cooldown.`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(menuCorFundo(userId, dados.corFundo));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, 'corfundo')),
  );
}

// Select menu de uma cor do perfil (barra ou círculo): 8 cores +
// "Padrão do tema". O customId carrega o executor — só ele escolhe.
function menuCorPerfil(userId, tipo, corAtualHex) {
  const rotulo = tipo === 'barra' ? 'barra de XP' : 'círculo do avatar';
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_cor${tipo}:${userId}`)
    .setPlaceholder(`Escolha a cor da ${rotulo} do seu /perfil`)
    .addOptions(
      new StringSelectMenuOptionBuilder()
        .setLabel('Padrão do tema')
        .setValue('padrao')
        .setDescription('Segue a cor do tema equipado')
        .setEmoji(emojiOption('atualizar'))
        .setDefault(!corAtualHex),
      ...CORES_PERFIL.map((c) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(c.nome)
          .setValue(c.id)
          .setDescription(`${c.descricao} (${c.hex})`)
          .setEmoji(emojiOption('formato'))
          .setDefault(corAtualHex?.toLowerCase() === c.hex.toLowerCase()),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Conteúdo da seção "Cores do perfil": valores atuais, aviso
// (ex.: cooldown) e os dois select menus. Trocar é grátis.
function conteudoCores(container, userId, dados, aviso = null) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `**Cor da barra de XP:** **${nomeCorPerfil(dados.corBarra)}**\n`
      + `**Cor do círculo do avatar:** **${nomeCorPerfil(dados.corCirculo)}**\n`
      + `-# A cor escolhida vence a do tema e fica mesmo trocando de tema. Trocar é grátis, com cooldown de 5 min em cada uma. Voltar ao padrão do tema também é grátis e não entra no cooldown.`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(menuCorPerfil(userId, 'barra', dados.corBarra));
  container.addActionRowComponents(menuCorPerfil(userId, 'circulo', dados.corCirculo));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, 'cores')),
  );
}

// Hub da /loja: título + select menu (sempre visível) + a seção.
// `secao` é 'comprar' | 'fundos' | 'racao' | 'inventario' |
// 'banner' | 'corfundo' | 'cores'.
// `aviso` (opcional) é uma linha de aviso dentro da seção.
// `guildId` (opcional) é o servidor — o nome da moeda dele aparece
// nos preços e saldos; sem ele (DM), usa "moedas".
function containerLojaHub(userId, secao = 'comprar', aviso = null, guildId = null) {
  const secaoValida = SECOES_LOJA[secao] ? secao : 'comprar';
  const dados = getLojaUser(userId);
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Loja da Kurova`),
    new TextDisplayBuilder().setContent(subtituloSecao(secaoValida, carteira, dados, nome)),
  );
  container.addActionRowComponents(menuLoja(userId, secaoValida));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (secaoValida === 'fundos') {
    conteudoFundos(container, userId, dados, nome, aviso);
  } else if (secaoValida === 'racao') {
    conteudoRacao(container, userId, dados, nome, aviso);
  } else if (secaoValida === 'inventario') {
    conteudoInventario(container, userId, dados);
  } else if (secaoValida === 'banner') {
    conteudoBanner(container, userId, dados, carteira, nome);
  } else if (secaoValida === 'corfundo') {
    conteudoCorFundo(container, userId, dados, aviso);
  } else if (secaoValida === 'cores') {
    conteudoCores(container, userId, dados, aviso);
  } else {
    conteudoComprar(container, userId, dados, nome);
  }
  return container;
}

// /loja: o hub na seção "Comprar temas" (compat: o comando e os
// testes antigos usam containerLoja).
function containerLoja(userId, guildId = null) {
  return containerLojaHub(userId, 'comprar', null, guildId);
}

// /inventario antigo: o hub na seção "Meu inventário" (compat).
function containerInventario(userId, guildId = null) {
  return containerLojaHub(userId, 'inventario', null, guildId);
}

// Confirmação de compra: preço, saldo antes/depois e os botões.
// `ts` é o carimbo de criação (a confirmação expira em 5 minutos).
function containerConfirmarCompra(userId, tema, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `**${tema.nome}** — ${tema.descricao}\n`
      + `**Preço:** **${formatar(tema.preco)} ${nome}**\n`
      + `**Sua carteira:** **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - tema.preco)} ${nome}**\n`
      + `-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar.`,
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_loja_confirmar:${userId}:${tema.id}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('btn_loja_cancelar')
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação de compra de fundo animado: fundo, preço e saldo
// antes/depois. `ts` é o carimbo de criação (expira em 5 minutos,
// igual aos temas). Cancelar volta para a seção dos fundos.
function containerConfirmarFundo(userId, fundo, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('brilho')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `**${fundo.nome}** — ${fundo.descricao}\n`
      + `**Preço:** **${formatar(fundo.preco)} ${nome}**\n`
      + `**Sua carteira:** **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - fundo.preco)} ${nome}**\n`
      + `-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar. Equipar depois é grátis.`,
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_fundo_confirmar:${userId}:${fundo.id}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`btn_fundo_cancelar:${userId}`)
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação de compra de ração: pacote, preço, saldo e estoque
// antes/depois. `ts` é o carimbo de criação (expira em 5 minutos,
// igual aos temas). Cancelar volta para a seção da ração.
function containerConfirmarRacao(userId, pacote, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const dados = getLojaUser(userId);
  const nome = nomeMoeda(guildId);
  const rotulo = pacote.quantidade === 1 ? '1 ração do pet' : `${pacote.quantidade} rações do pet`;
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('pata')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `**${rotulo}**\n`
      + `**Preço:** **${formatar(pacote.preco)} ${nome}**\n`
      + `**Sua carteira:** **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - pacote.preco)} ${nome}**\n`
      + `**Seu estoque:** **${dados.racoes}** → **${dados.racoes + pacote.quantidade} ${(dados.racoes + pacote.quantidade) === 1 ? 'ração' : 'rações'}**\n`
      + `-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar.`,
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_racao_confirmar:${userId}:${pacote.id}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`btn_racao_cancelar:${userId}`)
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação do banner personalizado: dimensões, tamanho, preço e
// saldo antes/depois. `ts` é o carimbo de criação (expira em 5 min).
function containerConfirmarBanner(userId, info, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const tamanho = info.bytes >= 1024 * 1024
    ? `${(info.bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.max(1, Math.round(info.bytes / 1024))} KB`;
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('quadro')} Confirmar banner`),
    new TextDisplayBuilder().setContent(
      `**Imagem reconhecida:** **${info.largura}×${info.altura}** (${tamanho})\n`
      + `**Preço:** **${formatar(PRECO_BANNER)} ${nome}**\n`
      + `**Sua carteira:** **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - PRECO_BANNER)} ${nome}**\n`
      + `-# O banner vai para o topo do seu /perfil, no lugar do banner do tema. Expira em 5 minutos. O saldo e o cooldown são conferidos de novo na hora de confirmar.`
      + (info.aviso ? `\n-# ${info.aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_banner_confirmar:${userId}:${ts}`)
        .setLabel('Confirmar banner')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('btn_banner_cancelar')
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Mensagem simples em container V2 (para editar mensagens V2 sem o
// campo `content`, que o Discord proíbe — erro 50035).
function containerTexto(texto, guildId = null) {
  return new ContainerBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(texto),
    );
}

// Mensagem simples em container V2 com botão "Voltar à loja" — para
// os estados transitórios do banner (sucesso, cancelado, expirado)
// não deixarem o usuário sem saída para o hub.
// `voltar` (opcional) troca o botão de retorno: { customId, label,
// emoji } — ex.: voltar para a seção da ração depois da compra.
// `voltar.equiparFundo` ({ id, userId }) adiciona o botão "Equipar
// agora" do fundo animado recém-comprado, igual ao dos temas.
function containerTextoComVoltar(texto, temaId = null, guildId = null, voltar = null) {
  const container = containerTexto(texto, guildId);
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(voltar?.customId ?? 'btn_loja_voltar')
      .setLabel(voltar?.label ?? 'Voltar à loja')
      .setEmoji(emojiOption(voltar?.emoji ?? 'presente'))
      .setStyle(ButtonStyle.Secondary),
  );
  if (temaId) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_loja_equipar:${temaId}`)
        .setLabel('Equipar agora')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Primary),
    );
  }
  if (voltar?.equiparFundo) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_fundo_equipar:${voltar.equiparFundo.id}:${voltar.equiparFundo.userId}`)
        .setLabel('Equipar agora')
        .setEmoji(emojiOption('brilho'))
        .setStyle(ButtonStyle.Primary),
    );
  }
  container.addActionRowComponents(row);
  return container;
}

// Aviso transitório DENTRO do hub (ex.: instruções do "Enviar
// imagem", tempo esgotado): o texto + o select menu, para o usuário
// poder navegar para outra seção sem ficar preso.
function containerHubAviso(userId, secao, texto, guildId = null) {
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
  container.addActionRowComponents(menuLoja(userId, secao));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, SECOES_LOJA[secao] ? secao : 'comprar')),
  );
  return container;
}

module.exports = {
  SECOES_LOJA,
  menuLoja,
  menuCorFundo,
  nomeCorFundo,
  menuCorPerfil,
  nomeCorPerfil,
  containerLojaHub,
  containerLoja,
  containerConfirmarCompra,
  containerConfirmarFundo,
  containerConfirmarRacao,
  containerConfirmarBanner,
  containerTexto,
  containerTextoComVoltar,
  containerHubAviso,
  containerInventario,
  botaoAtualizarLoja,
};
