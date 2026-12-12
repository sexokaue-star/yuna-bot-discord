// Evento: interações do /investir (botões de comprar/vender/
// atualizar e os modais de valor). Listener próprio; só trata a
// lista fechada de customIds abaixo e ignora o resto — o prefixo
// btn_inv_*/modal_inv_* também é usado pelo inventário da /loja
// (btn_inv_equipar, modal_inv_bio...), então nada de casar só pelo
// prefixo. Só quem abriu o /investir interage (executor no
// customId, padrão do /autorole).
//
// Compra/venda revalidam saldo/posição no clique (store síncrono):
// clique duplo nunca debita além do saldo nem vende duas vezes a
// mesma posição. Erro vira followUp efêmero sem fechar o painel
// (deferUpdate + followUp); sucesso edita o painel na mesma
// mensagem. Regra V2: ao EDITAR uma mensagem V2, nunca `content`.
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { nomeMoeda } = require('../database/config');
const { emojiText } = require('../utils/emojis');
const { responderErroInteracao } = require('../utils/interacao');
const { COMPRA_MINIMA, comprar, vender } = require('../systems/investimento/store');
const { containerInvestir, fmtMoedas, fmtCotas } = require('../systems/investimento/painel');

const BOTOES = new Set([
  'btn_inv_comprar_100',
  'btn_inv_comprar_500',
  'btn_inv_comprar_1000',
  'btn_inv_comprar_valor',
  'btn_inv_vender_100',
  'btn_inv_vender_500',
  'btn_inv_vender_tudo',
  'btn_inv_vender_valor',
  'btn_inv_atualizar',
]);
const MODAIS = new Set(['modal_inv_comprar', 'modal_inv_vender']);

