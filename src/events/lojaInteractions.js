// Evento: interações da Loja (/loja — o hub único — e /bio).
// Arquivo separado do interactionCreate.js: o discord.js chama TODOS
// os listeners de InteractionCreate, então este só trata os customIds
// dele (menu_loja:*, menu_fundo:*, btn_loja_*, btn_inv_*,
// btn_fundo_*, btn_racao_*, btn_banner_*, btn_vitrine_*,
// menu_vitrine_*, btn_preset_*,
// menu_preset_* e os modais modal_inv_bio/modal_banner_url/
// modal_preset_nome) e ignora o resto.
// O hub abre em Início; as categorias Temas/Banners/Decorações são a
// VITRINE (um item por vez, com filtro, prévia, comprar e usar —
// payload em src/systems/loja/vitrine.js); Personalizados guarda os
// fundos animados, o banner próprio, a cor de fundo e as cores do
// perfil (fundos animados por select menu com prévia em GIF —
// payloadFundoAnimado da vitrine, na mesma mensagem); Presets
// salva/aplica/exclui o visual inteiro (slot extra
// pago); Inventário e Ração do pet seguem como antes. Só o executor
// navega/compra/equipa em tudo (rejeitarSeOutro; botões legados sem
// executor no customId só existem na mensagem efêmera do executor,
// mas se um executor vier no fim do customId ele é conferido).
// Toda compra passa por confirmação: o botão Comprar valida posse e
// saldo e mostra o painel de confirmação; o Confirmar confere dono
// e expiração (5 min), consome a confirmação uma vez só (clique
// duplo não debita duas vezes) e a store revalida posse/saldo no
// bloco síncrono — em erro, nada é debitado.
// O banner próprio (150 moedas por mudança, cooldown de 1h) tem 4
// ações em Personalizados > Banner: Enviar imagem (coletor de 60s —
// o bot apaga a mensagem depois de reconhecer a imagem), Usar URL
// (modal), Remover (grátis) e Usar meu banner (reaplicar, grátis).
// Navegar para qualquer outra seção/categoria para o coletor.
// REGRA: as mensagens da loja são Components V2 (IsComponentsV2).
// Ao EDITAR uma mensagem V2, o Discord PROÍBE o campo `content`
// (erro 50035) — por isso todo update/editReply aqui usa container
// V2, nunca `content`. Só `reply`/`followUp` (mensagem nova) usam
// `content`. Voltando da vitrine (que traz files da prévia do item),
// o update leva `files: []` para limpar o anexo. Após defer, um
// erro precisa de resposta visível, nunca falhar em silêncio: os
// helpers de navegação deixam o erro subir para o catch, que
// responde em efêmero (reply ou followUp).
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { rejeitarSeOutro, responderErroInteracao } = require('../utils/interacao');
const { formatar, getCarteira } = require('../database/economy');
const { nomeMoeda } = require('../database/config');
const { emojiText } = require('../utils/emojis');
const { TEMAS, getTema } = require('../systems/loja/temas');
const { getFundoAnimado } = require('../systems/loja/fundosAnimados');
// Namespace (não desestruturado) para os exports novos da store e do
// painel: o acesso é dinâmico, então este handler carrega mesmo se
// catalogo.js/vitrine.js/store.js/painel.js ainda estiverem sendo
// atualizados em paralelo — na hora do clique tudo já existe.
const lojaStore = require('../systems/loja/store');
const painel = require('../systems/loja/painel');
const {
  BIO_MAX,
  getLojaUser,
  comprarTema,
  getPacoteRacao,
  comprarRacao,
  equiparTema,
  desequiparTema,
  comprarFundoAnimado,
  equiparFundoAnimado,
  desequiparFundoAnimado,
  setMostrarYuna,
  setBio,
  removerBio,
  setCorFundo,
  setCorBarra,
  setCorCirculo,
} = lojaStore;
const {
  PRECO_BANNER,
  baixarImagem,
  validarImagem,
  podeDefinir,
  criarPendente,
  enviarBanner,
  aplicarBannerNovo,
  consumirPendente,
  removerBanner,
  reaplicarBanner,
  formatarTempoRestante,
} = require('../systems/loja/banner');
const {
  containerLojaHub,
  containerConfirmarCompra,
  containerConfirmarFundo,
  containerConfirmarRacao,
  containerConfirmarBanner,
  containerTextoComVoltar,
  containerHubAviso,
  nomeCorFundo,
  nomeCorPerfil,
} = painel;

// Catálogo e vitrine são carregados sob demanda (lazy): são módulos
// novos da nova /loja e o require tardio evita derrubar o boot se o
// arquivo ainda não existir; se faltar na hora do clique, o erro
// sobe para o catch e vira resposta visível.
function catalogo() {
  return require('../systems/loja/catalogo');
}
function vitrine() {
  return require('../systems/loja/vitrine');
}

const CONFIRMAR_TTL_MS = 5 * 60 * 1000;

// Categorias da vitrine (um item por vez) e seções do hub.
const CATEGORIAS_VITRINE = ['temas', 'banners', 'decoracoes'];
const SECOES_HUB = [
  'inicio', 'personalizados', 'presets', 'inventario', 'racao',
  'pers-fundos', 'pers-banner', 'pers-corfundo', 'pers-cores', 'pers-geral',
];
// Seções legadas (mensagens/botões antigos) -> destino novo.
const SECOES_LEGADAS = {
  comprar: 'temas',
  fundos: 'pers-fundos',
  banner: 'pers-banner',
  corfundo: 'pers-corfundo',
  cores: 'pers-cores',
};
const ROTULO_CATEGORIA = { temas: 'tema', banners: 'banner', decoracoes: 'decoração' };
const FILTRO_PADRAO = 'todos';

// Confirmações já consumidas (chave: o customId inteiro) — ração,
// item da vitrine e slot de preset. Marcada de forma SÍNCRONA no
// clique, antes de qualquer await: o segundo clique da mesma
// confirmação (duplo clique, retry do Discord) encontra a marca e
// não compra de novo. Entradas velhas são limpas a cada confirmação
// (a confirmação expira em 5 min).
const confirmacoesUsadas = new Map();

function consumirConfirmacao(chave, ts) {
  const agora = Date.now();
  for (const [k, quando] of confirmacoesUsadas) {
    if (agora - quando > CONFIRMAR_TTL_MS) confirmacoesUsadas.delete(k);
  }
  if (confirmacoesUsadas.has(chave)) return false;
  confirmacoesUsadas.set(chave, Number(ts) || agora);
  return true;
}

// ---- Coletor do "Enviar imagem": no máximo um por usuário ----
// Navegar pelo menu/botões (ou clicar de novo em Enviar) para o
// coletor antigo — o token impede que um handler antigo edite o
// painel depois que o usuário já foi para outra seção.
const coletoresEnvio = new Map();
const tokensEnvio = new Map();

function pararColetorEnvio(userId) {
  tokensEnvio.set(userId, (tokensEnvio.get(userId) ?? 0) + 1);
  const coletor = coletoresEnvio.get(userId);
  if (coletor) {
    coletoresEnvio.delete(userId);
    try { coletor.stop('navegou'); } catch {}
  }
}

// Executor opcional no fim de um customId legado (snowflake). Sem
// executor no customId devolve null e o rejeitarSeOutro não rejeita
// (a mensagem da /loja é efêmera, só o executor a vê).
function executorOpcional(resto) {
  const ultimo = resto[resto.length - 1];
  return /^\d{17,20}$/.test(ultimo ?? '') ? ultimo : null;
}

function nomeDoUsuario(interaction) {
  return interaction.user.displayName ?? interaction.user.username;
}

// Update V2 sem content e sem anexo residual (voltando da vitrine,
// o files: [] limpa a imagem do item). Erro sobe para o catch.
async function atualizarComContainer(interaction, container) {
  await interaction.update({
    components: [container],
    files: [],
    flags: MessageFlags.IsComponentsV2,
  });
}

