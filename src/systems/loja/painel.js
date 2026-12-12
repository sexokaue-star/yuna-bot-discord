// Painéis V2 da Loja da Kurova (Components V2, efêmeros).
// A /loja é o HUB ÚNICO: um select menu no topo ("Selecione uma
// categoria") troca entre Início, Temas, Banners, Decorações,
// Personalizados, Presets, Meu inventário e Ração do pet (edit na
// mesma mensagem). Temas/Banners/Decorações são VITRINE (um item por
// vez, com prévia — src/systems/loja/vitrine.js, assíncrono): aqui
// essas seções devolvem só um container de transição válido, e o
// handler (src/events/lojaInteractions.js) responde com a vitrine.
// "Personalizados" agrupa as subáreas antigas (fundos animados,
// banner próprio, cor de fundo, cores do perfil, corvo/bio) nas
// seções internas 'pers-fundos' | 'pers-banner' | 'pers-corfundo' |
// 'pers-cores' | 'pers-geral' — os customIds desses fluxos são os
// mesmos de sempre (menu_fundo:*, btn_fundo_*, btn_banner_*,
// menu_corfundo:,
// menu_corbarra:, menu_corcirculo:, btn_inv_yuna, btn_inv_bio*).
// Compat: seções antigas continuam aceitas — 'comprar' vira 'temas',
// 'fundos'/'banner'/'corfundo'/'cores' viram a subárea pers-*.
// REGRA: Section SEMPRE com accessory — aqui só usamos TextDisplays
// e ActionRows, que não têm esse problema. Container com no máximo
// 10 componentes e SEM accent (visual padrão do Discord).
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
const { listarTemas, getTema } = require('./temas');
const store = require('./store');
const {
  getLojaUser,
  CORES_FUNDO,
  CORES_PERFIL,
  PACOTES_RACAO,
} = store;
const { listarFundosAnimados, getFundoAnimado } = require('./fundosAnimados');
const { PRECO_BANNER, podeDefinir, formatarTempoRestante } = require('./banner');

// Presets (store.js novo): 2 slots grátis, slot extra pago, teto de
// 8. Os fallbacks mantêm o painel de pé se o store ainda não tiver
// os exports (workers em paralelo).
const PRESETS_GRATIS = store.PRESETS_GRATIS ?? 2;
const PRECO_SLOT_PRESET = store.PRECO_SLOT_PRESET ?? 1000;
const MAX_PRESETS = store.MAX_PRESETS ?? 8;

function limitePresetsDe(dados) {
  if (typeof store.limitePresets === 'function') {
    try {
      const limite = store.limitePresets(dados);
      if (Number.isFinite(limite)) return limite;
    } catch { /* cai no cálculo local */ }
  }
  const comprados = Number.isFinite(dados?.slotsPresetComprados)
    ? Math.max(0, Math.floor(dados.slotsPresetComprados))
    : 0;
  return Math.min(MAX_PRESETS, PRESETS_GRATIS + comprados);
}

// Catálogo de banners prontos/decorações (catalogo.js, worker em
// paralelo): require preguiçoso com fallback — o painel não pode
// quebrar se o arquivo ainda não existir; sem ele, os nomes caem
// para o id cru.
function catalogo() {
  try {
    return require('./catalogo');
  } catch {
    return null;
  }
}

function nomeBannerPronto(id) {
  const item = catalogo()?.getBannerPronto?.(id);
  return item?.nome ?? id;
}

function nomeDecoracao(id) {
  const item = catalogo()?.getDecoracao?.(id);
  return item?.nome ?? id;
}

// Categorias do hub da /loja: o select menu troca entre elas.
const SECOES_LOJA = {
  inicio: { label: 'Início', descricao: 'Boas-vindas e categorias da loja', emoji: 'presente' },
  temas: { label: 'Temas', descricao: 'Temas para os seus cartões', emoji: 'formato' },
  banners: { label: 'Banners', descricao: 'Banners prontos para o /perfil', emoji: 'quadro' },
  decoracoes: { label: 'Decorações', descricao: 'Enfeites para os seus cartões', emoji: 'estrela' },
  personalizados: { label: 'Personalizados', descricao: 'Fundos, banner próprio, cores e bio', emoji: 'brilho' },
  presets: { label: 'Presets', descricao: 'Salve e reaplique seu visual inteiro', emoji: 'caixa' },
  inventario: { label: 'Meu inventário', descricao: 'Tudo que você já tem', emoji: 'lista' },
  racao: { label: 'Ração do pet', descricao: 'Comida para alimentar seu pet', emoji: 'pata' },
};

