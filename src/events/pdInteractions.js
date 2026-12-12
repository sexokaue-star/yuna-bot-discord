// Evento: interações do /pd (adicionar/trocar/remover PD e
// configuração). Listener separado; só trata customIds
// menu_pd*/btn_pd_* e ignora o resto. Só quem abriu o comando
// interage; configurar exige Administrador ou Gerenciar Servidor,
// adicionar/remover exige permissão no sistema (admin sempre pode).
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const store = require('../systems/pd/store');
const {
  containerPd,
  containerPdAdicionar,
  containerPdConfig,
  containerPdConfigVista,
} = require('../systems/pd/painel');
const { registrarLog } = require('../systems/logs/dispatcher');
const { emojiText } = require('../utils/emojis');

const RECUSAS = {
  desativado: 'O sistema de PD/Lady está desativado neste servidor. Um administrador pode ativá-lo em Configurar.',
  'sem-permissao': 'Você não tem permissão para adicionar um PD neste servidor.',
  'sem-cargo': 'O cargo do PD ainda não foi definido. Um administrador pode defini-lo em Configurar.',
  'si-mesmo': 'Você não pode ser o teu próprio PD.',
  bot: 'Um bot não pode ser PD.',
  'ja-e-seu-pd': 'Essa pessoa já é o teu PD.',
  'sem-pd': 'Você não tem um PD para remover.',
};

