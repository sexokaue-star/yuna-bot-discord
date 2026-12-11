// Evento: interações do /autorole (menu principal, adicionar e
// remover cargos). Listener separado; só trata customIds
// menu_autorole*/btn_autorole_* e ignora o resto. Só quem abriu o
// comando interage, e só Administrador ou Gerenciar Servidor.
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { getCargosAuto, setCargosAuto } = require('../database/config');
const {
  MAX_CARGOS_AUTOROLE,
  containerAutorole,
  containerAutoroleAdicionar,
  containerAutoroleRemover,
} = require('../systems/autorole/painel');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

function ehAutorole(cid) {
  return cid.startsWith('menu_autorole') || cid.startsWith('btn_autorole_');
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
      content: `${emojiText('status_off')} Não consegui atualizar o autorole. Abra o /autorole novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logAutorole(interaction, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração alterada no autorole',
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    chaveDedupe: `autorole-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

function posicaoCargoBot(guild) {
  const posicao = guild.members?.me?.roles?.highest?.position;
  return Number.isFinite(posicao) ? posicao : null;
}

async function resolverCargo(interaction, roleId) {
  return interaction.roles?.get?.(roleId)
    ?? interaction.guild.roles?.cache?.get?.(roleId)
    ?? await interaction.guild.roles?.fetch?.(roleId).catch(() => null)
    ?? null;
}

async function adicionarCargos(interaction) {
  const guild = interaction.guild;
  const cfg = getCargosAuto(guild.id);
  const atuais = [...cfg.roleIds];
  const vagas = Math.max(0, MAX_CARGOS_AUTOROLE - atuais.length);
  const posicaoBot = posicaoCargoBot(guild);
  const adicionados = [];
  const recusados = [];

  for (const roleId of [...new Set(interaction.values ?? [])]) {
    if (atuais.includes(roleId) || adicionados.includes(roleId)) {
      recusados.push({ roleId, motivo: 'já está na lista' });
      continue;
    }
    if (adicionados.length >= vagas) {
      recusados.push({ roleId, motivo: `limite de ${MAX_CARGOS_AUTOROLE} cargos` });
      continue;
    }
    const role = await resolverCargo(interaction, roleId);
    if (!role) {
      recusados.push({ roleId, motivo: 'cargo não encontrado' });
      continue;
    }
    if (roleId === guild.id || roleId === guild.roles?.everyone?.id) {
      recusados.push({ roleId, motivo: '@everyone não entra' });
      continue;
    }
    if (role.managed) {
      recusados.push({ roleId, motivo: 'cargo gerenciado por integração' });
      continue;
    }
    if (posicaoBot !== null && Number.isFinite(role.position) && role.position >= posicaoBot) {
      recusados.push({ roleId, motivo: 'cargo acima da Kurova' });
      continue;
    }
    adicionados.push(roleId);
  }

  if (adicionados.length > 0) {
    setCargosAuto(guild.id, { roleIds: [...atuais, ...adicionados] });
    logAutorole(interaction, `Cargos automáticos adicionados por ${interaction.user.username}: ${adicionados.map((id) => `<@&${id}>`).join(' ')}.`);
  }
  await renderizar(interaction, containerAutorole(guild, interaction.user.id, avatarUrl(interaction)));
  if (recusados.length > 0) {
    await interaction.followUp({
      content: `${emojiText('aviso')} Alguns cargos não entraram: ${recusados.map((r) => `<@&${r.roleId}> (${r.motivo})`).join(', ')}.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
}

async function removerCargos(interaction) {
  const guild = interaction.guild;
  const cfg = getCargosAuto(guild.id);
  const remover = new Set(interaction.values ?? []);
  const restantes = cfg.roleIds.filter((id) => !remover.has(id));
  const removidos = cfg.roleIds.filter((id) => remover.has(id));
  if (removidos.length > 0) {
    setCargosAuto(guild.id, { roleIds: restantes });
    logAutorole(interaction, `Cargos automáticos removidos por ${interaction.user.username}: ${removidos.map((id) => `<@&${id}>`).join(' ')}.`);
  }
  await renderizar(interaction, containerAutorole(guild, interaction.user.id, avatarUrl(interaction)));
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehAutorole(cidOriginal)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'O autorole só funciona dentro de um servidor — use o /autorole em um servidor.');
        return;
      }
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /autorole pode configurar aqui.');
        return;
      }
      if (!ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura o autorole.');
        return;
      }

      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);

      if (interaction.isButton() && cid === 'btn_autorole_voltar') {
        await renderizar(interaction, containerAutorole(guild, userId, avatar));
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_autorole') {
        const valor = interaction.values[0];
        if (valor === 'ativar' || valor === 'desativar') {
          const enabled = valor === 'ativar';
          setCargosAuto(guild.id, { enabled });
          logAutorole(interaction, `Cargos automáticos ${enabled ? 'ativados' : 'desativados'} por ${interaction.user.username}.`);
          await renderizar(interaction, containerAutorole(guild, userId, avatar));
          return;
        }
        if (valor === 'adicionar') {
          await renderizar(interaction, containerAutoroleAdicionar(guild, userId, avatar));
          return;
        }
        if (valor === 'remover') {
          await renderizar(interaction, containerAutoroleRemover(guild, userId, avatar));
          return;
        }
        return;
      }

      if (interaction.isRoleSelectMenu() && cid === 'menu_autorole_adicionar') {
        await adicionarCargos(interaction);
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_autorole_remover') {
        await removerCargos(interaction);
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do autorole:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro no autorole, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro no autorole, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