// Seções internas de "Personalizados" e o mapa de compat das
// seções antigas (handler/testes antigos continuam funcionando).
const SECOES_PERS = ['pers-geral', 'pers-fundos', 'pers-banner', 'pers-corfundo', 'pers-cores'];
const ALIAS_SECOES = {
  comprar: 'temas',
  fundos: 'pers-fundos',
  banner: 'pers-banner',
  corfundo: 'pers-corfundo',
  cores: 'pers-cores',
  personalizados: 'pers-geral',
};

// Normaliza qualquer seção (nova, antiga ou inválida) para uma
// seção interna válida do hub.
function normalizarSecaoLoja(secao) {
  if (SECOES_PERS.includes(secao)) return secao;
  if (ALIAS_SECOES[secao]) return ALIAS_SECOES[secao];
  if (SECOES_LOJA[secao]) return secao;
  return 'inicio';
}

// Categoria do select correspondente a uma seção interna (as
// subáreas pers-* marcam "Personalizados" como selecionada).
function categoriaDaSecao(secao) {
  const interna = normalizarSecaoLoja(secao);
  return interna.startsWith('pers-') ? 'personalizados' : interna;
}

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

// Emoji de um item do catálogo: chave conhecida vira o emoji da
// aplicação; unicode cru passa direto; resto cai no padrão.
function emojiDeItem(item, padrao = 'presente') {
  const bruto = item?.emoji;
  if (typeof bruto === 'string' && bruto) {
    const opcao = emojiOption(bruto);
    if (opcao) return opcao;
    if (!/^[a-z0-9_]+$/i.test(bruto)) return bruto;
  }
  return emojiOption(padrao);
}