function ehPd(cid) {
  return cid.startsWith('menu_pd') || cid.startsWith('btn_pd_');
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

function cargosDoExecutor(interaction) {
  const cache = interaction.member?.roles?.cache;
  if (!cache) return [];
  if (typeof cache.keys === 'function') return [...cache.keys()];
  return [];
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
      content: `${emojiText('status_off')} Não consegui atualizar o PD/Lady. Abra o /pd novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

function logPd(interaction, descricao) {
  registrarLog(interaction.guild, 'bot', 'config_alterada', {
    titulo: 'Configuração alterada no PD/Lady',
    descricao,
    responsavel: {
      id: interaction.user.id,
      nome: interaction.user.username,
      avatar: interaction.user.displayAvatarURL?.() ?? null,
    },
    chaveDedupe: `pd-${interaction.user.id}-${Date.now()}`,
  }).catch(() => {});
}

function posicaoCargoBot(guild) {
  const posicao = guild.members?.me?.roles?.highest?.position;
  return Number.isFinite(posicao) ? posicao : null;
}

function botPodeGerenciarCargos(guild) {
  const permissoes = guild.members?.me?.permissions;
  if (!permissoes || typeof permissoes.has !== 'function') return true;
  return permissoes.has(PermissionFlagsBits.ManageRoles);
}

// Motivo de recusa do cargo do PD, ou null se pode usar.
function problemaDoCargo(guild, role) {
  if (!role) return 'cargo não encontrado';
  if (role.id === guild.id || role.id === guild.roles?.everyone?.id) return '@everyone não pode ser o cargo do PD';
  if (role.managed) return 'cargo gerenciado por integração não pode ser o cargo do PD';
  const posicaoBot = posicaoCargoBot(guild);
  if (posicaoBot !== null && Number.isFinite(role.position) && role.position >= posicaoBot) {
    return 'esse cargo está acima ou igual ao cargo da Kurova — ela não consegue dar nem tirar esse cargo';
  }
  return null;
}

async function resolverCargo(interaction, roleId) {
  return interaction.roles?.get?.(roleId)
    ?? interaction.guild.roles?.cache?.get?.(roleId)
    ?? await interaction.guild.roles?.fetch?.(roleId).catch(() => null)
    ?? null;
}

async function resolverMembro(guild, userId) {
  return guild.members?.cache?.get?.(userId)
    ?? await guild.members?.fetch?.(userId).catch(() => null)
    ?? null;
}

async function tirarCargo(guild, userId, cargoId) {
  if (!cargoId) return true;
  const membro = await resolverMembro(guild, userId);
  if (!membro) return true; // saiu do servidor: nada para tirar
  return membro.roles.remove(cargoId, 'PD/Lady da Kurova').then(() => true).catch(() => false);
}

// Pré-checagem ao abrir "Adicionar/Trocar PD": recusa clara em vez
// de abrir o seletor para quem não pode usar.
async function abrirAdicionar(interaction) {
  const cfg = store.getConfig(interaction.guild.id);
  if (!cfg.enabled) return rejeitar(interaction, RECUSAS.desativado);
  if (!store.podeAdicionar(cfg, { userId: interaction.user.id, roleIds: cargosDoExecutor(interaction), ehAdmin: ehAdmin(interaction) })) {
    return rejeitar(interaction, RECUSAS['sem-permissao']);
  }
  if (!cfg.cargoId) return rejeitar(interaction, RECUSAS['sem-cargo']);
  return renderizar(interaction, containerPdAdicionar(interaction.guild, interaction.user.id, avatarUrl(interaction)));
}

async function adicionarPd(interaction) {
  const guild = interaction.guild;
  const donoId = interaction.user.id;
  const pdId = (interaction.values ?? [])[0];
  if (!pdId) return rejeitar(interaction, 'Selecione quem vai ser o teu PD.');

  const usuarioAlvo = interaction.users?.get?.(pdId) ?? null;
  const validacao = store.validarAdicionar({
    guildId: guild.id,
    donoId,
    pdId,
    pdBot: usuarioAlvo?.bot === true,
    roleIds: cargosDoExecutor(interaction),
    ehAdmin: ehAdmin(interaction),
  });
  if (!validacao.ok) return rejeitar(interaction, RECUSAS[validacao.motivo] ?? 'Não consegui adicionar o PD.');

  const membro = interaction.members?.get?.(pdId) ?? await resolverMembro(guild, pdId);
  if (!membro) return rejeitar(interaction, 'Essa pessoa não está neste servidor.');
  if (membro.user?.bot) return rejeitar(interaction, RECUSAS.bot);
  if (!botPodeGerenciarCargos(guild)) {
    return rejeitar(interaction, 'A Kurova precisa da permissão Gerenciar Cargos para dar o cargo do PD.');
  }
  const cargo = await resolverCargo(interaction, validacao.cfg.cargoId);
  const problema = problemaDoCargo(guild, cargo);
  if (problema) return rejeitar(interaction, `Não consegui dar o cargo do PD: ${problema}.`);

  // Dá o cargo ao novo PD primeiro: se a API recusar, nada muda.
  const deuCargo = await membro.roles.add(cargo.id, `PD de ${interaction.user.username} (Kurova)`)
    .then(() => true).catch(() => false);
  if (!deuCargo) return rejeitar(interaction, 'Não consegui dar o cargo do PD. Confira a posição do cargo da Kurova e tente de novo.');

  store.gravarPd({ guildId: guild.id, donoId, pdId });
  let aviso = null;
  if (validacao.anteriorId && validacao.tirarCargoDoAnterior) {
    const tirou = await tirarCargo(guild, validacao.anteriorId, cargo.id);
    if (!tirou) aviso = `O cargo não saiu do teu PD anterior (<@${validacao.anteriorId}>). Um administrador pode tirar manualmente.`;
  }
  await renderizar(interaction, containerPd(guild, donoId, avatarUrl(interaction)));
  if (aviso) {
    await interaction.followUp({ content: `${emojiText('aviso')} ${aviso}`, flags: MessageFlags.Ephemeral }).catch(() => {});
  }
}

async function removerPd(interaction) {
  const guild = interaction.guild;
  const donoId = interaction.user.id;
  const validacao = store.validarRemover({
    guildId: guild.id,
    donoId,
    roleIds: cargosDoExecutor(interaction),
    ehAdmin: ehAdmin(interaction),
  });
  if (!validacao.ok) return rejeitar(interaction, RECUSAS[validacao.motivo] ?? 'Não consegui remover o PD.');

  if (validacao.tirarCargo && validacao.cfg.cargoId) {
    const tirou = await tirarCargo(guild, validacao.pdId, validacao.cfg.cargoId);
    if (!tirou) {
      return rejeitar(interaction, 'Não consegui tirar o cargo do teu PD. Confira a posição do cargo da Kurova e tente de novo.');
    }
  }
  store.gravarRemocao({ guildId: guild.id, donoId });
  await renderizar(interaction, containerPd(guild, donoId, avatarUrl(interaction)));
}

// Troca do cargo configurado: migra quem já é PD (tira o antigo, dá
// o novo), melhor esforço — falha vira aviso, não desfaz a config.
async function migrarCargoDosPds(interaction, anterior, atual) {
  if (anterior.cargoId === atual.cargoId) return;
  let falhas = 0;
  for (const pdId of store.idsDePds(atual)) {
    const membro = await resolverMembro(interaction.guild, pdId);
    if (!membro) continue;
    if (anterior.cargoId) {
      const tirou = await membro.roles.remove(anterior.cargoId, 'Cargo do PD/Lady trocado (Kurova)')
        .then(() => true).catch(() => false);
      if (!tirou) falhas += 1;
    }
    if (atual.cargoId) {
      const deu = await membro.roles.add(atual.cargoId, 'Cargo do PD/Lady trocado (Kurova)')
        .then(() => true).catch(() => false);
      if (!deu) falhas += 1;
    }
  }
  if (falhas > 0) {
    await interaction.followUp({
      content: `${emojiText('aviso')} O cargo foi trocado na configuração, mas não consegui atualizar o cargo de todos os PDs atuais. Confira a posição do cargo da Kurova.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
}

async function configurarCargo(interaction) {
  const guild = interaction.guild;
  const roleId = (interaction.values ?? [])[0] ?? null;
  if (roleId) {
    const cargo = await resolverCargo(interaction, roleId);
    const problema = problemaDoCargo(guild, cargo);
    if (problema) return rejeitar(interaction, `Cargo recusado: ${problema}.`);
    if (!botPodeGerenciarCargos(guild)) {
      return rejeitar(interaction, 'A Kurova precisa da permissão Gerenciar Cargos para dar o cargo do PD.');
    }
  }
  const { anterior, atual } = store.setConfig(guild.id, { cargoId: roleId });
  logPd(interaction, `Cargo do PD ${roleId ? `definido para <@&${roleId}>` : 'removido'} por ${interaction.user.username}.`);
  await renderizar(interaction, containerPdConfig(guild, interaction.user.id, avatarUrl(interaction)));
  await migrarCargoDosPds(interaction, anterior, atual);
}

async function configurarPermissoes(interaction, campo, rotulo) {
  const ids = [...new Set(interaction.values ?? [])].slice(0, store.MAX_PERMISSOES);
  store.setConfig(interaction.guild.id, { [campo]: ids });
  logPd(interaction, `${rotulo} do PD/Lady atualizados por ${interaction.user.username}: ${ids.length > 0 ? ids.map((id) => (campo === 'cargosPermissao' ? `<@&${id}>` : `<@${id}>`)).join(' ') : 'nenhum'}.`);
  await renderizar(interaction, containerPdConfig(interaction.guild, interaction.user.id, avatarUrl(interaction)));
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const cidOriginal = interaction.customId ?? '';
      if (!ehPd(cidOriginal)) return;
      if (!interaction.guild) {
        await rejeitar(interaction, 'O PD/Lady só funciona dentro de um servidor — use o /pd em um servidor.');
        return;
      }
      const { base: cid, executorId } = separarExecutor(cidOriginal);
      if (!executorId || executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o /pd pode usar aqui.');
        return;
      }

      const guild = interaction.guild;
      const userId = interaction.user.id;
      const avatar = avatarUrl(interaction);
      const ehConfig = cid === 'menu_pd_config' || cid.startsWith('menu_pd_cargo')
        || cid.startsWith('menu_pd_cargos_perm') || cid.startsWith('menu_pd_membros_perm')
        || cid === 'btn_pd_voltar_config';

      if (interaction.isButton() && cid === 'btn_pd_voltar') {
        await renderizar(interaction, containerPd(guild, userId, avatar));
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_pd') {
        const valor = interaction.values[0];
        if (valor === 'adicionar') {
          await abrirAdicionar(interaction);
          return;
        }
        if (valor === 'remover') {
          await removerPd(interaction);
          return;
        }
        if (valor === 'configurar') {
          if (!ehAdmin(interaction)) {
            await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura o PD/Lady.');
            return;
          }
          await renderizar(interaction, containerPdConfig(guild, userId, avatar));
        }
        return;
      }

      if (interaction.isUserSelectMenu() && cid === 'menu_pd_adicionar') {
        await adicionarPd(interaction);
        return;
      }

      // Daqui para baixo é configuração: só administrador.
      if (ehConfig && !ehAdmin(interaction)) {
        await rejeitar(interaction, 'Só administradores ou quem tem Gerenciar Servidor configura o PD/Lady.');
        return;
      }

      if (interaction.isButton() && cid === 'btn_pd_voltar_config') {
        await renderizar(interaction, containerPdConfig(guild, userId, avatar));
        return;
      }

      if (interaction.isStringSelectMenu() && cid === 'menu_pd_config') {
        const valor = interaction.values[0];
        if (valor === 'ativar' || valor === 'desativar') {
          const enabled = valor === 'ativar';
          store.setConfig(guild.id, { enabled });
          logPd(interaction, `Sistema de PD/Lady ${enabled ? 'ativado' : 'desativado'} por ${interaction.user.username}.`);
          await renderizar(interaction, containerPdConfig(guild, userId, avatar));
          return;
        }
        if (['cargo', 'cargos-permissao', 'membros-permissao'].includes(valor)) {
          await renderizar(interaction, containerPdConfigVista(guild, userId, valor, avatar));
        }
        return;
      }

      if (interaction.isRoleSelectMenu() && cid === 'menu_pd_cargo') {
        await configurarCargo(interaction);
        return;
      }
      if (interaction.isRoleSelectMenu() && cid === 'menu_pd_cargos_perm') {
        await configurarPermissoes(interaction, 'cargosPermissao', 'Cargos com permissão');
        return;
      }
      if (interaction.isUserSelectMenu() && cid === 'menu_pd_membros_perm') {
        await configurarPermissoes(interaction, 'membrosPermissao', 'Membros com permissão');
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação do PD/Lady:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro no PD/Lady, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      } else {
        await interaction.followUp({ content: `${emojiText('status_off')} Ocorreu um erro no PD/Lady, tente novamente.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
