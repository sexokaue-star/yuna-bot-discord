// Evento: interações do /cblock. Listener separado; só trata
// customIds menu_cblock*/btn_cblock_* e ignora o resto. Só quem
// abriu o comando interage, e só Administrador ou Gerenciar Servidor.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { getCblock, setCblock, limparCblock } = require('../database/config');
const {
  containerCblock,
  containerCblockVista,
  containerCblockLimpar,
} = require('../systems/cblock/painel');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

const CAMPOS_POR_MENU = {
  menu_cblock_canais: { campo: 'channelIds', rotulo: 'Canais permitidos' },
  menu_cblock_categorias: { campo: 'categoryIds', rotulo: 'Categorias permitidas' },
  menu_cblock_cargos: { campo: 'roleIds', rotulo: 'Cargos que ignoram' },
  menu_cblock_membros: { campo: 'memberIds', rotulo: 'Membros que ignoram' },
};

function ehCblock(cid) {
  return cid.startsWith('menu_cblock') || cid.startsWith('btn_cblock_');
}

function separarExecutor(cid) {
  const i = cid.lastIndexOf(':');
  if (i < 0) return { base: cid, executorId: null };
  return { base: cid.slice(0, i), executorId: cid.slice(i + 1) };
}

function ehAdmin(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

async function renderizar(interaction, container) {
  await interaction.update({
    components: [container],
    flags: MessageFlags.IsComponentsV2,
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o bloqueio de comandos. Abra o /cblock novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logCblock(interaction, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração alterada no bloqueio de comandos',
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    chaveDedupe: `cblock-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehCblock(cidOriginal)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'O bloqueio de comandos só funciona dentro de um servidor — use o /cblock em um servidor.');
        return;
      }
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /cblock pode configurar aqui.');
        return;
      }
      if (!ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura o bloqueio de comandos.');
        return;
      }

      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);

      if (interaction.isButton()) {
        if (cid === 'btn_cblock_voltar') {
          await renderizar(interaction, containerCblock(guild, userId, avatar));
          return;
        }
        if (cid === 'btn_cblock_limpar_confirmar') {
          limparCblock(guild.id);
          logCblock(interaction, `Bloqueio de comandos limpo por ${interaction.user.username}.`);
          await renderizar(interaction, containerCblock(guild, userId, avatar));
          return;
        }
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_cblock') {
        const valor = interaction.values[0];
        if (valor === 'ativar' || valor === 'desativar') {
          const enabled = valor === 'ativar';
          setCblock(guild.id, { enabled });
          logCblock(interaction, `Bloqueio de comandos ${enabled ? 'ativado' : 'desativado'} por ${interaction.user.username}.`);
          await renderizar(interaction, containerCblock(guild, userId, avatar));
          return;
        }
        if (['canais', 'categorias', 'cargos', 'membros'].includes(valor)) {
          await renderizar(interaction, containerCblockVista(guild, userId, valor, avatar));
          return;
        }
        if (valor === 'limpar') {
          await renderizar(interaction, containerCblockLimpar(guild, userId, avatar));
        }
        return;
      }

      const campo = CAMPOS_POR_MENU[cid];
      const ehSelect = interaction.isChannelSelectMenu?.()
        || interaction.isRoleSelectMenu?.()
        || interaction.isUserSelectMenu?.();
      if (campo && ehSelect) {
        const valores = [...new Set(interaction.values ?? [])].slice(0, 25);
        setCblock(guild.id, { [campo.campo]: valores });
        logCblock(interaction, `${campo.rotulo} do bloqueio de comandos atualizado (${valores.length}) por ${interaction.user.username}.`);
        await renderizar(interaction, containerCblock(guild, userId, avatar));
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do bloqueio de comandos:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro no bloqueio de comandos, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro no bloqueio de comandos, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