// Select menu do hub. O customId carrega o executor — só ele navega
// (outro usuário recebe rejeição efêmera no handler).
function menuLoja(userId, secao) {
  const categoria = categoriaDaSecao(secao);
  const menu = new StringSelectMenuBuilder()
    .setCustomId(`menu_loja:${userId}`)
    .setPlaceholder('Selecione uma categoria')
    .addOptions(
      Object.entries(SECOES_LOJA).map(([valor, s]) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(s.label)
          .setValue(valor)
          .setDescription(s.descricao)
          .setEmoji(emojiOption(s.emoji))
          .setDefault(valor === categoria),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Botão Atualizar do hub: recarrega a seção atual com dados frescos
// sem fechar e reabrir a /loja. O customId carrega a seção (interna,
// ex.: 'pers-fundos') e o executor — só ele clica.
function botaoAtualizarLoja(userId, secao) {
  return new ButtonBuilder()
    .setCustomId(`btn_loja_atualizar:${normalizarSecaoLoja(secao)}:${userId}`)
    .setLabel('Atualizar')
    .setEmoji(emojiOption('atualizar'))
    .setStyle(ButtonStyle.Secondary);
}

// Botão de navegação direta para outra seção/categoria do hub
// (inventário e subáreas de Personalizados usam o mesmo formato).
function botaoIrLoja(userId, secao, label, emoji) {
  return new ButtonBuilder()
    .setCustomId(`btn_loja_ir:${secao}:${userId}`)
    .setLabel(label)
    .setEmoji(emojiOption(emoji))
    .setStyle(ButtonStyle.Secondary);
}

// Status do banner personalizado (arquivo salvo na loja).
function statusBannerPersonalizado(dados) {
  const banner = dados.customBanner;
  if (!banner) return 'nenhum (o /perfil usa o banner do tema)';
  return banner.ativo
    ? 'ativo no seu /perfil'
    : 'salvo, mas desativado (dá pra usar de novo de graça)';
}

// Banner em uso no /perfil: pronto comprado, personalizado ou o do
// tema (bannerEquipado null/'tema' = banner do tema equipado).
function rotuloBannerEquipado(dados) {
  const equipado = dados.bannerEquipado;
  if (equipado === 'personalizado') return `Personalizado (${statusBannerPersonalizado(dados)})`;
  if (equipado && equipado !== 'tema') return nomeBannerPronto(equipado);
  if (dados.customBanner?.ativo) return 'Personalizado (ativo no seu /perfil)';
  return 'Do tema equipado';
}

// Decoração em uso (null/'nenhuma' = nenhuma).
function rotuloDecoracaoEquipada(dados) {
  const equipada = dados.decoracaoEquipada;
  if (!equipada || equipada === 'nenhuma') return 'Nenhuma';
  return nomeDecoracao(equipada);
}

// Resumo curto do visual salvo num preset. Os campos espelham o
// visual do usuário (tema/banner/decoração/cores/corvo/fundo) e são
// lidos de forma defensiva: id cru, objeto ou ausência viram texto.
function resumoVisual(visual) {
  if (!visual || typeof visual !== 'object') return 'visual salvo';
  const partes = [];
  const temaId = visual.equippedTheme
    ?? (typeof visual.tema === 'string' ? visual.tema : visual.tema?.id);
  if (temaId) partes.push(`tema ${getTema(temaId).nome}`);
  const banner = visual.bannerEquipado ?? visual.bannerPronto;
  const bannerId = typeof banner === 'string' ? banner : banner?.id;
  if (bannerId === 'personalizado') partes.push('banner personalizado');
  else if (bannerId && bannerId !== 'tema') partes.push(`banner ${nomeBannerPronto(bannerId)}`);
  const decoracao = typeof visual.decoracao === 'string'
    ? visual.decoracao
    : (visual.decoracaoEquipada ?? visual.decoracao?.id);
  if (decoracao && decoracao !== 'nenhuma') partes.push(`decoração ${nomeDecoracao(decoracao)}`);
  const fundo = typeof visual.fundoAnimado === 'string'
    ? visual.fundoAnimado
    : (visual.fundoAnimadoEquipado ?? visual.fundoAnimado?.id);
  if (fundo) partes.push(`fundo ${getFundoAnimado(fundo)?.nome ?? fundo}`);
  if (visual.corFundo) partes.push(`fundo ${nomeCorFundo(visual.corFundo)}`);
  if (visual.mostrarYuna === false) partes.push('sem o corvo');
  return partes.length ? partes.join(' • ') : 'visual padrão';
}

// Subtítulo do hub por seção. `nome` é o nome da moeda do servidor.
function subtituloSecao(secao, carteira, dados, nome, userId, nomeUsuario) {
  const saldo = `Sua carteira: **${formatar(carteira.moedas)} ${nome}**`;
  if (secao === 'inicio') {
    const quem = nomeUsuario ? `**${nomeUsuario}**` : `<@${userId}>`;
    return `Bem-vindo(a) à loja, ${quem}! Aqui você deixa seus cartões com a sua cara.\n${saldo}`;
  }
  if (secao === 'temas' || secao === 'banners' || secao === 'decoracoes') {
    const rotulo = SECOES_LOJA[secao].label;
    return `${rotulo} um por um, com prévia no seu /perfil e /saldo antes de comprar.\n${saldo}`;
  }
  if (secao === 'pers-geral') {
    return `Seu visual do seu jeito: fundos animados, banner próprio, cores, corvo e bio.\n${saldo}`;
  }
  if (secao === 'pers-fundos') {
    const equipado = getFundoAnimado(dados?.fundoAnimadoEquipado);
    return `Fundo animado atrás do seu /perfil — pague com a carteira e o fundo é seu para sempre.\n${saldo} • **Equipado:** **${equipado ? equipado.nome : 'nenhum'}**`;
  }
  if (secao === 'pers-banner') {
    return `Banner personalizado do seu /perfil — **${formatar(PRECO_BANNER)} ${nome}** por mudança, cooldown de 1h.`;
  }
  if (secao === 'pers-corfundo') {
    return `Cor do fundo do seu /perfil — grátis, cooldown de 5 min.\n**Atual:** **${nomeCorFundo(dados?.corFundo)}**`;
  }
  if (secao === 'pers-cores') {
    return 'Cor da barra de XP e do círculo do avatar do seu /perfil — grátis, cooldown de 5 min em cada uma.';
  }
  if (secao === 'presets') {
    const usados = (dados?.presets ?? []).length;
    return `Presets guardam seu visual inteiro (tema, banner, decoração, cores) para reaplicar num clique.\n${saldo} • **Slots:** **${usados}/${limitePresetsDe(dados)}**`;
  }
  if (secao === 'inventario') {
    return 'Tudo que você já tem — tema, banner, decoração, cores, corvo, bio, rações e presets.';
  }
  if (secao === 'racao') {
    return `Ração para alimentar seu pet no /pet — pague com a carteira.\n${saldo} • **Rações:** **${dados?.racoes ?? 0}**`;
  }
  return saldo;
}

// Início: explicação curta das categorias com pontinhos.
function conteudoInicio(container, userId, aviso) {
  const linhas = Object.entries(SECOES_LOJA)
    .filter(([valor]) => valor !== 'inicio')
    .map(([, s]) => `• **${s.label}** — ${s.descricao.toLowerCase()}.`);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `${linhas.join('\n')}\n`
      + '-# Escolha uma categoria no menu acima. Temas, banners e decorações abrem um por vez, com prévia nos seus cartões.'
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, 'inicio')),
  );
}

