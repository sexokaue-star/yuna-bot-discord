// Evento: interações do /pet (menu de adoção, botões de cuidado e
// modal de renomear). Listener separado; só trata customIds
// btn_pet_*/menu_pet_*/modal_pet_* e ignora o resto. Só quem abriu
// o comando interage (executor no customId, padrão do /autorole).
// Erros das ações vão em followUp efêmero, sem mexer no painel.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { containerPet } = require('../systems/pet/painel');
const {
  NOME_MIN,
  NOME_MAX,
  getPet,
  adotarPet,
  alimentarPet,
  brincarPet,
  alternarPetEquipadoPerfil,
  renomearPet,
} = require('../systems/pet/store');
const { emojiText } = require('../utils/emojis');

function ehPet(cid) {
  return cid.startsWith('btn_pet_') || cid.startsWith('menu_pet_') || cid.startsWith('modal_pet_');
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

// Atualiza o painel na mesma mensagem (já deferido com deferUpdate).
async function renderizar(interaction) {
  await interaction.editReply({
    components: [containerPet(interaction.user.id, avatarUrl(interaction))],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o pet. Abra o /pet novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

// Ação de cuidado: defere, executa e ou re-renderiza o painel ou
// avisa o erro em followUp efêmero (painel fica como estava).
async function acao(interaction, executar) {
  await interaction.deferUpdate().catch(() => {});
  const resultado = executar(interaction.user.id);
  if (!resultado.ok) {
    await interaction.followUp({
      content: `${emojiText('status_off')} ${resultado.erro}`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
    return;
  }
  await renderizar(interaction);
}

async function abrirModalRenomear(interaction) {
  const pet = getPet(interaction.user.id);
  if (!pet) {
    await rejeitar(interaction, 'Você ainda não tem um pet. Adote um no /pet.');
    return;
  }
  const modal = new ModalBuilder()
    .setCustomId(`modal_pet_renomear:${interaction.user.id}`)
    .setTitle('Renomear pet')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('nome')
          .setLabel(`Novo nome (${NOME_MIN} a ${NOME_MAX} caracteres)`)
          .setStyle(TextInputStyle.Short)
          .setMinLength(NOME_MIN)
          .setMaxLength(NOME_MAX)
          .setRequired(true)
          .setValue(pet.nome.slice(0, NOME_MAX)),
      ),
    );
  await interaction.showModal(modal);
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehPet(cidOriginal)) return;
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /pet pode cuidar deste pet.');
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_pet_adotar') {
        await acao(interaction, (userId) => adotarPet(userId, interaction.values?.[0]));
        return;
      }

      if (interaction.isButton()) {
        if (cid === 'btn_pet_alimentar') {
          await acao(interaction, (userId) => alimentarPet(userId));
          return;
        }
        if (cid === 'btn_pet_equipar_perfil') {
          await acao(interaction, (userId) => alternarPetEquipadoPerfil(userId));
          return;
        }
        if (cid === 'btn_pet_brincar') {
          await acao(interaction, (userId) => brincarPet(userId));
          return;
        }
        if (cid === 'btn_pet_renomear') {
          await abrirModalRenomear(interaction);
          return;
        }
        if (cid === 'btn_pet_atualizar') {
          await interaction.deferUpdate().catch(() => {});
          await renderizar(interaction);
          return;
        }
        return;
      }

      if (interaction.isModalSubmit() && cid === 'modal_pet_renomear') {
        const nome = interaction.fields.getTextInputValue('nome');
        await acao(interaction, (userId) => renomearPet(userId, nome));
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do pet:', err);
      await rejeitar(interaction, 'Ocorreu um erro no pet, tente novamente.');
    }
  },
};