async function mostrarHub(interaction, secao, aviso = null) {
  await atualizarComContainer(interaction, containerLojaHub(
    interaction.user.id, secao, aviso, interaction.guildId, nomeDoUsuario(interaction),
  ));
}

// ---- Vitrine: itens, posse e equipado por categoria ----
function itensDaCategoria(categoria) {
  if (categoria === 'temas') return TEMAS;
  if (categoria === 'banners') return catalogo().BANNERS_PRONTOS ?? [];
  if (categoria === 'decoracoes') return catalogo().DECORACOES ?? [];
  return [];
}

// Item estrito: getTema/getBannerPronto/getDecoracao podem cair para
// a opção grátis em id desconhecido (renderização nunca quebra),
// mas comprar/equipar id inválido não pode virar a opção grátis.
function itemDaCategoria(categoria, itemId) {
  if (!CATEGORIAS_VITRINE.includes(categoria) || !itemId) return null;
  const item = categoria === 'temas'
    ? TEMAS.find((t) => t.id === itemId)
    : categoria === 'banners'
      ? catalogo().getBannerPronto(itemId)
      : catalogo().getDecoracao(itemId);
  return item && item.id === itemId ? item : null;
}

function estadoCategoria(categoria, dados) {
  if (categoria === 'banners') {
    const comprados = Array.isArray(dados.bannersComprados) ? dados.bannersComprados : [];
    return {
      possui: (id) => id === 'tema' || comprados.includes(id),
      equipadoId: dados.bannerEquipado ?? 'tema',
    };
  }
  if (categoria === 'decoracoes') {
    const compradas = Array.isArray(dados.decoracoes) ? dados.decoracoes : [];
    return {
      possui: (id) => id === 'nenhuma' || compradas.includes(id),
      equipadoId: dados.decoracaoEquipada ?? 'nenhuma',
    };
  }
  const owned = Array.isArray(dados.owned) ? dados.owned : [];
  return {
    possui: (id) => id === 'padrao' || owned.includes(id),
    equipadoId: dados.equippedTheme ?? 'padrao',
  };
}

// Item de abertura da vitrine: o equipado, senão o primeiro.
function itemInicial(categoria, userId) {
  const { equipadoId } = estadoCategoria(categoria, getLojaUser(userId));
  if (itemDaCategoria(categoria, equipadoId)) return equipadoId;
  return itensDaCategoria(categoria)[0]?.id ?? null;
}

// Normaliza um payload da vitrine/prévia para edit: sem content se
// houver components V2, flag IsComponentsV2 garantida, files sempre
// presente (sem files no payload, limpa o anexo anterior).
function payloadV2(payload) {
  const base = Array.isArray(payload) ? { components: payload } : { ...(payload ?? {}) };
  if (base.components) {
    delete base.content;
    base.flags = ((base.flags ?? 0) | MessageFlags.IsComponentsV2) & ~MessageFlags.Ephemeral;
  }
  if (base.files === undefined) base.files = [];
  return base;
}

// Mostra a vitrine na mesma mensagem. payloadVitrine pode gerar a
// imagem do item (async), por isso deferUpdate antes de gerar e
// editReply depois; erro sobe para o catch (followUp visível).
async function mostrarVitrine(interaction, categoria, itemId, filtro = FILTRO_PADRAO, aviso = null) {
  pararColetorEnvio(interaction.user.id);
  const itemValido = itemDaCategoria(categoria, itemId)
    ? itemId
    : itemInicial(categoria, interaction.user.id);
  await interaction.deferUpdate();
  const payload = await vitrine().payloadVitrine(
    interaction.user, categoria, itemValido, filtro || FILTRO_PADRAO, interaction.guildId, aviso,
  );
  await interaction.editReply(payloadV2(payload));
}

// Mostra a prévia animada de um fundo na mesma mensagem (mesmo
// padrão da vitrine: deferUpdate antes de gerar o GIF e editReply
// depois; erro sobe para o catch). fundoId inválido cai para o
// equipado/primeiro dentro do payload — nunca quebra.
async function mostrarPreviaFundo(interaction, fundoId, aviso = null) {
  pararColetorEnvio(interaction.user.id);
  await interaction.deferUpdate();
  const payload = await vitrine().payloadFundoAnimado(
    interaction.user, fundoId, interaction.guildId, aviso,
  );
  await interaction.editReply(payloadV2(payload));
}

// Navegação genérica (menu_loja, btn_loja_ir, btn_loja_atualizar):
// categoria de vitrine abre a vitrine; seção do hub abre o hub;
// nome legado é traduzido; desconhecido volta ao Início.
async function navegar(interaction, destino, aviso = null) {
  pararColetorEnvio(interaction.user.id);
  const alvo = SECOES_LEGADAS[destino] ?? destino;
  if (CATEGORIAS_VITRINE.includes(alvo)) {
    await mostrarVitrine(interaction, alvo, itemInicial(alvo, interaction.user.id), FILTRO_PADRAO, aviso);
    return;
  }
  await mostrarHub(interaction, SECOES_HUB.includes(alvo) ? alvo : 'inicio', aviso);
}

async function atualizarInventario(interaction, aviso = null) {
  await mostrarHub(interaction, 'inventario', aviso);
}

async function atualizarSecaoFundos(interaction, aviso = null) {
  await mostrarHub(interaction, 'pers-fundos', aviso);
}

async function atualizarSecaoRacao(interaction, aviso = null) {
  await mostrarHub(interaction, 'racao', aviso);
}

async function atualizarSecaoBanner(interaction, aviso = null) {
  await mostrarHub(interaction, 'pers-banner', aviso);
}

async function atualizarPresets(interaction, aviso = null) {
  await mostrarHub(interaction, 'presets', aviso);
}