// Transição de Temas/Banners/Decorações: a vitrine de verdade é
// assíncrona (vitrine.js) e quem responde é o handler; este
// container válido mantém compat/testes e o menu de categorias.
function conteudoVitrineTransicao(container, userId, secao, aviso) {
  const s = SECOES_LOJA[secao];
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **${s.label}** — ${s.descricao.toLowerCase()}.\n`
      + '◦ Cada item abre com prévia no seu /perfil e /saldo, preço e situação — navegue com as setas, filtre ou vá direto pelo menu.\n'
      + '-# Se a vitrine não abrir, toque em Atualizar ou escolha a categoria de novo no menu acima.'
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, secao)),
  );
}

// Personalizados (geral): resumo do visual + botões das subáreas +
// corvo/bio (customIds antigos btn_inv_yuna/btn_inv_bio*).
function conteudoPersGeral(container, userId, dados, aviso) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **Fundo animado:** **${getFundoAnimado(dados.fundoAnimadoEquipado)?.nome ?? 'nenhum'}**\n`
      + `• **Banner:** **${rotuloBannerEquipado(dados)}**\n`
      + `  ◦ Personalizado: ${statusBannerPersonalizado(dados)}\n`
      + `• **Cor de fundo:** **${nomeCorFundo(dados.corFundo)}**\n`
      + `• **Cor da barra de XP:** **${nomeCorPerfil(dados.corBarra)}**\n`
      + `• **Cor do círculo do avatar:** **${nomeCorPerfil(dados.corCirculo)}**\n`
      + `• **Corvo no fundo dos cartões:** **${dados.mostrarYuna ? 'ligado' : 'desligado'}**\n`
      + `• **Bio:** ${dados.bio ? `“${dados.bio}”` : 'nenhuma (o /perfil mostra a frase padrão)'}`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botaoIrLoja(userId, 'pers-fundos', 'Fundos animados', 'brilho'),
      botaoIrLoja(userId, 'pers-banner', 'Banner próprio', 'quadro'),
      botaoIrLoja(userId, 'pers-corfundo', 'Cor de fundo', 'formato'),
      botaoIrLoja(userId, 'pers-cores', 'Cores do perfil', 'formato'),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_inv_yuna')
        .setLabel(dados.mostrarYuna ? 'Tirar o corvo do fundo' : 'Colocar o corvo no fundo')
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
      botaoAtualizarLoja(userId, 'pers-geral'),
    ),
  );
}

// Select menu dos fundos animados: os 11 fundos com preço e
// situação na descrição; escolher abre a prévia animada do fundo
// (vitrine.js payloadFundoAnimado, na mesma mensagem). O customId
// carrega o executor — só ele escolhe. `selecionadoId` marca a
// opção default (na prévia é o fundo previewado); sem ele, o
// equipado. vitrine.js duplica esta montagem (mesmo customId e
// formato) para não criar require circular painel <-> vitrine.
function menuFundos(userId, dados, nome = 'moedas', selecionadoId = null) {
  const selecionado = selecionadoId ?? dados?.fundoAnimadoEquipado ?? null;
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
          .setDefault(fundo.id === selecionado);
      }),
    );
  return new ActionRowBuilder().addComponents(menu);
}

