// Evento: interações da Loja (/loja — o hub único de loja,
// inventário e banner — e /bio).
// Arquivo separado do interactionCreate.js: o discord.js chama TODOS
// os listeners de InteractionCreate, então este só trata os customIds
// dele (menu_loja_*, btn_loja_*, btn_inv_*, btn_banner_* e os modais
// modal_inv_bio/modal_banner_url) e ignora o resto.
// O hub: o select menu no topo (menu_loja:<executor>) troca entre
// as seções Comprar temas / Fundos animados / Ração do pet / Meu
// inventário / Banner personalizado / Cor de fundo / Cores do
// perfil, com edit na mesma
// mensagem. Só o executor navega. A ração do pet (pacotes de
// 1/5/10) segue o mesmo desenho dos temas: botão com executor,
// confirmação com preço/saldo/estoque, saldo revalidado no clique
// e confirmação consumida uma vez só (clique duplo não compra
// duas vezes — ração é consumível, não tem o "já possui" do tema).
// A cor de fundo do /perfil é grátis (cooldown de 5 min) e usa o
// select menu_corfundo:<executor>.
// A compra passa por confirmação: o botão Comprar mostra o painel
// de confirmação (com o preço e o saldo antes/depois); o Confirmar
// revalida o saldo e executa a compra num bloco síncrono — se a
// pessoa já comprou ou ficou sem saldo no meio do caminho, nada é
// debitado. A confirmação expira em 5 minutos.
// O banner (150 moedas por mudança, cooldown de 1h) tem 4 ações na
// seção Banner personalizado: Enviar imagem (coletor de 60s — o bot
// apaga a mensagem depois de reconhecer a imagem), Usar URL (modal),
// Remover (grátis) e Usar meu banner (reaplicar o salvo, grátis).
// REGRA: as mensagens da loja são Components V2 (IsComponentsV2).
// Ao EDITAR uma mensagem V2, o Discord PROÍBE o campo `content`
// (erro 50035) — por isso todo editReply/update aqui usa container
// V2, nunca `content`. Só `reply`/`followUp` (mensagem nova) usam
// `content`. Após deferUpdate, um erro precisa de resposta visível,
// nunca falhar em silêncio.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  TextDisplayBuilder,
} = require('discord.js');
const { rejeitarSeOutro, responderErroInteracao } = require('../utils/interacao');
const { formatar, getCarteira } = require('../database/economy');
const { nomeMoeda } = require('../database/config');
const { emojiText, emojiOption } = require('../utils/emojis');
const { getTema } = require('../systems/loja/temas');
const { getFundoAnimado } = require('../systems/loja/fundosAnimados');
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
} = require('../systems/loja/store');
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
  SECOES_LOJA,
  containerLojaHub,
  containerConfirmarCompra,
  containerConfirmarFundo,
  containerConfirmarRacao,
  containerConfirmarBanner,
  containerTextoComVoltar,
  containerHubAviso,
  nomeCorFundo,
  nomeCorPerfil,
} = require('../systems/loja/painel');

const CONFIRMAR_TTL_MS = 5 * 60 * 1000;

// Confirmações de ração já consumidas (chave: o customId inteiro).
// Marcada de forma SÍNCRONA no clique, antes de qualquer await:
// o segundo clique da mesma confirmação (duplo clique, retry do
// Discord) encontra a marca e não compra de novo. Entradas velhas
// são limpas a cada confirmação (a confirmação expira em 5 min).
const confirmacoesRacaoUsadas = new Map();

function consumirConfirmacaoRacao(chave, ts) {
  const agora = Date.now();
  for (const [k, quando] of confirmacoesRacaoUsadas) {
    if (agora - quando > CONFIRMAR_TTL_MS) confirmacoesRacaoUsadas.delete(k);
  }
  if (confirmacoesRacaoUsadas.has(chave)) return false;
  confirmacoesRacaoUsadas.set(chave, Number(ts) || agora);
  return true;
}

// ---- Coletor do "Enviar imagem": no máximo um por usuário ----
// Navegar pelo menu (ou clicar de novo em Enviar) para o coletor
// antigo — o token impede que um handler antigo edite o painel
// depois que o usuário já foi para outra seção.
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