function separarExecutor(cid) {
  const i = cid.lastIndexOf(':');
  if (i < 0) return { base: cid, executorId: null };
  return { base: cid.slice(0, i), executorId: cid.slice(i + 1) };
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

function painelAtual(interaction) {
  return containerInvestir(interaction.user.id, {
    guildId: interaction.guildId,
    avatarUrl: avatarUrl(interaction),
  });
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

// Erro sem fechar o painel: confirma o clique com deferUpdate (o
// painel continua como está) e avisa em followUp efêmero.
async function erroSemFechar(interaction, mensagem) {
  if (!interaction.deferred && !interaction.replied) {
    await interaction.deferUpdate().catch(() => {});
  }
  await interaction.followUp({
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
}

// Sucesso: edita o painel na mesma mensagem e confirma em efêmero.
// Se a edição falhar depois do defer, a confirmação ainda sai.
async function sucesso(interaction, mensagem) {
  const payload = { components: [painelAtual(interaction)], flags: MessageFlags.IsComponentsV2 };
  if (!interaction.deferred && !interaction.replied) {
    await interaction.update(payload).catch(async () => {
      await interaction.followUp({
        content: `${emojiText('status_off')} Não consegui atualizar o /investir. Abra o /investir novamente.`,
        flags: MessageFlags.Ephemeral,
      }).catch(() => {});
    });
  } else {
    await interaction.editReply(payload).catch(() => {});
  }
  await interaction.followUp({
    content: `${emojiText('status_on')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
}

function textoErro(res, nome) {
  switch (res.motivo) {
    case 'valor_minimo':
      return `A compra mínima é de **${fmtMoedas(COMPRA_MINIMA)} ${nome}**.`;
    case 'sem_saldo':
      return `Saldo insuficiente: você tem **${fmtMoedas(res.saldo)} ${nome}** na carteira.`;
    case 'sem_posicao':
      return 'Você ainda não tem cotas para vender.';
    case 'posicao_insuficiente':
      return `Sua posição vale **${fmtMoedas(res.valorAtual)} ${nome}** agora. Venda um valor menor ou use **Vender tudo**.`;
    default:
      return 'Valor inválido. Use um número inteiro de moedas.';
  }
}

async function executarCompra(interaction, valor) {
  const nome = nomeMoeda(interaction.guildId);
  const res = comprar(interaction.user.id, valor);
  if (!res.ok) {
    await erroSemFechar(interaction, textoErro(res, nome));
    return;
  }
  await sucesso(interaction,
    `Você comprou **${fmtCotas(res.cotas)} cotas** por **${fmtMoedas(res.valor)} ${nome}**. Carteira: **${fmtMoedas(res.saldo)} ${nome}**.`);
}

async function executarVenda(interaction, valor) {
  const nome = nomeMoeda(interaction.guildId);
  const res = vender(interaction.user.id, valor);
  if (!res.ok) {
    await erroSemFechar(interaction, textoErro(res, nome));
    return;
  }
  await sucesso(interaction,
    `Você vendeu **${fmtCotas(res.cotas)} cotas** por **${fmtMoedas(res.credito)} ${nome}**. Carteira: **${fmtMoedas(res.saldo)} ${nome}**.`);
}

function modalValor(tipo, userId, nome) {
  const comprarModal = tipo === 'comprar';
  const modal = new ModalBuilder()
    .setCustomId(`modal_inv_${tipo}:${userId}`)
    .setTitle(comprarModal ? 'Comprar cotas da Kurova' : 'Vender cotas da Kurova');
  modal.addComponents(
    new ActionRowBuilder().addComponents(
      new TextInputBuilder()
        .setCustomId('valor')
        .setLabel(comprarModal ? `Valor em ${nome} (mín. ${COMPRA_MINIMA})` : `Valor em ${nome} para vender`)
        .setStyle(TextInputStyle.Short)
        .setRequired(true)
        .setMaxLength(15)
        .setPlaceholder('Ex.: 250'),
    ),
  );
  return modal;
}

// Aceita "1000", "1.000" e "1 000"; devolve inteiro ou NaN.
function parseValor(texto) {
  const limpo = String(texto ?? '').trim().replace(/\s+/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(limpo)) return Number(limpo.replace(/\./g, ''));
  if (/^\d+$/.test(limpo)) return Number(limpo);
  return NaN;
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      const ehBotao = interaction.isButton() && BOTOES.has(cid);
      const ehModal = interaction.isModalSubmit() && MODAIS.has(cid);
      if (!ehBotao && !ehModal) return;

      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /investir pode usar este painel. Rode /investir para abrir o seu.');
        return;
      }

      if (ehModal) {
        const valor = parseValor(interaction.fields?.getTextInputValue?.('valor'));
        if (!Number.isFinite(valor)) {
          await erroSemFechar(interaction, 'Valor inválido. Use um número inteiro de moedas, ex.: 250.');
          return;
        }
        if (cid === 'modal_inv_comprar') await executarCompra(interaction, valor);
        else await executarVenda(interaction, valor);
        return;
      }

      switch (cid) {
        case 'btn_inv_atualizar':
          await interaction.update({
            components: [painelAtual(interaction)],
            flags: MessageFlags.IsComponentsV2,
          }).catch(async () => {
            await interaction.followUp({
              content: `${emojiText('status_off')} Não consegui atualizar o /investir. Abra o /investir novamente.`,
              flags: MessageFlags.Ephemeral,
            }).catch(() => {});
          });
          return;
        case 'btn_inv_comprar_valor':
          await interaction.showModal(modalValor('comprar', interaction.user.id, nomeMoeda(interaction.guildId)));
          return;
        case 'btn_inv_vender_valor':
          await interaction.showModal(modalValor('vender', interaction.user.id, nomeMoeda(interaction.guildId)));
          return;
        case 'btn_inv_comprar_100': await executarCompra(interaction, 100); return;
        case 'btn_inv_comprar_500': await executarCompra(interaction, 500); return;
        case 'btn_inv_comprar_1000': await executarCompra(interaction, 1000); return;
        case 'btn_inv_vender_100': await executarVenda(interaction, 100); return;
        case 'btn_inv_vender_500': await executarVenda(interaction, 500); return;
        case 'btn_inv_vender_tudo': await executarVenda(interaction, 'tudo'); return;
        default: return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do /investir:', err);
      await responderErroInteracao(interaction, 'Ocorreu um erro no /investir, tente novamente.');
    }
  },
};