// Subárea "Fundos animados": explicação curta + select menu com os
// 11 fundos (escolher abre a prévia animada — comprar/usar ficam
// lá) + Desequipar + Atualizar. Comprar passa pela confirmação
// (containerConfirmarFundo); equipar e desequipar são grátis, um
// equipado por vez.
function conteudoFundos(container, userId, dados, nome = 'moedas', aviso = null) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      '• Fundo animado atrás do seu /perfil — compre uma vez e o fundo é seu para sempre; equipar e desequipar é grátis, um por vez.\n'
      + '-# Escolha um fundo no menu para ver a prévia animada no seu /perfil antes de comprar. Banner, tema e cores continuam por cima; sem fundo equipado, o /perfil volta ao normal.'
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(menuFundos(userId, dados, nome));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_fundo_desequipar:${userId}`)
        .setLabel('Desequipar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!dados.fundoAnimadoEquipado),
      botaoAtualizarLoja(userId, 'pers-fundos'),
    ),
  );
}

// Subárea "Banner próprio": status, preço/cooldown e as 4 ações
// (enviar imagem, URL, remover, usar o salvo).
function conteudoBanner(container, userId, dados, carteira, nome = 'moedas', aviso = null) {
  const cooldown = podeDefinir(userId);
  const linhaCooldown = cooldown.ok
    ? 'Você pode trocar o banner agora.'
    : `Troca de novo em: **${formatarTempoRestante(cooldown.faltaMs)}**`;
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **Banner personalizado:** **${statusBannerPersonalizado(dados)}**\n`
      + `• **Preço por mudança:** **${formatar(PRECO_BANNER)} ${nome}**\n`
      + `  ◦ Cooldown de 1h — ${linhaCooldown}\n`
      + `• **Sua carteira:** **${formatar(carteira.moedas)} ${nome}**`
      + (aviso ? `\n${aviso}` : ''),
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
        .setDisabled(!dados.customBanner?.ativo),
      new ButtonBuilder()
        .setCustomId('btn_banner_usar')
        .setLabel('Usar meu banner')
        .setEmoji(emojiOption('atualizar'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!dados.customBanner || dados.customBanner.ativo),
      botaoAtualizarLoja(userId, 'pers-banner'),
    ),
  );
}

// Select menu da cor de fundo do /perfil: cores escuras + "Padrão
// do tema" (volta ao fundo do tema equipado, grátis). O customId
// carrega o executor — só ele escolhe.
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

// Subárea "Cor de fundo": a cor atual, o aviso (ex.: cooldown) e o
// select menu com as cores. Trocar é grátis.
function conteudoCorFundo(container, userId, dados, aviso = null) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **Cor atual:** **${nomeCorFundo(dados.corFundo)}**\n`
      + '-# Só o fundo do cartão muda — o banner (tema ou personalizado), as pílulas e os textos continuam iguais. Trocar é grátis, com cooldown de 5 min. Voltar ao padrão do tema também é grátis e não entra no cooldown.'
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(menuCorFundo(userId, dados.corFundo));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, 'pers-corfundo')),
  );
}

// Select menu de uma cor do perfil (barra ou círculo): cores +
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

// Subárea "Cores do perfil": valores atuais, aviso (ex.: cooldown)
// e os dois select menus. Trocar é grátis.
function conteudoCores(container, userId, dados, aviso = null) {
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **Cor da barra de XP:** **${nomeCorPerfil(dados.corBarra)}**\n`
      + `• **Cor do círculo do avatar:** **${nomeCorPerfil(dados.corCirculo)}**\n`
      + '-# A cor escolhida vence a do tema e fica mesmo trocando de tema. Trocar é grátis, com cooldown de 5 min em cada uma. Voltar ao padrão do tema também é grátis e não entra no cooldown.'
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(menuCorPerfil(userId, 'barra', dados.corBarra));
  container.addActionRowComponents(menuCorPerfil(userId, 'circulo', dados.corCirculo));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, 'pers-cores')),
  );
}

