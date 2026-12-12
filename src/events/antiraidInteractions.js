// Evento: interações do /antiraid (menu principal, sub-selects
// das regras e botão Voltar). Listener separado; só trata
// customIds menu_antiraid*/btn_antiraid_* e ignora o resto. Só
// quem abriu o comando interage, e só Administrador ou
// Gerenciar Servidor.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { getAntiraid, setAntiraid } = require('../database/config');
const {
  VISTAS_ANTIRAID,
  containerAntiraid,
  containerAntiraidVista,
} = require('../systems/antiraid/painel');
const { OPCOES_ANTIRAID } = require('../systems/antiraid/regras');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

function ehAntiraid(cid) {
  return cid.startsWith('menu_antiraid') || cid.startsWith('btn_antiraid_');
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
      content: `${emojiText('status_off')} Não consegui atualizar o anti-raid. Abra o /antiraid novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logAntiraid(interaction, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração alterada no anti-raid',
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    chaveDedupe: `antiraid-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehAntiraid(cidOriginal)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'O anti-raid só funciona dentro de um servidor — use o /antiraid em um servidor.');
        return;
      }
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /antiraid pode configurar aqui.');
        return;
      }
      if (!ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura o anti-raid.');
        return;
      }

      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);

      if (interaction.isButton() && cid === 'btn_antiraid_voltar') {
        await renderizar(interaction, containerAntiraid(guild, userId, avatar));
        return;
      }

      if (!interaction.isStringSelectMenu()) return;

      if (cid === 'menu_antiraid') {
        const valor = interaction.values[0];
        if (valor === 'ativar' || valor === 'desativar') {
          const enabled = valor === 'ativar';
          setAntiraid(guild.id, { enabled });
          logAntiraid(interaction, `Anti-raid ${enabled ? 'ativado' : 'desativado'} por ${interaction.user.username}.`);
          await renderizar(interaction, containerAntiraid(guild, userId, avatar));
          return;
        }
        if (VISTAS_ANTIRAID[valor]) {
          await renderizar(interaction, containerAntiraidVista(guild, userId, valor, avatar));
        }
        return;
      }

      const vista = cid.startsWith('menu_antiraid_') ? cid.slice('menu_antiraid_'.length) : null;
      const info = vista ? VISTAS_ANTIRAID[vista] : null;
      if (!info) return;
      const valor = Number(interaction.values[0]);
      if (!OPCOES_ANTIRAID[info.campo].includes(valor)) return;
      const anterior = getAntiraid(guild.id)[info.campo];
      if (valor !== anterior) {
        setAntiraid(guild.id, { [info.campo]: valor });
        logAntiraid(
          interaction,
          `${info.titulo} do anti-raid alterado por ${interaction.user.username}: ${info.rotulo(anterior)} → ${info.rotulo(valor)}.`,
        );
      }
      await renderizar(interaction, containerAntiraid(guild, userId, avatar));
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do anti-raid:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro no anti-raid, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro no anti-raid, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
