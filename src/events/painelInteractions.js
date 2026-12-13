// Evento: interações do /painel (mensagens formatadas do servidor).
// Listener separado; só trata customIds menu_painel*/btn_painel*/
// modal_painel* e ignora o resto. Tudo é configuração: só quem abriu
// o /painel e é administrador. Enviar/atualizar edita a mesma
// mensagem quando ela ainda existe no canal configurado; o template
// de suporte envia o painel público de tickets e registra o canal/
// mensagem também na configuração dos tickets.
const {
  ActionRowBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const store = require('../systems/painelServidor/store');
const {
  containerPainelHub,
  containerPainelTemplate,
  payloadMensagemTemplate,
} = require('../systems/painelServidor/painel');
const ticketsStore = require('../systems/tickets/store');
const { payloadPainelPublico } = require('../systems/tickets/painel');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

function ehPainel(cid) {
  return cid.startsWith('menu_painel') || cid.startsWith('btn_painel_') || cid.startsWith('modal_painel');
}

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function avisar(interaction, mensagem) {
  const payload = { content: mensagem, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

async function renderizar(interaction, container) {
  await interaction.update({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar os painéis. Abra o /painel novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logPainel(interaction, titulo, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo,
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    canalId: interaction.channelId,
    chaveDedupe: `painel-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

async function buscarCanal(guild, canalId) {
  if (!canalId) return null;
  return guild.channels?.cache?.get?.(canalId)
    ?? await guild.channels?.fetch?.(canalId).catch(() => null);
}

// Payload do template: suporte = painel de tickets; demais =
// mensagem formatada com banner e botões.
async function payloadDoTemplate(interaction, templateId) {
  if (templateId === 'suporte') {
    return payloadPainelPublico(interaction.guild, avatarUrl(interaction));
  }
  return payloadMensagemTemplate(
    interaction.guild,
    templateId,
    interaction.client?.user?.id ?? null,
  );
}

async function enviarTemplate(interaction, templateId) {
  const guild = interaction.guild;
  const def = store.TEMPLATES[templateId];
  const t = store.getTemplate(guild.id, templateId);
  if (!t.canalId) {
    return rejeitar(interaction, `Defina o canal da mensagem de ${def.nome} antes de enviar (menu de canal acima).`);
  }
  if (templateId === 'suporte' && !ticketsStore.getConfig(guild.id).enabled) {
    return rejeitar(interaction, 'Ative os tickets no /ticket antes de enviar o painel de suporte.');
  }
  const canal = await buscarCanal(guild, t.canalId);
  if (!canal || typeof canal.send !== 'function') {
    return rejeitar(interaction, 'O canal definido não existe mais. Defina outro canal e tente de novo.');
  }
  const payload = {
    ...(await payloadDoTemplate(interaction, templateId)),
    flags: MessageFlags.IsComponentsV2,
  };
  // Já existe mensagem enviada: atualiza a mesma, sem duplicar.
  if (t.mensagemId && canal.messages?.fetch) {
    const existente = await canal.messages.fetch(t.mensagemId).catch(() => null);
    if (existente) {
      const editou = await existente.edit(payload).then(() => true).catch(() => false);
      if (editou) {
        store.setTemplate(guild.id, templateId, { atualizadoEm: Date.now() });
        if (templateId === 'suporte') {
          ticketsStore.setConfig(guild.id, { canalPainelId: canal.id, mensagemPainelId: existente.id });
        }
        logPainel(interaction, `Painel de ${def.nome} atualizado`, `Mensagem de ${def.nome} atualizada em <#${canal.id}> por ${interaction.user.username}.`);
        await renderizar(interaction, containerPainelTemplate(guild, interaction.user.id, templateId, avatarUrl(interaction)));
        await avisar(interaction, `${emojiText('status_on')} Mensagem de ${def.nome} atualizada em <#${canal.id}>.`);
        return;
      }
    }
  }
  const mensagem = await canal.send(payload).catch(() => null);
  if (!mensagem) {
    return rejeitar(interaction, `Não consegui enviar a mensagem de ${def.nome} nesse canal. Confira se a Kurova pode ver e enviar mensagens nele.`);
  }
  store.setTemplate(guild.id, templateId, { mensagemId: mensagem.id, atualizadoEm: Date.now() });
  if (templateId === 'suporte') {
    ticketsStore.setConfig(guild.id, { canalPainelId: canal.id, mensagemPainelId: mensagem.id });
  }
  logPainel(interaction, `Painel de ${def.nome} enviado`, `Mensagem de ${def.nome} enviada em <#${canal.id}> por ${interaction.user.username}.`);
  await renderizar(interaction, containerPainelTemplate(guild, interaction.user.id, templateId, avatarUrl(interaction)));
  await avisar(interaction, `${emojiText('status_on')} Mensagem de ${def.nome} enviada em <#${canal.id}>.`);
}

function modalTextos(templateId, userId, atual) {
  const def = store.TEMPLATES[templateId];
  return new ModalBuilder()
    .setCustomId(`modal_painel_textos:${templateId}:${userId}`)
    .setTitle(`Painel — ${def.nome}`.slice(0, 45))
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('titulo')
          .setLabel('Título')
          .setStyle(TextInputStyle.Short)
          .setValue(atual.titulo)
          .setRequired(true)
          .setMaxLength(100),
      ),
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId('texto')
          .setLabel('Texto da mensagem')
          .setStyle(TextInputStyle.Paragraph)
          .setValue(atual.texto)
          .setRequired(true)
          .setMaxLength(3000)
          .setPlaceholder('{servidor} vira o nome do servidor'),
      ),
    );
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cid = interaction.customId ?? '';
      if (!ehPainel(cid)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'Os painéis só funcionam dentro de um servidor.');
        return;
      }
      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);

      // Configuração: executor no fim do customId + admin.
      const partes = cid.split(':');
      const executorId = partes[partes.length - 1];
      if (executorId !== userId) {
        await rejeitar(interaction, 'Só quem abriu o /painel pode configurar aqui.');
        return;
      }
      if (!ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura os painéis.');
        return;
      }
      const base = partes.slice(0, -1).join(':');

      if (interaction.isButton() && base === 'btn_painel_voltar') {
        await renderizar(interaction, containerPainelHub(guild, userId, avatar));
        return;
      }
      if (interaction.isStringSelectMenu() && base === 'menu_painel_templates') {
        const templateId = interaction.values[0];
        if (!store.TEMPLATES[templateId]) return rejeitar(interaction, 'Esse modelo não existe mais.');
        await renderizar(interaction, containerPainelTemplate(guild, userId, templateId, avatar));
        return;
      }
      if (interaction.isChannelSelectMenu() && base.startsWith('menu_painel_canal:')) {
        const templateId = base.split(':')[1];
        if (!store.TEMPLATES[templateId]) return rejeitar(interaction, 'Esse modelo não existe mais.');
        const canalId = interaction.values[0] ?? null;
        const atual = store.getTemplate(guild.id, templateId);
        store.setTemplate(guild.id, templateId, {
          canalId,
          // Mudou de canal: a mensagem antiga não é atualizável daqui.
          mensagemId: canalId === atual.canalId ? atual.mensagemId : null,
        });
        logPainel(interaction, `Canal do painel de ${store.TEMPLATES[templateId].nome}`,
          `Canal da mensagem de ${store.TEMPLATES[templateId].nome} ${canalId ? `definido para <#${canalId}>` : 'removido'} por ${interaction.user.username}.`);
        await renderizar(interaction, containerPainelTemplate(guild, userId, templateId, avatar));
        return;
      }
      if (interaction.isButton() && base.startsWith('btn_painel_enviar:')) {
        const templateId = base.split(':')[1];
        if (!store.TEMPLATES[templateId]) return rejeitar(interaction, 'Esse modelo não existe mais.');
        await enviarTemplate(interaction, templateId);
        return;
      }
      if (interaction.isButton() && base.startsWith('btn_painel_editar:')) {
        const templateId = base.split(':')[1];
        if (!store.TEMPLATES[templateId] || templateId === 'suporte') {
          return rejeitar(interaction, 'Os textos do suporte são editados no /ticket.');
        }
        await interaction.showModal(modalTextos(templateId, userId, store.getTemplate(guild.id, templateId)));
        return;
      }
      if (interaction.isModalSubmit() && base.startsWith('modal_painel_textos:')) {
        const templateId = base.split(':')[1];
        if (!store.TEMPLATES[templateId]) return rejeitar(interaction, 'Esse modelo não existe mais.');
        const titulo = interaction.fields.getTextInputValue('titulo').trim();
        const texto = interaction.fields.getTextInputValue('texto').trim();
        if (!titulo || !texto) return rejeitar(interaction, 'Título e texto não podem ficar vazios.');
        store.setTemplate(guild.id, templateId, { titulo, texto });
        logPainel(interaction, `Textos do painel de ${store.TEMPLATES[templateId].nome}`,
          `Título e texto da mensagem de ${store.TEMPLATES[templateId].nome} editados por ${interaction.user.username}.`);
        await renderizar(interaction, containerPainelTemplate(guild, userId, templateId, avatar));
        return;
      }
      if (interaction.isButton() && base.startsWith('btn_painel_padrao:')) {
        const templateId = base.split(':')[1];
        const def = store.TEMPLATES[templateId];
        if (!def || templateId === 'suporte') return rejeitar(interaction, 'Esse modelo não tem texto padrão para restaurar.');
        store.setTemplate(guild.id, templateId, { titulo: def.tituloPadrao, texto: def.textoPadrao });
        logPainel(interaction, `Painel de ${def.nome} restaurado`,
          `Textos da mensagem de ${def.nome} restaurados para o padrão por ${interaction.user.username}.`);
        await renderizar(interaction, containerPainelTemplate(guild, userId, templateId, avatar));
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação dos painéis:', err);
      await rejeitar(interaction, 'Ocorreu um erro nos painéis, tente novamente.');
    }
  },
};