// Presets: slots usados/limite, preço do slot extra, presets salvos
// com resumo, selects de aplicar/excluir e botões de salvar/comprar
// slot. Sem presets, o texto explica como funciona.
function conteudoPresets(container, userId, dados, nome, aviso) {
  const presets = Array.isArray(dados.presets) ? dados.presets : [];
  const limite = limitePresetsDe(dados);
  const linhas = [
    `• **Slots:** **${presets.length}/${limite}** usados`,
    `  ◦ ${PRESETS_GRATIS} grátis • slot extra: **${formatar(PRECO_SLOT_PRESET)} ${nome}** (máximo de ${MAX_PRESETS})`,
  ];
  if (presets.length === 0) {
    linhas.push(
      '• Nenhum preset salvo ainda.',
      '  ◦ Monte um visual que você gosta (tema, banner, decoração, cores) e toque em **Salvar visual atual** — depois é um clique para voltar a ele quando quiser.',
    );
  } else {
    for (const preset of presets.slice(0, MAX_PRESETS)) {
      linhas.push(`• **${preset.nome ?? 'Preset'}**`, `  ◦ ${resumoVisual(preset.visual)}`);
    }
  }
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      linhas.join('\n') + (aviso ? `\n${aviso}` : ''),
    ),
  );
  if (presets.length > 0) {
    const opcoes = (descricao) => presets.slice(0, 25).map((preset) =>
      new StringSelectMenuOptionBuilder()
        .setLabel(String(preset.nome ?? 'Preset').slice(0, 100))
        .setValue(String(preset.id))
        .setDescription(`${descricao}: ${resumoVisual(preset.visual)}`.slice(0, 100))
        .setEmoji(emojiOption('caixa')));
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`menu_preset_aplicar:${userId}`)
          .setPlaceholder('Aplicar um preset')
          .addOptions(opcoes('Aplicar')),
      ),
    );
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`menu_preset_excluir:${userId}`)
          .setPlaceholder('Excluir um preset')
          .addOptions(opcoes('Excluir')),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_preset_salvar:${userId}`)
        .setLabel('Salvar visual atual')
        .setEmoji(emojiOption('mais'))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(presets.length >= limite),
      new ButtonBuilder()
        .setCustomId(`btn_preset_slot:${userId}`)
        .setLabel(`Comprar slot (${formatar(PRECO_SLOT_PRESET)})`)
        .setEmoji(emojiOption('caixa'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(limite >= MAX_PRESETS),
      botaoAtualizarLoja(userId, 'presets'),
    ),
  );
}

// Meu inventário: tudo que possui/está equipado + botões para ir
// direto às categorias (btn_loja_ir:<secao>:<executor>).
function conteudoInventario(container, userId, dados, aviso) {
  const temas = listarTemas();
  const temaEquipado = temas.find((t) => t.id === dados.equippedTheme) ?? temas[0];
  const temasPossuidos = temas.filter(
    (t) => t.preco === 0 || (dados.owned ?? []).includes(t.id),
  );
  const bannersComprados = Array.isArray(dados.bannersComprados) ? dados.bannersComprados : [];
  const decoracoes = Array.isArray(dados.decoracoes) ? dados.decoracoes : [];
  const fundosComprados = Array.isArray(dados.fundosAnimados) ? dados.fundosAnimados : [];
  const presets = Array.isArray(dados.presets) ? dados.presets : [];
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `• **Tema em uso:** **${temaEquipado.nome}**\n`
      + `  ◦ ${temasPossuidos.length} ${temasPossuidos.length === 1 ? 'tema possuído' : 'temas possuídos'} de ${temas.length}\n`
      + `• **Banner em uso:** **${rotuloBannerEquipado(dados)}**\n`
      + `  ◦ ${bannersComprados.length} ${bannersComprados.length === 1 ? 'banner pronto comprado' : 'banners prontos comprados'} • personalizado: ${statusBannerPersonalizado(dados)}\n`
      + `• **Decoração em uso:** **${rotuloDecoracaoEquipada(dados)}**\n`
      + `  ◦ ${decoracoes.length} ${decoracoes.length === 1 ? 'decoração comprada' : 'decorações compradas'}\n`
      + `• **Fundo animado:** **${getFundoAnimado(dados.fundoAnimadoEquipado)?.nome ?? 'nenhum'}**\n`
      + `  ◦ ${fundosComprados.length} ${fundosComprados.length === 1 ? 'comprado' : 'comprados'}\n`
      + `• **Cor de fundo:** **${nomeCorFundo(dados.corFundo)}** • **Barra de XP:** **${nomeCorPerfil(dados.corBarra)}** • **Círculo:** **${nomeCorPerfil(dados.corCirculo)}**\n`
      + `• **Corvo no fundo:** **${dados.mostrarYuna ? 'ligado' : 'desligado'}** • **Bio:** ${dados.bio ? `“${dados.bio}”` : 'nenhuma'}\n`
      + `• **Rações do pet:** **${dados.racoes ?? 0}** • **Presets:** **${presets.length}/${limitePresetsDe(dados)}**`
      + (aviso ? `\n${aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botaoIrLoja(userId, 'temas', 'Temas', 'formato'),
      botaoIrLoja(userId, 'banners', 'Banners', 'quadro'),
      botaoIrLoja(userId, 'decoracoes', 'Decorações', 'estrela'),
      botaoIrLoja(userId, 'personalizados', 'Personalizados', 'brilho'),
      botaoIrLoja(userId, 'presets', 'Presets', 'caixa'),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botaoIrLoja(userId, 'racao', 'Ração do pet', 'pata'),
      botaoAtualizarLoja(userId, 'inventario'),
    ),
  );
}

