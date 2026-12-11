// Interações do painel do dono (/dono): menu de seções, moedas
// (escolher usuário → modal de valor → confirmação), opções do bot
// e pedidos pro Xodó. Listener separado de InteractionCreate, mesmo
// padrão do /config e da loja: só trata customIds dono_*/menu_dono*/
// modal_dono_* e ignora o resto.
// SEGURANÇA: todo handler confere que quem clicou é o dono da
// aplicação (e o dono embutido no customId). Qualquer outro recebe
// recusa efêmera — nem abrir, nem navegar, nem disparar ação.
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const painel = require('../systems/dono/painel');
const store = require('../systems/dono/store');
const { ehDono, garantirDono } = require('../systems/dono/owner');
const { ACOES, DESTINOS, VALOR_MAX, aplicarAjuste, parseValor } = require('../systems/dono/moedas');
const { containerTextoV2, responderErroInteracao } = require('../utils/interacao');
const { emojiText } = require('../utils/emojis');

const RECUSA = 'Este painel é só do dono da Kurova.';
// Tokens de confirmação já usados: clique duplo não aplica duas vezes.
const tokensUsados = new Set();

async function rejeitarNaoDono(interaction, donoNoCustomId) {
  await garantirDono(interaction.client);
  if (ehDono(interaction.user.id) && interaction.user.id === donoNoCustomId) return false;
  await interaction.reply({
    content: `${emojiText('cadeado')} ${RECUSA}`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
  return true;
}

async function atualizar(interaction, container) {
  await interaction.update({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  });
}

function destinoValido(d) {
  return d in DESTINOS ? d : 'carteira';
}
function acaoValida(a) {
  return a in ACOES ? a : 'adicionar';
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    const customId = interaction.customId ?? '';
    const ehDoDono = customId.startsWith('btn_dono_')
      || customId.startsWith('menu_dono')
      || customId.startsWith('modal_dono_');
    if (!ehDoDono) return;

    try {
      const [acao, donoId, ...resto] = customId.split(':');
      if (await rejeitarNaoDono(interaction, donoId)) return;
      const client = interaction.client;

      // ---- Menu principal: trocar de seção ----
      if (acao === 'menu_dono' && interaction.isStringSelectMenu()) {
        await atualizar(interaction, painel.containerSecao(client, interaction.values[0], donoId));
        return;
      }

      // ---- Moedas: toggles de destino/ação e cancelar ----
      if (acao === 'btn_dono_moedas' && interaction.isButton()) {
        await atualizar(interaction, painel.containerMoedas(donoId, {
          destino: destinoValido(resto[0]),
          acao: acaoValida(resto[1]),
        }));
        return;
      }

      // ---- Moedas: usuário escolhido → modal de valor ----
      if (acao === 'menu_dono_alvo' && interaction.isUserSelectMenu()) {
        const destino = destinoValido(resto[0]);
        const acaoMoedas = acaoValida(resto[1]);
        const alvoId = interaction.values[0];
        const modal = new ModalBuilder()
          .setCustomId(`modal_dono_valor:${donoId}:${alvoId}:${destino}:${acaoMoedas}`)
          .setTitle(`${ACOES[acaoMoedas]} moedas - ${DESTINOS[destino]}`.slice(0, 45));
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('valor')
              .setLabel('Quantidade de moedas')
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(13)
              .setPlaceholder('Ex.: 1000'),
          ),
        );
        await interaction.showModal(modal);
        return;
      }

      // ---- Moedas: valor enviado → tela de confirmação ----
      if (acao === 'modal_dono_valor' && interaction.isModalSubmit()) {
        const [alvoId, destinoBruto, acaoBruta] = resto;
        const destino = destinoValido(destinoBruto);
        const acaoMoedas = acaoValida(acaoBruta);
        const valor = parseValor(interaction.fields.getTextInputValue('valor'));
        if (valor === null) {
          await interaction.reply({
            content: `${emojiText('status_off')} Valor inválido. Use um número inteiro entre 1 e ${VALOR_MAX.toLocaleString('pt-BR')}.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        const token = Math.random().toString(36).slice(2, 10);
        await atualizar(interaction, painel.containerConfirmacao(donoId, {
          alvoId,
          destino,
          acao: acaoMoedas,
          valor,
          token,
          guildId: interaction.guildId ?? null,
        }));
        return;
      }

      // ---- Moedas: confirmar (idempotente pelo token) ----
      if (acao === 'btn_dono_confirmar' && interaction.isButton()) {
        const [alvoId, destinoBruto, acaoBruta, valorBruto, token] = resto;
        if (!token || tokensUsados.has(token)) {
          await interaction.reply({
            content: `${emojiText('status_off')} Esse ajuste já foi aplicado.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        const valor = parseValor(valorBruto);
        if (valor === null || !alvoId) {
          await interaction.reply({
            content: `${emojiText('status_off')} Ajuste inválido. Comece de novo pela seção Moedas.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        tokensUsados.add(token);
        const destino = destinoValido(destinoBruto);
        const acaoMoedas = acaoValida(acaoBruta);
        const resultado = aplicarAjuste({
          donoId,
          alvoId,
          destino,
          acao: acaoMoedas,
          valor,
          guildId: interaction.guildId ?? null,
        });
        await atualizar(interaction, painel.containerResultado(donoId, {
          alvoId,
          destino,
          acao: acaoMoedas,
          ...resultado,
        }));
        return;
      }

      // ---- Opções: manutenção on/off ----
      if (acao === 'btn_dono_manutencao' && interaction.isButton()) {
        store.setManutencao(!store.manutencaoLigada());
        await atualizar(interaction, painel.containerOpcoes(donoId));
        return;
      }

      // ---- Opções: trocar status (modal) ----
      if (acao === 'btn_dono_status' && interaction.isButton()) {
        const modal = new ModalBuilder()
          .setCustomId(`modal_dono_status:${donoId}`)
          .setTitle('Status da Kurova');
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('status')
              .setLabel('Texto do status (vazio = automático)')
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setMaxLength(store.STATUS_MAX)
              .setValue(store.getStatusPersonalizado() ?? '')
              .setPlaceholder('Ex.: em manutenção 🖤'),
          ),
        );
        await interaction.showModal(modal);
        return;
      }
      if (acao === 'modal_dono_status' && interaction.isModalSubmit()) {
        store.setStatusPersonalizado(interaction.fields.getTextInputValue('status'));
        const { aplicarPresencaAtual } = require('../systems/presenca');
        aplicarPresencaAtual(client);
        await atualizar(interaction, painel.containerOpcoes(donoId));
        return;
      }

      // ---- Opções: recarregar emojis ----
      if (acao === 'btn_dono_emojis' && interaction.isButton()) {
        await interaction.deferUpdate().catch(() => {});
        const { ensureAppEmojis, EMOJIS } = require('../utils/emojis');
        try {
          await ensureAppEmojis(client);
          await interaction.followUp({
            content: `${emojiText('status_on')} Emojis recarregados: ${Object.keys(EMOJIS).length} no mapa.`,
            flags: MessageFlags.Ephemeral,
          });
        } catch (err) {
          await interaction.followUp({
            content: `${emojiText('status_off')} Não consegui recarregar os emojis: ${err.message}`,
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
        }
        await interaction.editReply({
          components: [painel.containerOpcoes(donoId)],
          flags: MessageFlags.IsComponentsV2,
        }).catch(() => {});
        return;
      }

      // ---- Pedidos: novo (modal), salvar e apagar ----
      if (acao === 'btn_dono_pedido_novo' && interaction.isButton()) {
        const modal = new ModalBuilder()
          .setCustomId(`modal_dono_pedido:${donoId}`)
          .setTitle('Pedido pro Xodó');
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId('pedido')
              .setLabel('O que você quer que o Xodó mude?')
              .setStyle(TextInputStyle.Paragraph)
              .setRequired(true)
              .setMaxLength(1000)
              .setPlaceholder('Ex.: bota um comando de sorteio no bot'),
          ),
        );
        await interaction.showModal(modal);
        return;
      }
      if (acao === 'modal_dono_pedido' && interaction.isModalSubmit()) {
        const pedido = store.adicionarPedido(interaction.fields.getTextInputValue('pedido'));
        if (!pedido) {
          await interaction.reply({
            content: `${emojiText('status_off')} Pedido vazio não foi salvo.`,
            flags: MessageFlags.Ephemeral,
          });
          return;
        }
        await atualizar(interaction, painel.containerPedidos(donoId));
        return;
      }
      if (acao === 'menu_dono_pedido_apagar' && interaction.isStringSelectMenu()) {
        store.apagarPedido(interaction.values[0]);
        await atualizar(interaction, painel.containerPedidos(donoId));
        return;
      }

      // ---- Navegação: voltar / atualizar / fechar ----
      if (acao === 'btn_dono_voltar' && interaction.isButton()) {
        await atualizar(interaction, painel.containerHub(donoId));
        return;
      }
      if (acao === 'btn_dono_atualizar' && interaction.isButton()) {
        await atualizar(interaction, painel.containerHub(donoId));
        return;
      }
      if (acao === 'btn_dono_fechar' && interaction.isButton()) {
        await interaction.deferUpdate().catch(() => {});
        await interaction.message?.delete?.().catch(async () => {
          await interaction.editReply({
            components: [containerTextoV2('-# Painel do dono fechado.')],
            flags: MessageFlags.IsComponentsV2,
          }).catch(() => {});
        });
        return;
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro no painel do dono:', err);
      await responderErroInteracao(interaction);
    }
  },
};