async function atualizarLoja(interaction) {
  await interaction.update({
    components: [containerLojaHub(interaction.user.id, 'comprar', null, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function atualizarInventario(interaction) {
  await interaction.update({
    components: [containerLojaHub(interaction.user.id, 'inventario', null, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function atualizarSecaoFundos(interaction, aviso = null) {
  await interaction.update({
    components: [containerLojaHub(interaction.user.id, 'fundos', aviso, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function atualizarSecaoRacao(interaction, aviso = null) {
  await interaction.update({
    components: [containerLojaHub(interaction.user.id, 'racao', aviso, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

async function atualizarSecaoBanner(interaction) {
  await interaction.update({
    components: [containerLojaHub(interaction.user.id, 'banner', null, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

// ---- Banner: validação e confirmação (antes era /banner) ----
// processarFonte roda DEPOIS que a interação já foi respondida
// (update do botão ou deferUpdate do modal), por isso usa editReply
// com container V2 — nunca `content`.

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
  await interaction.editReply({
    components: [containerHubAviso(interaction.user.id, 'banner',
      `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[motivo] ?? 'Essa imagem não vale.'}${detalhe}`, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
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
    await interaction.editReply({
      components: [containerHubAviso(userId, 'banner',
        `${emojiText('relogio')} Calma! Você só pode trocar o banner de novo em **${formatarTempoRestante(cooldown.faltaMs)}**. Remover o banner atual é grátis — usa o botão Remover banner aqui na seção Banner personalizado.`, interaction.guildId)],
      flags: MessageFlags.IsComponentsV2,
    }).catch(() => {});
    return;
  }
  const carteira = getCarteira(userId);
  if (carteira.moedas < PRECO_BANNER) {
    await interaction.editReply({
      components: [containerHubAviso(userId, 'banner',
        `${emojiText('status_off')} O banner custa **${formatar(PRECO_BANNER)} ${nomeMoeda(interaction.guildId)}** e você só tem **${formatar(carteira.moedas)}** na carteira.`, interaction.guildId)],
      flags: MessageFlags.IsComponentsV2,
    }).catch(() => {});
    return;
  }
  const ts = criarPendente(userId, { fonteUrl, tipo: valido.tipo });
  await interaction.editReply({
    components: [containerConfirmarBanner(userId, {
      largura: valido.largura,
      altura: valido.altura,
      bytes: valido.bytes,
      aviso,
    }, ts, interaction.guildId)],
    flags: MessageFlags.IsComponentsV2,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Select menu do hub da /loja (só o executor navega) ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_loja:')) {
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.').catch(() => true)) return;
        pararColetorEnvio(ownerId);
        const secao = SECOES_LOJA[interaction.values[0]] ? interaction.values[0] : 'comprar';
        await interaction.update({
          components: [containerLojaHub(ownerId, secao, null, interaction.guildId)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
        return;
      }

      // ---- Select menu da cor de fundo do /perfil (só o executor) ----
      // Trocar é grátis, cooldown de 5 min; voltar ao padrão do tema
      // é grátis e não entra no cooldown. Aplica na hora e confirma
      // com uma mensagem efêmera mostrando a cor.
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_corfundo:')) {
        const ownerId = interaction.customId.split(':')[1];
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.').catch(() => true)) return;
        const corId = interaction.values[0];
        const res = setCorFundo(ownerId, corId);
        if (!res.ok && res.motivo === 'cooldown') {
          await interaction.update({
            components: [containerLojaHub(ownerId, 'corfundo',
              `${emojiText('relogio')} Calma! Você só pode trocar a cor do fundo de novo em **${formatarTempoRestante(res.faltaMs)}**. Voltar ao padrão do tema é grátis — escolhe "Padrão do tema" no menu.`, interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: `${emojiText('status_off')} Essa cor não existe.`, flags: MessageFlags.Ephemeral }).catch(() => {});
          return;
        }
        await interaction.update({
          components: [containerLojaHub(ownerId, 'corfundo', null, interaction.guildId)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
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
        if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.').catch(() => true)) return;
        const rotulo = ehBarra ? 'barra de XP' : 'círculo do avatar';
        const res = ehBarra
          ? setCorBarra(ownerId, interaction.values[0])
          : setCorCirculo(ownerId, interaction.values[0]);
        if (!res.ok && res.motivo === 'cooldown') {
          await interaction.update({
            components: [containerLojaHub(ownerId, 'cores',
              `${emojiText('relogio')} Calma! Você só pode trocar a cor da ${rotulo} de novo em **${formatarTempoRestante(res.faltaMs)}**. Voltar ao padrão do tema é grátis — escolhe "Padrão do tema" no menu.`, interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }
        if (!res.ok) {
          await interaction.reply({ content: `${emojiText('status_off')} Essa cor não existe.`, flags: MessageFlags.Ephemeral }).catch(() => {});
          return;
        }
        await interaction.update({
          components: [containerLojaHub(ownerId, 'cores', null, interaction.guildId)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
        const nome = res.cor ? nomeCorPerfil(res.cor.hex) : 'Padrão do tema';
        await interaction.followUp({
          content: `${emojiText('status_on')} Cor da ${rotulo} do seu /perfil: **${nome}**! Roda o /perfil pra ver.`,
          flags: MessageFlags.Ephemeral,
        }).catch(() => {});
        return;
      }

      // ---- Botões da loja e do inventário ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        // Atualizar: recarrega a seção atual com dados frescos
        // (saldo, temas, cores, banner). Só o executor clica.
        if (acao === 'btn_loja_atualizar') {
          const [secao, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.').catch(() => true)) return;
          pararColetorEnvio(ownerId);
          await interaction.update({
            components: [containerLojaHub(ownerId, SECOES_LOJA[secao] ? secao : 'comprar', null, interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Abrir a confirmação de compra (painel efêmero da /loja).
        if (acao === 'btn_loja_comprar') {
          const tema = getTema(resto[0]);
          if (!tema || resto[0] === 'padrao') return;
          await interaction.update({
            components: [containerConfirmarCompra(interaction.user.id, tema, Date.now(), interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // Confirmar a compra: dono, expiração, saldo revalidado.
        if (acao === 'btn_loja_confirmar') {
          const [userId, temaId, ts] = resto;
          if (await rejeitarSeOutro(interaction, userId, 'Essa compra é de outra pessoa.')) return;
          const tema = getTema(temaId);
          if (!tema || temaId === 'padrao') {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('status_off')} Esse tema não existe mais.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('relogio')} Esta confirmação expirou. Abra a /loja novamente para comprar.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          const res = comprarTema(userId, temaId);
          if (!res.ok) {
            const texto = res.motivo === 'ja_possui'
              ? `${emojiText('status_off')} Você já tem o tema **${tema.nome}**!`
              : res.motivo === 'sem_saldo'
                ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(res.saldo)}** na carteira.`
                : `${emojiText('status_off')} Não consegui concluir essa compra.`;
            await interaction.update({
              components: [containerTextoComVoltar(texto)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          await interaction.update({
            components: [containerTextoComVoltar(
              `${emojiText('status_on')} Você comprou o tema **${tema.nome}** por **${formatar(tema.preco)} ${nomeMoeda(interaction.guildId)}**!\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.`,
              temaId,
            )],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }

        // Cancelar a confirmação: volta para a loja.
        if (acao === 'btn_loja_cancelar' || acao === 'btn_loja_voltar') {
          pararColetorEnvio(interaction.user.id);
          await atualizarLoja(interaction);
          return;
        }

        // ---- Fundos animados: comprar → confirmar/cancelar ----
        // Mesmo desenho da ração: botão com executor, confirmação
        // com preço/saldo, saldo revalidado no clique. A posse
        // protege do clique duplo (segundo confirmar = "já tem",
        // sem debitar de novo). Equipar/desequipar são grátis.
        if (acao === 'btn_fundo_comprar') {
          const [fundoId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          const fundo = getFundoAnimado(fundoId);
          if (!fundo) {
            await atualizarSecaoFundos(interaction,
              `${emojiText('status_off')} Esse fundo animado não existe.`);
            return;
          }
          const dados = getLojaUser(ownerId);
          if (dados.fundosAnimados.includes(fundoId)) {
            await atualizarSecaoFundos(interaction,
              `${emojiText('status_off')} Você já tem o fundo **${fundo.nome}** — é só equipar.`);
            return;
          }
          const carteira = getCarteira(ownerId);
          if (carteira.moedas < fundo.preco) {
            await atualizarSecaoFundos(interaction,
              `${emojiText('status_off')} Você precisa de **${formatar(fundo.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(carteira.moedas)}** na carteira.`);
            return;
          }
          await interaction.update({
            components: [containerConfirmarFundo(ownerId, fundo, Date.now(), interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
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
          const fundo = getFundoAnimado(fundoId);
          if (!fundo) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('status_off')} Esse fundo animado não existe mais.`, null, interaction.guildId, voltarFundos)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('relogio')} Esta confirmação expirou. Abra a /loja novamente para comprar.`, null, interaction.guildId, voltarFundos)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          const res = comprarFundoAnimado(userId, fundoId);
          if (!res.ok) {
            const texto = res.motivo === 'ja_possui'
              ? `${emojiText('status_off')} Você já tem o fundo **${fundo.nome}**! Nada foi cobrado de novo.`
              : res.motivo === 'sem_saldo'
                ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(res.saldo)}** na carteira. Nada foi cobrado.`
                : `${emojiText('status_off')} Não consegui concluir essa compra. Nada foi cobrado.`;
            await interaction.update({
              components: [containerTextoComVoltar(texto, null, interaction.guildId, voltarFundos)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          await interaction.update({
            components: [containerTextoComVoltar(
              `${emojiText('status_on')} Você comprou o fundo animado **${fundo.nome}** por **${formatar(fundo.preco)} ${nomeMoeda(interaction.guildId)}**!\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.\n-# Equipe para o seu /perfil ficar animado.`,
              null, interaction.guildId,
              { ...voltarFundos, equiparFundo: { id: fundoId, userId } },
            )],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Cancelar a confirmação / voltar: seção dos fundos.
        if (acao === 'btn_fundo_cancelar' || acao === 'btn_fundo_voltar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await atualizarSecaoFundos(interaction);
          return;
        }

        // Equipar fundo possuído (grátis, um por vez).
        if (acao === 'btn_fundo_equipar') {
          const [fundoId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          const res = equiparFundoAnimado(ownerId, fundoId);
          if (!res.ok) {
            await atualizarSecaoFundos(interaction,
              `${emojiText('status_off')} Você ainda não tem esse fundo animado. Compre-o primeiro aqui na seção Fundos animados.`);
            return;
          }
          await atualizarSecaoFundos(interaction);
          return;
        }

        // Desequipar (grátis): /perfil volta ao PNG estático.
        if (acao === 'btn_fundo_desequipar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          desequiparFundoAnimado(ownerId);
          await atualizarSecaoFundos(interaction);
          return;
        }

        // ---- Ração do pet: comprar → confirmar/cancelar ----
        // Abrir a confirmação (só o executor; sem saldo já avisa
        // na seção, sem abrir confirmação com saldo negativo).
        if (acao === 'btn_racao_comprar') {
          const [pacoteId, ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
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
          await interaction.update({
            components: [containerConfirmarRacao(ownerId, pacote, Date.now(), interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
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
          if (interaction.user.id !== userId) {
            await rejeitarSeOutro(interaction, userId, 'Essa compra é de outra pessoa.');
            return;
          }
          const pacote = getPacoteRacao(pacoteId);
          if (!pacote) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('status_off')} Esse pacote de ração não existe mais.`, null, interaction.guildId, voltarRacao)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          if (Date.now() - Number(ts) > CONFIRMAR_TTL_MS) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('relogio')} Esta confirmação expirou. Abra a /loja novamente para comprar.`, null, interaction.guildId, voltarRacao)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          // Síncrono, antes de qualquer await: clique duplo na
          // mesma confirmação não compra duas vezes.
          if (!consumirConfirmacaoRacao(interaction.customId, ts)) {
            const dados = getLojaUser(userId);
            await interaction.update({
              components: [containerTextoComVoltar(
                `${emojiText('status_on')} Esta compra já foi confirmada.\nSeu estoque tem **${dados.racoes} ${dados.racoes === 1 ? 'ração' : 'rações'}** e sua carteira **${formatar(getCarteira(userId).moedas)} ${nomeMoeda(interaction.guildId)}**.`,
                null, interaction.guildId, voltarRacao,
              )],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          const res = comprarRacao(userId, pacoteId);
          if (!res.ok) {
            const texto = res.motivo === 'sem_saldo'
              ? `${emojiText('status_off')} Você precisa de **${formatar(res.preco)} ${nomeMoeda(interaction.guildId)}** e só tem **${formatar(res.saldo)}** na carteira. Nada foi cobrado.`
              : `${emojiText('status_off')} Não consegui concluir essa compra. Nada foi cobrado.`;
            await interaction.update({
              components: [containerTextoComVoltar(texto, null, interaction.guildId, voltarRacao)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          const rotulo = pacote.quantidade === 1 ? '1 ração do pet' : `${pacote.quantidade} rações do pet`;
          await interaction.update({
            components: [containerTextoComVoltar(
              `${emojiText('status_on')} Você comprou **${rotulo}** por **${formatar(pacote.preco)} ${nomeMoeda(interaction.guildId)}**!\nSeu estoque agora tem **${res.racoes} ${res.racoes === 1 ? 'ração' : 'rações'}** e sua carteira **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.\n-# Alimente seu pet no /pet — cada vez consome 1 ração.`,
              null, interaction.guildId, voltarRacao,
            )],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Cancelar a confirmação / voltar: seção da ração, sem cobrar.
        if (acao === 'btn_racao_cancelar' || acao === 'btn_racao_voltar') {
          const [ownerId] = resto;
          if (await rejeitarSeOutro(interaction, ownerId, 'Essa loja é de outra pessoa.')) return;
          await atualizarSecaoRacao(interaction);
          return;
        }

        // Equipar um tema possuído (botão da /loja).
        if (acao === 'btn_loja_equipar') {
          const res = equiparTema(interaction.user.id, resto[0]);
          if (!res.ok) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('status_off')} Você ainda não tem esse tema. Compre-o primeiro na /loja.`)],
              flags: MessageFlags.IsComponentsV2,
            });
            return;
          }
          await atualizarLoja(interaction);
          return;
        }

        // ---- Inventário: equipar / desequipar / Kurova / bio ----
        if (acao === 'btn_inv_equipar') {
          const res = equiparTema(interaction.user.id, resto[0]);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você ainda não tem esse tema.`, flags: MessageFlags.Ephemeral });
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_desequipar') {
          desequiparTema(interaction.user.id);
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_yuna') {
          const atual = getLojaUser(interaction.user.id).mostrarYuna;
          const ligado = setMostrarYuna(interaction.user.id, !atual);
          await interaction.update({
            components: [containerLojaHub(interaction.user.id, 'inventario', null, interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({
              content: `${emojiText('status_on')} Kurova no fundo dos cartões: **${ligado ? 'ligada' : 'desligada'}**.`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          });
          return;
        }
        if (acao === 'btn_inv_bio') {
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
          removerBio(interaction.user.id);
          await atualizarInventario(interaction);
          return;
        }

        // ---- Banner personalizado (seção do hub) ----
        // Enviar imagem: coletor de 60s aguardando a próxima mensagem
        // do usuário com anexo. Só precisa do anexo — não do conteúdo
        // da mensagem — então funciona mesmo sem o Message Content
        // Intent habilitado no Developer Portal.
        if (acao === 'btn_banner_enviar') {
          const userId = interaction.user.id;
          pararColetorEnvio(userId);
          const token = tokensEnvio.get(userId);
          await interaction.update({
            components: [containerHubAviso(userId, 'banner',
              `${emojiText('quadro')} Manda a imagem aqui no chat em até **60 segundos** — assim que eu reconhecer a imagem, **apago a sua mensagem** e mostro a confirmação.\n-# PNG, JPG ou WEBP, até 5MB, no mínimo 800×200.`, interaction.guildId)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          if (!interaction.channel?.createMessageCollector) {
            await interaction.editReply({
              components: [containerHubAviso(userId, 'banner',
                `${emojiText('status_off')} Não consegui abrir o envio aqui — tenta pelo botão Usar URL.`, interaction.guildId)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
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
              await interaction.editReply({
                components: [containerHubAviso(userId, 'banner',
                  `${emojiText('status_off')} ${MOTIVOS_VALIDACAO[baixado.motivo] ?? 'Não consegui ler essa imagem.'} Manda outra aqui no chat.`, interaction.guildId)],
                flags: MessageFlags.IsComponentsV2,
              }).catch(() => {});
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
            await interaction.editReply({
              components: [containerHubAviso(userId, 'banner',
                `${emojiText('relogio')} Tempo esgotado — nenhuma imagem chegou em 60 segundos. Tenta de novo pelo botão Enviar imagem.`, interaction.guildId)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          });
          return;
        }

        // Usar URL: abre o modal com o campo do link.
        if (acao === 'btn_banner_url') {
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

        // Remover banner (grátis, volta ao tema).
        if (acao === 'btn_banner_remover') {
          const res = removerBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
          }
          await atualizarSecaoBanner(interaction);
          return;
        }

        // Usar meu banner (reaplicar o salvo, grátis).
        if (acao === 'btn_banner_usar') {
          const res = reaplicarBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner salvo para usar.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
          }
          await atualizarSecaoBanner(interaction);
          return;
        }

        // Confirmar o banner: baixa de novo, valida, sobe para o
        // GitHub e só depois debita (bloco síncrono, revalidando
        // tudo na hora).
        if (acao === 'btn_banner_confirmar') {
          const [userId, ts] = resto;
          if (await rejeitarSeOutro(interaction, userId, 'Essa confirmação é de outra pessoa.')) return;
          const pendente = consumirPendente(userId, ts);
          if (!pendente) {
            await interaction.update({
              components: [containerTextoComVoltar(`${emojiText('relogio')} Esta confirmação expirou. Envie o banner novamente pela /loja, na seção Banner personalizado.`)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
            return;
          }
          await interaction.deferUpdate().catch(() => {});
          const falhou = async (texto) => {
            await interaction.editReply({
              components: [containerTextoComVoltar(texto)],
              flags: MessageFlags.IsComponentsV2,
            }).catch(() => {});
          };
          const baixado = await baixarImagem(pendente.fonteUrl);
          if (!baixado.ok) {
            await falhou(`${emojiText('status_off')} Não consegui baixar a imagem de novo — manda o banner de novo pela /loja, na seção Banner personalizado.`);
            return;
          }
          const valido = validarImagem(baixado.buffer);
          if (!valido.ok) {
            await falhou(`${emojiText('status_off')} Essa imagem não vale mais — manda outra pela /loja, na seção Banner personalizado.`);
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
          await interaction.editReply({
            components: [containerTextoComVoltar(
              `${emojiText('status_on')} Banner definido! Ele já está no topo do seu /perfil.\nSua carteira agora tem **${formatar(res.saldoDepois)} ${nomeMoeda(interaction.guildId)}**.`,
            )],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Cancelar a confirmação do banner: volta para a seção.
        if (acao === 'btn_banner_cancelar') {
          await interaction.update({
            components: [containerTextoComVoltar('Cancelado — nada foi cobrado e o seu banner continua o mesmo.')],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
          return;
        }

        // Inventário: abrir a seção do banner (o botão agora navega
        // dentro do hub, em vez de explicar os caminhos do /banner).
        if (acao === 'btn_inv_banner_definir') {
          await atualizarSecaoBanner(interaction);
          return;
        }
        if (acao === 'btn_inv_banner_remover') {
          const res = removerBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner personalizado ativo.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        if (acao === 'btn_inv_banner_usar') {
          const res = reaplicarBanner(interaction.user.id);
          if (!res.ok) {
            await interaction.reply({ content: `${emojiText('status_off')} Você não tem nenhum banner salvo para usar.`, flags: MessageFlags.Ephemeral }).catch(() => {});
            return;
          }
          await atualizarInventario(interaction);
          return;
        }
        return;
      }

      // ---- Modal da bio (do /inventario) ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_inv_bio') {
        const texto = interaction.fields.getTextInputValue('bio');
        const res = setBio(interaction.user.id, texto);
        if (!res.ok) {
          const motivo = res.motivo === 'bio_longa'
            ? `A bio tem no máximo ${BIO_MAX} caracteres.`
            : res.motivo === 'bio_proibida'
              ? 'A bio não pode ter @everyone, @here nem links.'
              : 'Escreva um texto para a sua bio.';
          await interaction.reply({ content: `${emojiText('status_off')} ${motivo}`, flags: MessageFlags.Ephemeral }).catch(() => {});
          return;
        }
        // O modal veio do painel do inventário: atualiza o painel.
        await interaction.update({
          components: [containerLojaHub(interaction.user.id, 'inventario', null, interaction.guildId)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(async () => {
          await interaction.reply({ content: `${emojiText('status_on')} Bio definida: “${res.bio}”`, flags: MessageFlags.Ephemeral }).catch(() => {});
        });
        return;
      }

      // ---- Modal do banner por link (da seção Banner) ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_banner_url') {
        const link = interaction.fields.getTextInputValue('url');
        if (!/^https?:\/\//i.test(link ?? '')) {
          await interaction.reply({ content: `${emojiText('status_off')} Este link não é válido. Envie um link direto começando com http:// ou https://.`, flags: MessageFlags.Ephemeral }).catch(() => {});
          return;
        }
        await interaction.deferUpdate().catch(() => {});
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