// Ração do pet: pacotes com desconto por volume, estoque atual e um
// botão por pacote (com o executor no customId — só ele compra). A
// compra passa pela confirmação (containerConfirmarRacao). Pode
// comprar sem ter pet: o estoque fica guardado.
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

// Hub da /loja: título + select de categorias (sempre visível) + a
// seção. `secao` aceita as categorias novas, as subáreas pers-* e
// as seções antigas (compat). `aviso` é uma linha dentro da seção.
// `guildId` define o nome da moeda; `nomeUsuario` personaliza as
// boas-vindas do Início (sem ele, usa a menção <@id>).
function containerLojaHub(userId, secao = 'inicio', aviso = null, guildId = null, nomeUsuario = null) {
  const secaoInterna = normalizarSecaoLoja(secao);
  const dados = getLojaUser(userId);
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Loja da Kurova`),
    new TextDisplayBuilder().setContent(
      subtituloSecao(secaoInterna, carteira, dados, nome, userId, nomeUsuario),
    ),
  );
  container.addActionRowComponents(menuLoja(userId, secaoInterna));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (secaoInterna === 'inicio') {
    conteudoInicio(container, userId, aviso);
  } else if (['temas', 'banners', 'decoracoes'].includes(secaoInterna)) {
    conteudoVitrineTransicao(container, userId, secaoInterna, aviso);
  } else if (secaoInterna === 'pers-geral') {
    conteudoPersGeral(container, userId, dados, aviso);
  } else if (secaoInterna === 'pers-fundos') {
    conteudoFundos(container, userId, dados, nome, aviso);
  } else if (secaoInterna === 'pers-banner') {
    conteudoBanner(container, userId, dados, carteira, nome, aviso);
  } else if (secaoInterna === 'pers-corfundo') {
    conteudoCorFundo(container, userId, dados, aviso);
  } else if (secaoInterna === 'pers-cores') {
    conteudoCores(container, userId, dados, aviso);
  } else if (secaoInterna === 'presets') {
    conteudoPresets(container, userId, dados, nome, aviso);
  } else if (secaoInterna === 'inventario') {
    conteudoInventario(container, userId, dados, aviso);
  } else if (secaoInterna === 'racao') {
    conteudoRacao(container, userId, dados, nome, aviso);
  }
  return container;
}

// /loja: o hub no Início (compat: o comando e os testes antigos
// usam containerLoja).
function containerLoja(userId, guildId = null, nomeUsuario = null) {
  return containerLojaHub(userId, 'inicio', null, guildId, nomeUsuario);
}

// /inventario antigo: o hub em "Meu inventário" (compat).
function containerInventario(userId, guildId = null) {
  return containerLojaHub(userId, 'inventario', null, guildId);
}

// Confirmação genérica de compra da vitrine (tema/banner/decoração):
// item, preço e saldo antes/depois. `ts` é o carimbo de criação (a
// confirmação expira em 5 minutos, igual ao resto da loja).
function containerConfirmarItemLoja(userId, categoria, item, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const nome = nomeMoeda(guildId);
  const rotuloCategoria = SECOES_LOJA[categoria]?.label ?? 'Item';
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `• **${item.nome}** (${rotuloCategoria.toLowerCase().replace(/s$/, '')}) — ${item.descricao ?? ''}\n`
      + `• **Preço:** **${item.preco > 0 ? `${formatar(item.preco)} ${nome}` : 'Grátis'}**\n`
      + `  ◦ Sua carteira: **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - item.preco)} ${nome}**\n`
      + '-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar. Usar depois é grátis.',
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_confirmar:${userId}:${categoria}:${item.id}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_cancelar:${userId}:${categoria}:${item.id}`)
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação de compra de slot extra de preset: preço, limite
// antes/depois e saldo. `ts` expira em 5 minutos, como o resto.
function containerConfirmarSlotPreset(userId, ts, guildId = null) {
  const carteira = getCarteira(userId);
  const dados = getLojaUser(userId);
  const nome = nomeMoeda(guildId);
  const limite = limitePresetsDe(dados);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('caixa')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `• **Slot extra de preset**\n`
      + `• **Preço:** **${formatar(PRECO_SLOT_PRESET)} ${nome}**\n`
      + `  ◦ Sua carteira: **${formatar(carteira.moedas)} ${nome}** → **${formatar(carteira.moedas - PRECO_SLOT_PRESET)} ${nome}**\n`
      + `• **Slots de preset:** **${limite}** → **${limite + 1}** (máximo de ${MAX_PRESETS})\n`
      + '-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar.',
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_preset_slot_confirmar:${userId}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`btn_preset_slot_cancelar:${userId}`)
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação de compra de tema (fluxo antigo, mantido para compat):
// preço, saldo antes/depois e os botões. `ts` expira em 5 minutos.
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
// igual aos temas). Cancelar volta para a prévia do fundo
// (btn_fundo_cancelar:<executor>:<fundoId>).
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
        .setCustomId(`btn_fundo_cancelar:${userId}:${fundo.id}`)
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
// os estados transitórios (sucesso, cancelado, expirado) não
// deixarem o usuário sem saída para o hub.
// `voltar` (opcional) troca o botão de retorno: { customId, label,
// emoji }. `voltar.equiparFundo` ({ id, userId }) adiciona o botão
// "Equipar agora" do fundo animado recém-comprado, e
// `voltar.equiparItem` ({ categoria, id, userId }) o "Usar agora"
// de um item da vitrine recém-comprado.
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
  if (voltar?.equiparItem) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_vitrine_usar:${voltar.equiparItem.userId}:${voltar.equiparItem.categoria}:${voltar.equiparItem.id}`)
        .setLabel('Usar agora')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Primary),
    );
  }
  container.addActionRowComponents(row);
  return container;
}

// Aviso transitório DENTRO do hub (ex.: instruções do "Enviar
// imagem", tempo esgotado): o texto + o select de categorias, para
// o usuário poder navegar sem ficar preso. Aceita seção antiga.
function containerHubAviso(userId, secao, texto, guildId = null) {
  const secaoInterna = normalizarSecaoLoja(secao);
  const container = new ContainerBuilder();
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
  container.addActionRowComponents(menuLoja(userId, secaoInterna));
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(botaoAtualizarLoja(userId, secaoInterna)),
  );
  return container;
}

module.exports = {
  SECOES_LOJA,
  SECOES_PERS,
  normalizarSecaoLoja,
  categoriaDaSecao,
  menuLoja,
  menuFundos,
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
  containerConfirmarItemLoja,
  containerConfirmarSlotPreset,
  containerTexto,
  containerTextoComVoltar,
  containerHubAviso,
  containerInventario,
  botaoAtualizarLoja,
  emojiDeItem,
  resumoVisual,
};
