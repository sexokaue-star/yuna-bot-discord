// Evento: interações do /cla (botões, menus e modais do painel).
// Listener separado; só trata customIds btn_cla_*/menu_cla_*/
// modal_cla_* e ignora o resto. Só quem abriu o comando interage
// (executor no customId, padrão do /pet). Erros das ações vão em
// followUp efêmero; sucesso re-renderiza o painel e confirma em
// followUp efêmero. Regra V2: ao EDITAR uma mensagem V2, nunca
// usar `content` legado.
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { containerCla } = require('../systems/cla/painel');
const {
  CUSTO_CRIAR,
  NOME_MIN,
  NOME_MAX,
  TAG_MIN,
  TAG_MAX,
  obterClaDoUsuario,
  criarCla,
  convidar,
  aceitarConvite,
  recusarConvite,
  depositarTesouro,
  sairCla,
  expulsar,
  transferirLideranca,
  dissolver,
} = require('../systems/cla/store');
const { getCarteira } = require('../database/economy');
const { nomeMoeda } = require('../database/config');
const { emojiText } = require('../utils/emojis');

function ehCla(cid) {
  return cid.startsWith('btn_cla_') || cid.startsWith('menu_cla_') || cid.startsWith('modal_cla_');
}

function separarExecutor(cid) {
  const i = cid.lastIndexOf(':');
  if (i < 0) return { base: cid, executorId: null };
  return { base: cid.slice(0, i), executorId: cid.slice(i + 1) };
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Nome de exibição dos membros para os menus, do cache do servidor
// ou do cliente; sem cache, o painel mostra o ID.
function resolverNome(interaction) {
  return (id) => interaction.guild?.members?.cache?.get(id)?.displayName
    ?? interaction.client?.users?.cache?.get(id)?.username
    ?? null;
}

// Atualiza o painel na mesma mensagem (já deferido com deferUpdate).
async function renderizar(interaction, vista = 'principal') {
  await interaction.editReply({
    components: [containerCla(interaction.user.id, avatarUrl(interaction), {
      vista,
      guildId: interaction.guildId ?? null,
      resolverNome: resolverNome(interaction),
    })],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o clã. Abra o /cla novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

// Ação do painel: defere, executa e ou re-renderiza (com confirmação
// efêmera opcional) ou avisa o erro em followUp efêmero.
async function acao(interaction, executar, confirmar) {
  await interaction.deferUpdate().catch(() => {});
  const resultado = executar(interaction.user.id);
  if (!resultado.ok) {
    await interaction.followUp({
      content: `${emojiText('status_off')} ${resultado.erro}`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
    await renderizar(interaction);
    return resultado;
  }
  await renderizar(interaction);
  if (confirmar) {
    await interaction.followUp({
      content: `${emojiText('status_on')} ${confirmar(resultado)}`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
  return resultado;
}

async function abrirModalCriar(interaction) {
  if (obterClaDoUsuario(interaction.user.id)) {
    await rejeitar(interaction, 'Você já está em um clã. Saia dele antes de criar outro.');
    return;
  }
  const moeda = nomeMoeda(interaction.guildId ?? null);
  const modal = new ModalBuilder()
    .setCustomId(`modal_cla_criar:${interaction.user.id}`)
    .setTitle(`Criar clã (${CUSTO_CRIAR.toLocaleString('pt-BR')} ${moeda})`.slice(0, 45))
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('nome')
          .setLabel(`Nome do clã (${NOME_MIN} a ${NOME_MAX} caracteres)`)
          .setStyle(TextInputStyle.Short)
          .setMinLength(NOME_MIN)
          .setMaxLength(NOME_MAX)
          .setRequired(true),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('tag')
          .setLabel(`Tag (${TAG_MIN} a ${TAG_MAX} letras maiúsculas)`)
          .setStyle(TextInputStyle.Short)
          .setMinLength(TAG_MIN)
          .setMaxLength(TAG_MAX)
          .setRequired(true),
      ),
    );
  await interaction.showModal(modal);
}

async function abrirModalDepositar(interaction) {
  if (!obterClaDoUsuario(interaction.user.id)) {
    await rejeitar(interaction, 'Você não está em um clã.');
    return;
  }
  const moeda = nomeMoeda(interaction.guildId ?? null);
  const carteira = getCarteira(interaction.user.id).moedas;
  const modal = new ModalBuilder()
    .setCustomId(`modal_cla_depositar:${interaction.user.id}`)
    .setTitle('Depositar no tesouro')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('valor')
          .setLabel(`Valor (carteira: ${carteira.toLocaleString('pt-BR')} ${moeda})`.slice(0, 45))
          .setStyle(TextInputStyle.Short)
          .setRequired(true),
      ),
    );
  await interaction.showModal(modal);
}

// "1.000", "1 000" e "1000" viram 1000; o resto é inválido.
function parseValor(texto) {
  const limpo = String(texto ?? '').replace(/[.\s]/g, '');
  if (!/^\d+$/.test(limpo)) return NaN;
  return Number(limpo);
}

const VISTAS_BOTAO = {
  btn_cla_ranking: 'ranking',
  btn_cla_convidar: 'convidar',
  btn_cla_expulsar: 'expulsar',
  btn_cla_transferir: 'transferir',
  btn_cla_dissolver: 'dissolver',
  btn_cla_sair: 'sair',
  btn_cla_voltar: 'principal',
};

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehCla(cidOriginal)) return;
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /cla pode usar este painel.');
        return;
      }
      const moeda = nomeMoeda(interaction.guildId ?? null);

      if (interaction.isButton()) {
        if (VISTAS_BOTAO[cid]) {
          await interaction.deferUpdate().catch(() => {});
          await renderizar(interaction, VISTAS_BOTAO[cid]);
          return;
        }
        if (cid === 'btn_cla_criar') {
          await abrirModalCriar(interaction);
          return;
        }
        if (cid === 'btn_cla_depositar') {
          await abrirModalDepositar(interaction);
          return;
        }
        if (cid === 'btn_cla_aceitar') {
          await acao(interaction, (userId) => aceitarConvite(userId),
            (r) => `Você entrou para [${r.cla.tag}] ${r.cla.nome}.`);
          return;
        }
        if (cid === 'btn_cla_recusar') {
          await acao(interaction, (userId) => recusarConvite(userId),
            () => 'Convite recusado.');
          return;
        }
        if (cid === 'btn_cla_sair_confirmar') {
          await acao(interaction, (userId) => sairCla(userId),
            (r) => `Você saiu de [${r.cla.tag}] ${r.cla.nome}.`);
          return;
        }
        if (cid === 'btn_cla_dissolver_confirmar') {
          await acao(interaction, (userId) => dissolver(userId),
            (r) => `[${r.cla.tag}] ${r.cla.nome} foi dissolvido e o tesouro sumiu.`);
          return;
        }
        return;
      }

      if (interaction.isUserSelectMenu?.() && cid === 'menu_cla_convidar') {
        const alvoId = interaction.values?.[0];
        const alvo = interaction.users?.get?.(alvoId);
        if (alvo?.bot) {
          await interaction.deferUpdate().catch(() => {});
          await rejeitar(interaction, 'Não dá para convidar um bot.');
          await renderizar(interaction);
          return;
        }
        await acao(interaction, (userId) => convidar(userId, alvoId),
          () => `Convite enviado para <@${alvoId}>. A pessoa aceita no próprio /cla, em até 24h.`);
        return;
      }

      if (interaction.isStringSelectMenu()) {
        const alvoId = interaction.values?.[0];
        if (cid === 'menu_cla_expulsar') {
          await acao(interaction, (userId) => expulsar(userId, alvoId),
            () => `<@${alvoId}> foi expulso do clã.`);
          return;
        }
        if (cid === 'menu_cla_transferir') {
          await acao(interaction, (userId) => transferirLideranca(userId, alvoId),
            () => `<@${alvoId}> é o novo líder do clã.`);
          return;
        }
        return;
      }

      if (interaction.isModalSubmit()) {
        if (cid === 'modal_cla_criar') {
          const nome = interaction.fields.getTextInputValue('nome');
          const tag = interaction.fields.getTextInputValue('tag');
          await acao(interaction, (userId) => criarCla(userId, nome, tag),
            (r) => `[${r.cla.tag}] ${r.cla.nome} criado por ${r.custo.toLocaleString('pt-BR')} ${moeda}. Convide a galera!`);
          return;
        }
        if (cid === 'modal_cla_depositar') {
          const valor = parseValor(interaction.fields.getTextInputValue('valor'));
          await acao(interaction, (userId) => depositarTesouro(userId, valor),
            (r) => `${r.valor.toLocaleString('pt-BR')} ${moeda} depositados. Tesouro: ${r.cla.tesouro.toLocaleString('pt-BR')} ${moeda}.`);
        }
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do clã:', err);
      await rejeitar(interaction, 'Ocorreu um erro no clã, tente novamente.');
    }
  },
};