// ---- Banner próprio: validação e confirmação ----
// processarFonte roda DEPOIS que a interação já foi respondida
// (update do botão ou deferUpdate do modal), por isso usa editReply
// com container V2 — nunca `content`. Se o edit falhar, avisa em
// followUp efêmero em vez de falhar em silêncio.
async function editarOuAvisar(interaction, container) {
  try {
    await interaction.editReply({
      components: [container],
      files: [],
      flags: MessageFlags.IsComponentsV2,
    });
  } catch {
    await interaction.followUp({
      content: `${emojiText('status_off')} Ocorreu um erro na loja. Tente novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
}

const MOTIVOS_VALIDACAO = {
  vazio: 'Não consegui ler essa imagem.',
  grande_demais: 'A imagem tem no máximo 5MB.',
  tipo_invalido: 'Só vale PNG, JPG ou WEBP de verdade.',
  imagem_invalida: 'Não consegui ler essa imagem — o arquivo parece corrompido.',
  dimensoes_pequenas: 'A imagem é pequena demais: no mínimo 800×200.',
  dimensoes_grandes: 'A imagem é grande demais: no máximo 4000×4000.',
  baixar_falhou: 'Não consegui baixar essa imagem — confere o link e tenta de novo.',
};

async function erroValidacao(interaction, motivo, info = null) {
  const detalhe = motivo === 'dimensoes_pequenas' && info
    ? ` A sua tem ${info.largura}×${info.altura}.`
    : motivo === 'dimensoes_grandes' && info
      ? ` A sua tem ${info.largura}×${info.altura}.`
      : '';
  await editarOuAvisar(interaction, containerHubAviso(interaction.user.id, 'pers-banner',
    `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[motivo] ?? 'Essa imagem não vale.'}${detalhe}`, interaction.guildId));
}

// Baixa e valida a imagem, checa cooldown e saldo e mostra a
// confirmação. `aviso` (opcional) vai para o rodapé do painel —
// ex.: quando o bot não conseguiu apagar a mensagem do usuário.
async function processarFonte(interaction, fonteUrl, aviso = null) {
  const userId = interaction.user.id;
  const baixado = await baixarImagem(fonteUrl);
  if (!baixado.ok) {
    await erroValidacao(interaction, baixado.motivo);
    return;
  }
  const valido = validarImagem(baixado.buffer);
  if (!valido.ok) {
    await erroValidacao(interaction, valido.motivo, valido);
    return;
  }
  const cooldown = podeDefinir(userId);
  if (!cooldown.ok) {
    await editarOuAvisar(interaction, containerHubAviso(userId, 'pers-banner',
      `${emojiText('relogio')} Calma! Você só pode trocar o banner de novo em **${formatarTempoRestante(cooldown.faltaMs)}**. Remover o banner atual é grátis — usa o botão Remover banner aqui em Personalizados.`, interaction.guildId));
    return;
  }
  const carteira = getCarteira(userId);
  if (carteira.moedas < PRECO_BANNER) {
    await editarOuAvisar(interaction, containerHubAviso(userId, 'pers-banner',
      `${emojiText('status_off')} O banner custa **${formatar(PRECO_BANNER)} ${nomeMoeda(interaction.guildId)}** e você só tem **${formatar(carteira.moedas)}** na carteira.`, interaction.guildId));
    return;
  }
  const ts = criarPendente(userId, { fonteUrl, tipo: valido.tipo });
  await editarOuAvisar(interaction, containerConfirmarBanner(userId, {
    largura: valido.largura,
    altura: valido.altura,
    bytes: valido.bytes,
    aviso,
  }, ts, interaction.guildId));
}

// Mensagem de erro de compra a partir do resultado da store
// ({ ok: false, motivo, preco?, saldo? }): nada foi debitado.
function textoErroCompra(interaction, res, item, rotulo) {
  const moeda = nomeMoeda(interaction.guildId);
  if (res?.motivo === 'ja_possui') {
    return `${emojiText('status_off')} Você já tem ${rotulo === 'decoração' ? 'a' : 'o'} ${rotulo} **${item.nome}**! Nada foi cobrado de novo.`;
  }
  if (res?.motivo === 'sem_saldo') {
    const preco = res.preco ?? item.preco;
    const saldo = res.saldo ?? getCarteira(interaction.user.id).moedas;
    return `${emojiText('status_off')} Você precisa de **${formatar(preco)} ${moeda}** e só tem **${formatar(saldo)}** na carteira. Nada foi cobrado.`;
  }
  return `${emojiText('status_off')} Não consegui concluir essa compra. Nada foi cobrado.`;
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Select menu do hub da /loja (só o executor navega) ----
      // Temas/Banners/Decorações abrem a vitrine (item equipado ou o
      // primeiro); as demais categorias abrem a seção do hub.
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_loja:')) {
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        await navegar(interaction, interaction.values[0]);
        return;
      }

      // ---- Vitrine: filtro e ir direto a um item (select menus) ----
      // menu_vitrine_filtro:<executor>:<categoria>:<itemId> (valor =
      // filtro); menu_vitrine_ir:<executor>:<categoria>:<filtro>
      // (valor = itemId). Só o executor; volta à vitrine no estado
      // pedido.
      if (interaction.isStringSelectMenu()
        && (interaction.customId.startsWith('menu_vitrine_filtro:')
          || interaction.customId.startsWith('menu_vitrine_ir:'))) {
        const ehFiltro = interaction.customId.startsWith('menu_vitrine_filtro:');
        const [, ownerId, categoria, extra] = interaction.customId.split(':');
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        if (!CATEGORIAS_VITRINE.includes(categoria)) {
          await navegar(interaction, 'inicio',
            `${emojiText('status_off')} Essa categoria da loja não existe.`);
          return;
        }
        const itemId = ehFiltro ? extra : interaction.values[0];
        const filtro = ehFiltro ? interaction.values[0] : extra;
        await mostrarVitrine(interaction, categoria, itemId, filtro);
        return;
      }

      // ---- Fundos animados: escolher no select abre a prévia ----
      // menu_fundo:<executor> (valor = fundoId). Só o executor;
      // a prévia (GIF do /perfil com o fundo) abre na mesma
      // mensagem, com Comprar/Usar/Desequipar/Voltar.
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_fundo:')) {
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        await mostrarPreviaFundo(interaction, interaction.values[0]);
        return;
      }

      // ---- Presets: aplicar / excluir (select menus) ----
      // menu_preset_aplicar:<executor> / menu_preset_excluir:<executor>
      // (valor = presetId). Só o executor; volta ao hub de presets
      // com aviso (citando o que foi ignorado ao aplicar, se houver).
      if (interaction.isStringSelectMenu()
        && (interaction.customId.startsWith('menu_preset_aplicar:')
          || interaction.customId.startsWith('menu_preset_excluir:'))) {
        const ehAplicar = interaction.customId.startsWith('menu_preset_aplicar:');
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        pararColetorEnvio(ownerId);
        const presetId = interaction.values[0];
        if (ehAplicar) {
          const res = lojaStore.aplicarPreset(ownerId, presetId);
          if (!res?.ok) {
            await atualizarPresets(interaction,
              `${emojiText('status_off')} Não consegui aplicar esse preset — ele pode ter sido excluído.`);
            return;
          }
          const nome = res.preset?.nome ?? 'preset';
          const ignorados = Array.isArray(res.ignorados) ? res.ignorados : [];
          const detalhe = ignorados.length > 0
            ? `\n-# Ignorado (você não possui mais): ${ignorados.map((i) => ({ tema: 'tema', banner: 'banner', decoracao: 'decoração', fundoAnimado: 'fundo animado' }[i] ?? (typeof i === 'string' ? i : (i?.nome ?? i?.tipo ?? i?.id ?? 'item')))).join(', ')}.`
            : '';
          await atualizarPresets(interaction,
            `${emojiText('status_on')} Preset **${nome}** aplicado! Roda o /perfil pra ver.${detalhe}`);
          return;
        }
        const res = lojaStore.excluirPreset(ownerId, presetId);
        if (!res?.ok) {
          await atualizarPresets(interaction,
            `${emojiText('status_off')} Não consegui excluir esse preset — ele pode já ter sido excluído.`);
          return;
        }
        const nome = res.preset?.nome ?? res.nome ?? null;
        await atualizarPresets(interaction,
          `${emojiText('status_on')} Preset${nome ? ` **${nome}**` : ''} excluído.`);
        return;
      }

      // ---- Select menu da cor de fundo do /perfil (só o executor) ----
      // Trocar é grátis, cooldown de 5 min; voltar ao padrão do tema
      // é grátis e não entra no cooldown. Aplica na hora e confirma
      // com uma mensagem efêmera mostrando a cor.
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_corfundo:')) {
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        const corId = interaction.values[0];
        const res = setCorFundo(ownerId, corId);
        if (!res.ok && res.motivo === 'cooldown') {
          await mostrarHub(interaction, 'pers-corfundo',
            `${emojiText('relogio')} Calma! Você só pode trocar a cor do fundo de novo em **${formatarTempoRestante(res.faltaMs)}**. Voltar ao padrão do tema é grátis — escolhe "Padrão do tema" no menu.`);
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: `${emojiText('status_off')} Essa cor não existe.`, flags: MessageFlags.Ephemeral });
          return;
        }
        await mostrarHub(interaction, 'pers-corfundo');
        const nome = res.cor ? nomeCorFundo(res.cor.hex) : 'Padrão do tema';
        await interaction.followUp({
          content: `${emojiText('status_on')} Cor do fundo do seu /perfil: **${nome}**! Roda o /perfil pra ver.`,
          flags: MessageFlags.Ephemeral,
        }).catch(() => {});
        return;
      }

      // ---- Select menus das cores do perfil (barra/círculo) ----
      // Mesmo desenho da cor de fundo: grátis, cooldown de 5 min,
      // "Padrão do tema" limpa sem cooldown. Só o executor escolhe.
      if (interaction.isStringSelectMenu()
        && (interaction.customId.startsWith('menu_corbarra:')
          || interaction.customId.startsWith('menu_corcirculo:'))) {
        const ehBarra = interaction.customId.startsWith('menu_corbarra:');
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
        const rotulo = ehBarra ? 'barra de XP' : 'círculo do avatar';
        const res = ehBarra
          ? setCorBarra(ownerId, interaction.values[0])
          : setCorCirculo(ownerId, interaction.values[0]);
        if (!res.ok && res.motivo === 'cooldown') {
          await mostrarHub(interaction, 'pers-cores',
            `${emojiText('relogio')} Calma! Você só pode trocar a cor da ${rotulo} de novo em **${formatarTempoRestante(res.faltaMs)}**. Voltar ao padrão do tema é grátis — escolhe "Padrão do tema" no menu.`);
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: `${emojiText('status_off')} Essa cor não existe.`, flags: MessageFlags.Ephemeral });
          return;
        }
        await mostrarHub(interaction, 'pers-cores');
        const nome = res.cor ? nomeCorPerfil(res.cor.hex) : 'Padrão do tema';
        await interaction.followUp({
          content: `${emojiText('status_on')} Cor da ${rotulo} do seu /perfil: **${nome}**! Roda o /perfil pra ver.`,
          flags: MessageFlags.Ephemeral,
        }).catch(() => {});
        return;
      }

      // ---- Botões da loja, da vitrine, dos presets e do inventário ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        // Navegação por botão do hub: btn_loja_ir:<secao>:<executor>
        // (categoria de vitrine abre a vitrine; o resto abre o hub).
        if (acao === 'btn_loja_ir') {
          const [secao, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await navegar(interaction, secao);
          return;
        }

        // Atualizar: recarrega a seção/categoria atual com dados
        // frescos (saldo, itens, cores, banner). Só o executor.
        if (acao === 'btn_loja_atualizar') {
          const [secao, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await navegar(interaction, secao);
          return;
        }

        // ---- Vitrine: navegar entre itens ----
        // btn_vitrine_nav:<executor>:<categoria>:<filtro>:<itemId>
        if (acao === 'btn_vitrine_nav') {
          const [ownerId, categoria, filtro, itemId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          if (!CATEGORIAS_VITRINE.includes(categoria)) {
            await navegar(interaction, 'inicio',
              `${emojiText('status_off')} Essa categoria da loja não existe.`);
            return;
          }
          await mostrarVitrine(interaction, categoria, itemId, filtro);
          return;
        }

        // ---- Vitrine: voltar ao hub (Início), limpando o anexo ----
        // btn_vitrine_menu:<executor>
        if (acao === 'btn_vitrine_menu') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await navegar(interaction, 'inicio');
          return;
        }

        // ---- Vitrine: comprar (valida posse/saldo, abre confirmação) ----
        // btn_vitrine_comprar:<executor>:<categoria>:<itemId>
        if (acao === 'btn_vitrine_comprar') {
          const [ownerId, categoria, itemId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const item = itemDaCategoria(categoria, itemId);
          if (!item) {
            await navegar(interaction, CATEGORIAS_VITRINE.includes(categoria) ? categoria : 'inicio',
              `${emojiText('status_off')} Esse item não existe mais.`);
            return;
          }
          const rotulo = ROTULO_CATEGORIA[categoria];
          const estado = estadoCategoria(categoria, getLojaUser(ownerId));
          if (estado.possui(itemId) || !item.preco) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              `${emojiText('status_off')} Você já tem ${rotulo === 'decoração' ? 'a' : 'o'} ${rotulo} **${item.nome}** — é só usar.`);
            return;
          }
          const carteira = getCarteira(ownerId);
          if (carteira.moedas < item.preco) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              `${emojiText('status_off')} Você precisa de **${formatar(item.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(carteira.moedas)}** na carteira.`);
            return;
          }
          await atualizarComContainer(interaction,
            painel.containerConfirmarItemLoja(ownerId, categoria, item, Date.now(), interaction.guildId));
          return;
        }

        // ---- Vitrine: confirmar a compra ----
        // btn_vitrine_confirmar:<executor>:<categoria>:<itemId>:<ts>
        // Dono errado não consome a confirmação do dono; expiração
        // de 5 min; confirmação consumida uma vez só e compra pela
        // store da categoria (posse/saldo revalidados lá). Volta
        // para a vitrine do item com aviso de sucesso/erro.
        if (acao === 'btn_vitrine_confirmar') {
          const [ownerId, categoria, itemId, ts] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa compra é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const item = itemDaCategoria(categoria, itemId);
          if (!item) {
            await navegar(interaction, CATEGORIAS_VITRINE.includes(categoria) ? categoria : 'inicio',
              `${emojiText('status_off')} Esse item não existe mais. Nada foi cobrado.`);
            return;
          }
          const rotulo = ROTULO_CATEGORIA[categoria];
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              `${emojiText('relogio')} Esta confirmação expirou. Nada foi cobrado — compra de novo pela vitrine.`);
            return;
          }
          // Síncrono, antes de qualquer await: clique duplo na
          // mesma confirmação não debita duas vezes.
          if (!consumirConfirmacao(interaction.customId, ts)) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              `${emojiText('status_on')} Esta compra já foi confirmada. Nada foi cobrado de novo.`);
            return;
          }
          const res = categoria === 'temas'
            ? comprarTema(ownerId, itemId)
            : categoria === 'banners'
              ? lojaStore.comprarBannerPronto(ownerId, itemId)
              : lojaStore.comprarDecoracao(ownerId, itemId);
          if (!res?.ok) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              textoErroCompra(interaction, res, item, rotulo));
            return;
          }
          const saldoDepois = res.saldoDepois ?? getCarteira(ownerId).moedas;
          await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
            `${emojiText('status_on')} Você comprou ${rotulo === 'decoração' ? 'a' : 'o'} ${rotulo} **${item.nome}** por **${formatar(item.preco)} ${nomeMoeda(interaction.guildId)}**!\nSua carteira agora tem **${formatar(saldoDepois)} ${nomeMoeda(interaction.guildId)}**. Usa o botão Usar para equipar.`);
          return;
        }

        // ---- Vitrine: cancelar a confirmação (volta ao item) ----
        // btn_vitrine_cancelar:<executor>:<categoria>:<itemId>
        if (acao === 'btn_vitrine_cancelar') {
          const [ownerId, categoria, itemId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          if (!CATEGORIAS_VITRINE.includes(categoria)) {
            await navegar(interaction, 'inicio');
            return;
          }
          await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
            'Cancelado — nada foi cobrado.');
          return;
        }

        // ---- Vitrine: usar/equipar o item (grátis) ----
        // btn_vitrine_usar:<executor>:<categoria>:<itemId>
        if (acao === 'btn_vitrine_usar') {
          const [ownerId, categoria, itemId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const item = itemDaCategoria(categoria, itemId);
          if (!item) {
            await navegar(interaction, CATEGORIAS_VITRINE.includes(categoria) ? categoria : 'inicio',
              `${emojiText('status_off')} Esse item não existe mais.`);
            return;
          }
          const rotulo = ROTULO_CATEGORIA[categoria];
          const res = categoria === 'temas'
            ? equiparTema(ownerId, itemId)
            : categoria === 'banners'
              ? lojaStore.equiparBannerPronto(ownerId, itemId)
              : lojaStore.equiparDecoracao(ownerId, itemId);
          if (!res?.ok) {
            await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
              `${emojiText('status_off')} Você ainda não tem ${rotulo === 'decoração' ? 'a' : 'o'} ${rotulo} **${item.nome}**. Compra primeiro aqui na vitrine.`);
            return;
          }
          await mostrarVitrine(interaction, categoria, itemId, FILTRO_PADRAO,
            `${emojiText('status_on')} ${rotulo === 'decoração' ? 'Decoração' : rotulo === 'banner' ? 'Banner' : 'Tema'} **${item.nome}** em uso! Roda o /perfil pra ver.`);
          return;
        }

        // ---- Vitrine: prévia no seu perfil (followUp efêmero) ----
        // btn_vitrine_previa:<executor>:<categoria>:<itemId>
        // A prévia pode gerar imagem (async): defer efêmero antes de
        // gerar e editReply depois; se o edit falhar, followUp.
        if (acao === 'btn_vitrine_previa') {
          const [ownerId, categoria, itemId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          const item = itemDaCategoria(categoria, itemId);
          if (!item) {
            await interaction.reply({
              content: `${emojiText('status_off')} Esse item não existe mais.`,
              flags: MessageFlags.Ephemeral,
            });
            return;
          }
          await interaction.deferReply({ flags: MessageFlags.Ephemeral });
          const payload = await vitrine().payloadPreviaItem(
            interaction.user, categoria, itemId, interaction.guildId,
          );
          const normalizado = payloadV2(payload);
          try {
            const { flags, ...restoPayload } = normalizado;
            await interaction.editReply({
              ...restoPayload,
              ...(normalizado.components ? { flags: MessageFlags.IsComponentsV2 } : {}),
            });
          } catch {
            await interaction.followUp({
              ...normalizado,
              flags: (normalizado.flags ?? 0) | MessageFlags.Ephemeral,
            });
            await interaction.deleteReply().catch(() => {});
          }
          return;
        }

        // ---- Presets: salvar (abre o modal do nome) ----
        // btn_preset_salvar:<executor>
        if (acao === 'btn_preset_salvar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const modal = new ModalBuilder()
            .setCustomId('modal_preset_nome')
            .setTitle('Salvar preset do perfil');
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('nome')
                .setLabel('Nome do preset (2 a 24 caracteres)')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMinLength(2)
                .setMaxLength(24)
                .setPlaceholder('Ex.: Roxo noturno'),
            ),
          );
          await interaction.showModal(modal);
          return;
        }

        // ---- Presets: comprar slot extra (abre a confirmação) ----
        // btn_preset_slot:<executor>
        if (acao === 'btn_preset_slot') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          await atualizarComContainer(interaction,
            painel.containerConfirmarSlotPreset(ownerId, Date.now(), interaction.guildId));
          return;
        }

        // ---- Presets: confirmar o slot extra ----
        // btn_preset_slot_confirmar:<executor>:<ts> — dono,
        // expiração de 5 min, confirmação consumida uma vez só e
        // revalidação (limite máximo e saldo) antes/no ato da
        // compra; volta ao hub de presets com aviso.
        if (acao === 'btn_preset_slot_confirmar') {
          const [ownerId, ts] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa compra é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const precoSlot = lojaStore.PRECO_SLOT_PRESET ?? 1000;
          const maxPresets = lojaStore.MAX_PRESETS ?? 8;
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await atualizarPresets(interaction,
              `${emojiText('relogio')} Esta confirmação expirou. Nada foi cobrado — tenta de novo pelos Presets.`);
            return;
          }
          if (!consumirConfirmacao(interaction.customId, ts)) {
            await atualizarPresets(interaction,
              `${emojiText('status_on')} Esta compra já foi confirmada. Nada foi cobrado de novo.`);
            return;
          }
          const limiteAtual = typeof lojaStore.limitePresets === 'function'
            ? lojaStore.limitePresets(ownerId)
            : null;
          if (typeof limiteAtual === 'number' && limiteAtual >= maxPresets) {
            await atualizarPresets(interaction,
              `${emojiText('status_off')} Você já tem o máximo de **${maxPresets} presets**. Nada foi cobrado.`);
            return;
          }
          const res = lojaStore.comprarSlotPreset(ownerId);
          if (!res?.ok) {
            const texto = res?.motivo === 'sem_saldo'
              ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco ?? precoSlot)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(res.saldo ?? getCarteira(ownerId).moedas)}** na carteira. Nada foi cobrado.`
              : (res?.motivo === 'limite_maximo' || res?.motivo === 'max_presets' || res?.motivo === 'limite')
                ? `${emojiText('status_off')} Você já tem o máximo de **${maxPresets} presets**. Nada foi cobrado.`
                : `${emojiText('status_off')} Não consegui concluir essa compra. Nada foi cobrado.`;
            await atualizarPresets(interaction, texto);
            return;
          }
          const novoLimite = typeof lojaStore.limitePresets === 'function'
            ? lojaStore.limitePresets(ownerId)
            : (res.limite ?? null);
          const saldoDepois = res.saldoDepois ?? getCarteira(ownerId).moedas;
          await atualizarPresets(interaction,
            `${emojiText('status_on')} Slot de preset comprado por **${formatar(precoSlot)} ${nomeMoeda(interaction.guildId)}**!${typeof novoLimite === 'number' ? ` Agora você pode ter até **${novoLimite} presets**.` : ''}\nSua carteira agora tem **${formatar(saldoDepois)} ${nomeMoeda(interaction.guildId)}**.`);
          return;
        }

        // ---- Presets: cancelar o slot extra (volta aos presets) ----
        // btn_preset_slot_cancelar:<executor>
        if (acao === 'btn_preset_slot_cancelar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await atualizarPresets(interaction, 'Cancelado — nada foi cobrado.');
          return;
        }

        // ---- Temas (botões legados): comprar -> confirmar/cancelar ----
        // btn_loja_comprar:<temaId>[:<executor>] — abre a confirmação
        // antiga; confirmar/cancelar voltam para a vitrine de temas.
        if (acao === 'btn_loja_comprar') {
          const [temaId] = resto;
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const tema = TEMAS.find((t) => t.id === temaId);
          if (!tema || temaId === 'padrao') {
            await mostrarVitrine(interaction, 'temas', itemInicial('temas', interaction.user.id), FILTRO_PADRAO,
              `${emojiText('status_off')} Esse tema não existe mais.`);
            return;
          }
          if (getLojaUser(interaction.user.id).owned.includes(temaId)) {
            await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
              `${emojiText('status_off')} Você já tem o tema **${tema.nome}** — é só usar.`);
            return;
          }
          await atualizarComContainer(interaction,
            containerConfirmarCompra(interaction.user.id, tema, Date.now(), interaction.guildId));
          return;
        }

        // Confirmar a compra legada: dono, expiração, saldo
        // revalidado na store; volta para a vitrine do tema.
        if (acao === 'btn_loja_confirmar') {
          const [userId, temaId, ts] = resto;
          if (await rejeitarSeOutro(interaction, userId, 'Essa compra é de outra pessoa.')) return;
          pararColetorEnvio(userId);
          const tema = TEMAS.find((t) => t.id === temaId);
          if (!tema || temaId === 'padrao') {
            await mostrarVitrine(interaction, 'temas', itemInicial('temas', userId), FILTRO_PADRAO,
              `${emojiText('status_off')} Esse tema não existe mais. Nada foi cobrado.`);
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
              `${emojiText('relogio')} Esta confirmação expirou. Nada foi cobrado — compra de novo pela vitrine.`);
            return;
          }
          if (!consumirConfirmacao(interaction.customId, ts)) {
            await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
              `${emojiText('status_on')} Esta compra já foi confirmada. Nada foi cobrado de novo.`);
            return;
          }
          const res = comprarTema(userId, temaId);
          if (!res.ok) {
            await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
              textoErroCompra(interaction, res, tema, 'tema'));
            return;
          }
          await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
            `${emojiText('status_on')} Você comprou o tema **${tema.nome}** por **${formatar(tema.preco)} ${nomeMoeda(interaction.guildId)}**!\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**. Usa o botão Usar para equipar.`);
          return;
        }

        // Cancelar/voltar (legado): vitrine de temas.
        if (acao === 'btn_loja_cancelar' || acao === 'btn_loja_voltar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          await mostrarVitrine(interaction, 'temas', itemInicial('temas', interaction.user.id), FILTRO_PADRAO,
            acao === 'btn_loja_cancelar' ? 'Cancelado — nada foi cobrado.' : null);
          return;
        }

        // Equipar um tema possuído (botão legado da /loja).
        if (acao === 'btn_loja_equipar') {
          const [temaId] = resto;
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const tema = TEMAS.find((t) => t.id === temaId);
          const res = tema ? equiparTema(interaction.user.id, temaId) : { ok: false };
          if (!res.ok) {
            await mostrarVitrine(interaction, 'temas',
              tema ? temaId : itemInicial('temas', interaction.user.id), FILTRO_PADRAO,
              `${emojiText('status_off')} Você ainda não tem esse tema. Compra primeiro aqui na vitrine.`);
            return;
          }
          await mostrarVitrine(interaction, 'temas', temaId, FILTRO_PADRAO,
            `${emojiText('status_on')} Tema **${getTema(temaId).nome}** em uso! Roda o /perfil pra ver.`);
          return;
        }

        // ---- Fundos animados: comprar -> confirmar/cancelar ----
        // Mesmo desenho da ração: botão com executor, confirmação
        // com preço/saldo, saldo revalidado no clique. A posse e a
        // confirmação consumida protegem do clique duplo. Equipar/
        // desequipar são grátis. Retornos: a prévia animada do
        // fundo (menu_fundo/payloadFundoAnimado); Voltar leva à
        // lista de Personalizados > Fundos.
        if (acao === 'btn_fundo_comprar') {
          const [fundoId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const fundo = getFundoAnimado(fundoId);
          if (!fundo) {
            await atualizarSecaoFundos(interaction,
              `${emojiText('status_off')} Esse fundo animado não existe.`);
            return;
          }
          const dados = getLojaUser(ownerId);
          if (dados.fundosAnimados.includes(fundoId)) {
            await mostrarPreviaFundo(interaction, fundoId,
              `${emojiText('status_off')} Você já tem o fundo **${fundo.nome}** — é só usar.`);
            return;
          }
          const carteira = getCarteira(ownerId);
          if (carteira.moedas < fundo.preco) {
            await mostrarPreviaFundo(interaction, fundoId,
              `${emojiText('status_off')} Você precisa de **${formatar(fundo.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(carteira.moedas)}** na carteira.`);
            return;
          }
          await atualizarComContainer(interaction,
            containerConfirmarFundo(ownerId, fundo, Date.now(), interaction.guildId));
          return;
        }

        if (acao === 'btn_fundo_confirmar') {
          const [userId, fundoId, ts] = resto;
          const voltarFundos = {
            customId: `btn_fundo_voltar:${userId}`,
            label: 'Voltar aos fundos',
            emoji: 'brilho',
          };
          if (await rejeitarSeOutro(interaction, userId, 'Essa compra é de outra pessoa.')) return;
          pararColetorEnvio(userId);
          const fundo = getFundoAnimado(fundoId);
          if (!fundo) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('status_off')} Esse fundo animado não existe mais.`, null, interaction.guildId, voltarFundos));
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('relogio')} Esta confirmação expirou. Abra a /loja novamente para comprar.`, null, interaction.guildId, voltarFundos));
            return;
          }
          if (!consumirConfirmacao(interaction.customId, ts)) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('status_on')} Esta compra já foi confirmada. Nada foi cobrado de novo.`, null, interaction.guildId, voltarFundos));
            return;
          }
          const res = comprarFundoAnimado(userId, fundoId);
          if (!res.ok) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              textoErroCompra(interaction, res, fundo, 'fundo'), null, interaction.guildId, voltarFundos));
            return;
          }
          await mostrarPreviaFundo(interaction, fundoId,
            `${emojiText('status_on')} Você comprou o fundo animado **${fundo.nome}** por **${formatar(fundo.preco)} ${nomeMoeda(interaction.guildId)}**!\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**. Usa o botão Usar para equipar.`);
          return;
        }

        // Cancelar a confirmação: volta à prévia do fundo
        // (btn_fundo_cancelar:<executor>:<fundoId>); o formato
        // antigo sem fundoId volta à lista. Voltar (da prévia):
        // lista de Personalizados > Fundos.
        if (acao === 'btn_fundo_cancelar' || acao === 'btn_fundo_voltar') {
          const [ownerId, fundoId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          if (acao === 'btn_fundo_cancelar' && fundoId && getFundoAnimado(fundoId)) {
            await mostrarPreviaFundo(interaction, fundoId, 'Cancelado — nada foi cobrado.');
            return;
          }
          await atualizarSecaoFundos(interaction,
            acao === 'btn_fundo_cancelar' ? 'Cancelado — nada foi cobrado.' : null);
          return;
        }

        // Equipar fundo possuído (grátis, um por vez).
        if (acao === 'btn_fundo_equipar') {
          const [fundoId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const res = equiparFundoAnimado(ownerId, fundoId);
          if (!res.ok) {
            if (getFundoAnimado(fundoId)) {
              await mostrarPreviaFundo(interaction, fundoId,
                `${emojiText('status_off')} Você ainda não tem esse fundo animado. Compra primeiro aqui na prévia.`);
            } else {
              await atualizarSecaoFundos(interaction,
                `${emojiText('status_off')} Esse fundo animado não existe.`);
            }
            return;
          }
          await mostrarPreviaFundo(interaction, fundoId,
            `${emojiText('status_on')} Fundo animado **${res.fundo?.nome ?? getFundoAnimado(fundoId)?.nome ?? ''}** equipado! Roda o /perfil pra ver.`);
          return;
        }

        // Desequipar (grátis): /perfil volta ao PNG estático. Se
        // havia um equipado, volta à prévia dele com o aviso; sem
        // equipado, volta à lista.
        if (acao === 'btn_fundo_desequipar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const equipadoAntes = getLojaUser(ownerId).fundoAnimadoEquipado;
          desequiparFundoAnimado(ownerId);
          const fundoAntes = equipadoAntes ? getFundoAnimado(equipadoAntes) : null;
          if (fundoAntes) {
            await mostrarPreviaFundo(interaction, fundoAntes.id,
              `${emojiText('status_on')} Fundo animado **${fundoAntes.nome}** desequipado — seu /perfil voltou ao normal.`);
            return;
          }
          await atualizarSecaoFundos(interaction);
          return;
        }

        // ---- Ração do pet: comprar -> confirmar/cancelar ----
        // Abrir a confirmação (só o executor; sem saldo já avisa
        // na seção, sem abrir confirmação com saldo negativo).
        if (acao === 'btn_racao_comprar') {
          const [pacoteId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(ownerId);
          const pacote = getPacoteRacao(pacoteId);
          if (!pacote) {
            await atualizarSecaoRacao(interaction,
              `${emojiText('status_off')} Esse pacote de ração não existe.`);
            return;
          }
          const carteira = getCarteira(ownerId);
          if (carteira.moedas < pacote.preco) {
            await atualizarSecaoRacao(interaction,
              `${emojiText('status_off')} Você precisa de **${formatar(pacote.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(carteira.moedas)}** na carteira.`);
            return;
          }
          await atualizarComContainer(interaction,
            containerConfirmarRacao(ownerId, pacote, Date.now(), interaction.guildId));
          return;
        }

        // Confirmar a ração: dono, expiração, confirmação consumida
        // uma vez só e saldo revalidado na compra.
        if (acao === 'btn_racao_confirmar') {
          const [userId, pacoteId, ts] = resto;
          const voltarRacao = {
            customId: `btn_racao_voltar:${userId}`,
            label: 'Voltar às rações',
            emoji: 'pata',
          };
          // Dono errado não consome a confirmação do dono.
          if (await rejeitarSeOutro(interaction, userId, 'Essa compra é de outra pessoa.')) return;
          pararColetorEnvio(userId);
          const pacote = getPacoteRacao(pacoteId);
          if (!pacote) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('status_off')} Esse pacote de ração não existe mais.`, null, interaction.guildId, voltarRacao));
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('relogio')} Esta confirmação expirou. Abra a /loja novamente para comprar.`, null, interaction.guildId, voltarRacao));
            return;
          }
          // Síncrono, antes de qualquer await: clique duplo na
          // mesma confirmação não compra duas vezes.
          if (!consumirConfirmacao(interaction.customId, ts)) {
            const dados = getLojaUser(userId);
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('status_on')} Esta compra já foi confirmada.\nSeu estoque tem **${dados.racoes} ${dados.racoes === 1 ? 'ração' : 'rações'}** e sua carteira **${formatar(getCarteira(userId).moedas)} ${nomeMoeda(interaction.guildId)}**.`,
              null, interaction.guildId, voltarRacao,
            ));
            return;
          }
          const res = comprarRacao(userId, pacoteId);
          if (!res.ok) {
            const texto = res.motivo === 'sem_saldo'
              ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(res.saldo)}** na carteira. Nada foi cobrado.`
              : `${emojiText('status_off')} Não consegui concluir essa compra. Nada foi cobrado.`;
            await atualizarComContainer(interaction, containerTextoComVoltar(
              texto, null, interaction.guildId, voltarRacao));
            return;
          }
          const rotulo = pacote.quantidade === 1 ? '1 ração do pet' : `${pacote.quantidade} rações do pet`;
          await atualizarComContainer(interaction, containerTextoComVoltar(
            `${emojiText('status_on')} Você comprou **${rotulo}** por **${formatar(pacote.preco)} ${nomeMoeda(interaction.guildId)}**!\nSeu estoque agora tem **${res.racoes} ${res.racoes === 1 ? 'ração' : 'rações'}** e sua carteira **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.\n-# Alimente seu pet no /pet — cada vez consome 1 ração.`,
            null, interaction.guildId, voltarRacao,
          ));
          return;
        }

        // Cancelar a confirmação / voltar: seção da ração, sem cobrar.
        if (acao === 'btn_racao_cancelar' || acao === 'btn_racao_voltar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await atualizarSecaoRacao(interaction,
            acao === 'btn_racao_cancelar' ? 'Cancelado — nada foi cobrado.' : null);
          return;
        }

        // ---- Inventário: equipar / desequipar / Kurova / bio ----
        if (acao === 'btn_inv_equipar') {
          const [temaId] = resto;
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const res = equiparTema(interaction.user.id, temaId);
          if (!res.ok) {
            await atualizarInventario(interaction,
              `${emojiText('status_off')} Você ainda não tem esse tema.`);
            return;
          }
          await atualizarInventario(interaction,
            `${emojiText('status_on')} Tema **${getTema(temaId).nome}** equipado!`);
          return;
        }
        if (acao === 'btn_inv_desequipar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          desequiparTema(interaction.user.id);
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_yuna') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const atual = getLojaUser(interaction.user.id).mostrarYuna;
          const ligado = setMostrarYuna(interaction.user.id, !atual);
          await atualizarComContainer(interaction, containerLojaHub(
            interaction.user.id, 'pers-geral', null, interaction.guildId, nomeDoUsuario(interaction),
          )).catch(async () => {
            await interaction.followUp({
              content: `${emojiText('status_on')} Kurova no fundo dos cartões: **${ligado ? 'ligada' : 'desligada'}**.`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          });
          return;
        }
        if (acao === 'btn_inv_bio') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const modal = new ModalBuilder()
            .setCustomId('modal_inv_bio')
            .setTitle('Definir bio');
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('bio')
                .setLabel('A sua frase (até 100 caracteres)')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(BIO_MAX),
            ),
          );
          await interaction.showModal(modal);
          return;
        }
        if (acao === 'btn_inv_bio_remover') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          removerBio(interaction.user.id);
          await mostrarHub(interaction, 'pers-geral',
            `${emojiText('status_on')} Bio removida.`);
          return;
        }

        // ---- Banner próprio (Personalizados > Banner) ----
        // Enviar imagem: coletor de 60s aguardando a próxima mensagem
        // do usuário com anexo. Só precisa do anexo — não do conteúdo
        // da mensagem — então funciona mesmo sem o Message Content
        // Intent habilitado no Developer Portal.
        if (acao === 'btn_banner_enviar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          const userId = interaction.user.id;
          pararColetorEnvio(userId);
          const token = tokensEnvio.get(userId);
          await atualizarComContainer(interaction, containerHubAviso(userId, 'pers-banner',
            `${emojiText('quadro')} Manda a imagem aqui no chat em até **60 segundos** — assim que eu reconhecer a imagem, **apago a sua mensagem** e mostro a confirmação.\n-# PNG, JPG ou WEBP, até 5MB, no mínimo 800×200.`, interaction.guildId));
          if (!interaction.channel?.createMessageCollector) {
            await editarOuAvisar(interaction, containerHubAviso(userId, 'pers-banner',
              `${emojiText('status_off')} Não consegui abrir o envio aqui — tenta pelo botão Usar URL.`, interaction.guildId));
            return;
          }
          const coletor = interaction.channel.createMessageCollector({
            filter: (m) => m.author.id === userId && m.attachments.size > 0,
            max: 1,
            time: 60_000,
          });
          coletoresEnvio.set(userId, coletor);
          coletor.on('collect', async (msg) => {
            if (tokensEnvio.get(userId) !== token) return;
            const anexo = msg.attachments.first();
            const baixado = await baixarImagem(anexo.url);
            if (tokensEnvio.get(userId) !== token) return;
            if (!baixado.ok) {
              await editarOuAvisar(interaction, containerHubAviso(userId, 'pers-banner',
                `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[baixado.motivo] ?? 'Não consegui ler essa imagem.'} Manda outra aqui no chat.`, interaction.guildId));
              return;
            }
            const valido = validarImagem(baixado.buffer);
            if (tokensEnvio.get(userId) !== token) return;
            if (!valido.ok) {
              await erroValidacao(interaction, valido.motivo, valido);
              return;
            }
            // Imagem reconhecida: apaga a mensagem do usuário. Sem
            // permissão (ou em DM, onde o bot não apaga mensagem de
            // outra pessoa), avisa na confirmação — o banner segue.
            let aviso = null;
            try {
              await msg.delete();
            } catch {
              aviso = 'Não consegui apagar a sua mensagem (falta permissão), mas a imagem foi reconhecida.';
            }
            if (tokensEnvio.get(userId) !== token) return;
            await processarFonte(interaction, anexo.url, aviso);
          });
          coletor.on('end', async (coletadas, motivo) => {
            coletoresEnvio.delete(userId);
            if (motivo === 'navegou' || coletadas.size > 0) return;
            await editarOuAvisar(interaction, containerHubAviso(userId, 'pers-banner',
              `${emojiText('relogio')} Tempo esgotado — nenhuma imagem chegou em 60 segundos. Tenta de novo pelo botão Enviar imagem.`, interaction.guildId));
          });
          return;
        }

        // Usar URL: abre o modal com o campo do link.
        if (acao === 'btn_banner_url') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const modal = new ModalBuilder()
            .setCustomId('modal_banner_url')
            .setTitle('Banner por link');
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('url')
                .setLabel('Link direto da imagem')
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(500)
                .setPlaceholder('https://exemplo.com/banner.png'),
            ),
          );
          await interaction.showModal(modal);
          return;
        }

        // Remover banner (grátis, volta ao tema/banner pronto).
        if (acao === 'btn_banner_remover') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const res = removerBanner(interaction.user.id);
          if (!res.ok) {
            await atualizarSecaoBanner(interaction,
              `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo.`);
            return;
          }
          await atualizarSecaoBanner(interaction,
            `${emojiText('status_on')} Banner personalizado removido.`);
          return;
        }

        // Usar meu banner (reaplicar o salvo, grátis).
        if (acao === 'btn_banner_usar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const res = reaplicarBanner(interaction.user.id);
          if (!res.ok) {
            await atualizarSecaoBanner(interaction,
              `${emojiText('status_off')} Você não tem nenhum banner salvo para usar.`);
            return;
          }
          await atualizarSecaoBanner(interaction,
            `${emojiText('status_on')} Seu banner personalizado está em uso! Roda o /perfil pra ver.`);
          return;
        }

        // Confirmar o banner: baixa de novo, valida, sobe para o
        // GitHub e só depois debita (bloco síncrono, revalidando
        // tudo na hora).
        if (acao === 'btn_banner_confirmar') {
          const [userId, ts] = resto;
          if (await rejeitarSeOutro(interaction, userId, 'Essa confirmação é de outra pessoa.')) return;
          pararColetorEnvio(userId);
          const voltarBanner = {
            customId: `btn_loja_ir:pers-banner:${userId}`,
            label: 'Voltar ao banner',
            emoji: 'quadro',
          };
          const pendente = consumirPendente(userId, ts);
          if (!pendente) {
            await atualizarComContainer(interaction, containerTextoComVoltar(
              `${emojiText('relogio')} Esta confirmação expirou. Envie o banner novamente pela /loja, em Personalizados.`,
              null, interaction.guildId, voltarBanner));
            return;
          }
          await interaction.deferUpdate();
          const falhou = async (texto) => {
            await editarOuAvisar(interaction, containerTextoComVoltar(
              texto, null, interaction.guildId, voltarBanner));
          };
          const baixado = await baixarImagem(pendente.fonteUrl);
          if (!baixado.ok) {
            await falhou(`${emojiText('status_off')} Não consegui baixar a imagem de novo — manda o banner de novo pela /loja, em Personalizados.`);
            return;
          }
          const valido = validarImagem(baixado.buffer);
          if (!valido.ok) {
            await falhou(`${emojiText('status_off')} Essa imagem não vale mais — manda outra pela /loja, em Personalizados.`);
            return;
          }
          const enviado = await enviarBanner(userId, baixado.buffer, valido.tipo);
          if (!enviado.ok) {
            await falhou(`${emojiText('status_off')} Não consegui salvar o banner no GitHub agora — nada foi cobrado. Tenta de novo em um pouco.`);
            return;
          }
          const res = aplicarBannerNovo(userId, enviado.url, valido.tipo);
          if (!res.ok) {
            const texto = res.motivo === 'cooldown'
              ? `${emojiText('relogio')} Calma! Você só pode trocar o banner de novo em **${formatarTempoRestante(res.faltaMs)}**. Nada foi cobrado.`
              : res.motivo === 'sem_saldo'
                ? `${emojiText('status_off')} O banner custa **${formatar(res.preco)} ${nomeMoeda(interaction.guildId)}** e você só tem **${formatar(res.saldo)}** na carteira. Nada foi cobrado.`
                : `${emojiText('status_off')} Não consegui aplicar esse banner. Nada foi cobrado.`;
            await falhou(texto);
            return;
          }
          await editarOuAvisar(interaction, containerTextoComVoltar(
            `${emojiText('status_on')} Banner definido! Ele já está no topo do seu /perfil.\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.`,
            null, interaction.guildId, voltarBanner,
          ));
          return;
        }

        // Cancelar a confirmação do banner: Personalizados > Banner.
        if (acao === 'btn_banner_cancelar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          await atualizarSecaoBanner(interaction,
            'Cancelado — nada foi cobrado e o seu banner continua o mesmo.');
          return;
        }

        // Inventário: abrir Personalizados > Banner / remover / usar.
        if (acao === 'btn_inv_banner_definir') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          await atualizarSecaoBanner(interaction);
          return;
        }
        if (acao === 'btn_inv_banner_remover') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const res = removerBanner(interaction.user.id);
          if (!res.ok) {
            await atualizarInventario(interaction,
              `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo.`);
            return;
          }
          await atualizarInventario(interaction,
            `${emojiText('status_on')} Banner personalizado removido.`);
          return;
        }
        if (acao === 'btn_inv_banner_usar') {
          if (await rejeitarSeOutro(interaction, executorOpcional(resto), 'Essa loja é de outra pessoa.')) return;
          pararColetorEnvio(interaction.user.id);
          const res = reaplicarBanner(interaction.user.id);
          if (!res.ok) {
            await atualizarInventario(interaction,
              `${emojiText('status_off')} Você não tem nenhum banner salvo para usar.`);
            return;
          }
          await atualizarInventario(interaction,
            `${emojiText('status_on')} Seu banner personalizado está em uso! Roda o /perfil pra ver.`);
          return;
        }
        return;
      }

      // ---- Modal do nome do preset (btn_preset_salvar) ----
      // Salva o visual atual via store e atualiza o hub de presets
      // com aviso; sem slot livre, avisa o preço do slot extra.
      if (interaction.isModalSubmit() && interaction.customId === 'modal_preset_nome') {
        pararColetorEnvio(interaction.user.id);
        const nome = (interaction.fields.getTextInputValue('nome') ?? '').trim();
        if (nome.length < 2 || nome.length > 24) {
          await interaction.reply({
            content: `${emojiText('status_off')} O nome do preset precisa ter de 2 a 24 caracteres.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        const res = lojaStore.salvarPreset(interaction.user.id, nome);
        if (!res?.ok) {
          const precoSlot = lojaStore.PRECO_SLOT_PRESET ?? 1000;
          const maxPresets = lojaStore.MAX_PRESETS ?? 8;
          const texto = (res?.motivo === 'sem_slot' || res?.motivo === 'limite' || res?.motivo === 'sem_slots')
            ? `${emojiText('status_off')} Você não tem slot livre para salvar outro preset. Um slot extra custa **${formatar(precoSlot)} ${nomeMoeda(interaction.guildId)}** (até **${maxPresets} presets**) — compra aqui nos Presets ou exclui um preset antigo.`
            : res?.motivo === 'nome_duplicado'
              ? `${emojiText('status_off')} Você já tem um preset chamado **${nome}**. Escolhe outro nome.`
              : (res?.motivo === 'nome_invalido' || res?.motivo === 'nome_curto' || res?.motivo === 'nome_longo')
                ? `${emojiText('status_off')} O nome do preset precisa ter de 2 a 24 caracteres.`
                : `${emojiText('status_off')} Não consegui salvar esse preset. Tenta de novo.`;
          await atualizarPresets(interaction, texto).catch(async () => {
            await interaction.reply({ content: texto, flags: MessageFlags.Ephemeral }).catch(() => {});
          });
          return;
        }
        const nomeSalvo = res.preset?.nome ?? nome;
        await atualizarPresets(interaction,
          `${emojiText('status_on')} Preset **${nomeSalvo}** salvo com o seu visual atual!`).catch(async () => {
          await interaction.reply({
            content: `${emojiText('status_on')} Preset **${nomeSalvo}** salvo com o seu visual atual!`,
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
        });
        return;
      }

      // ---- Modal da bio (do inventário) ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_inv_bio') {
        pararColetorEnvio(interaction.user.id);
        const texto = interaction.fields.getTextInputValue('bio');
        const res = setBio(interaction.user.id, texto);
        if (!res.ok) {
          const motivo = res.motivo === 'bio_longa'
            ? `A bio tem no máximo ${BIO_MAX} caracteres.`
            : res.motivo === 'bio_proibida'
              ? 'A bio não pode ter @everyone, @here nem links.'
              : 'Escreva um texto para a sua bio.';
          await interaction.reply({ content: `${emojiText('status_off')} ${motivo}`, flags: MessageFlags.Ephemeral });
          return;
        }
        // O modal veio de Personalizados > Geral: atualiza o painel.
        await mostrarHub(interaction, 'pers-geral',
          `${emojiText('status_on')} Bio definida: “${res.bio}”`).catch(async () => {
          await interaction.reply({ content: `${emojiText('status_on')} Bio definida: “${res.bio}”`, flags: MessageFlags.Ephemeral }).catch(() => {});
        });
        return;
      }

      // ---- Modal do banner por link (Personalizados > Banner) ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_banner_url') {
        pararColetorEnvio(interaction.user.id);
        const link = interaction.fields.getTextInputValue('url');
        if (!/^https?:\/\//i.test(link ?? '')) {
          await interaction.reply({ content: `${emojiText('status_off')} Este link não é válido. Envie um link direto começando com http:// ou https://.`, flags: MessageFlags.Ephemeral });
          return;
        }
        await interaction.deferUpdate();
        await processarFonte(interaction, link);
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação da loja:', err);
      if (interaction.isButton() || interaction.isModalSubmit() || interaction.isStringSelectMenu()) {
        await responderErroInteracao(interaction, 'Ocorreu um erro na loja. Tente novamente.');
      }
    }
  },
};
