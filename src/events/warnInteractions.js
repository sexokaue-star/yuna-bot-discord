// Evento: interações do /warn (histórico, paginação, remoção) e do
// /unban (confirmar/cancelar/fechar). Listener separado no padrão
// do autoroleInteractions: só trata os prefixos abaixo e ignora o
// resto. O index.js carrega src/events/*.js automaticamente; se o
// coordenador centralizar o roteamento, basta chamar
// tratarWarnInteraction(interaction) — devolve true quando tratou.
//
// Prefixos de customId (executor sempre por último):
//   btn_warn_historico:<alvoId>:<executorId>
//   btn_warn_pagina:<alvoId>:<pagina>:<executorId>
//   btn_warn_remover:<alvoId>:<pagina>:<executorId>
//   menu_warn_remover:<alvoId>:<pagina>:<executorId>
//   btn_warn_voltar:<alvoId>:<pagina>:<executorId>
//   btn_warn_fechar:<executorId>
//   btn_unban_confirmar:<token>:<executorId>
//   btn_unban_cancelar:<token>:<executorId>
//   btn_unban_fechar:<executorId>
//
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { removerWarn, listarWarns } = require('../systems/moderacao/warnStore');
const {
  containerWarnHistorico,
  containerWarnRemover,
  containerWarnFechado,
  textoSeguro,
} = require('../systems/moderacao/painelWarn');
const {
  consumirUnbanPendente,
  containerUnbanResultado,
  containerUnbanFechado,
} = require('../systems/moderacao/painelUnban');
const { emojiText } = require('../utils/emojis');

const PREFIXOS = [
  'btn_warn_historico:',
  'btn_warn_pagina:',
  'btn_warn_remover:',
  'menu_warn_remover:',
  'btn_warn_voltar:',
  'btn_warn_fechar:',
  'btn_unban_confirmar:',
  'btn_unban_cancelar:',
  'btn_unban_fechar:',
];

function ehWarnOuUnban(cid) {
  return PREFIXOS.some((p) => cid.startsWith(p));
}

function ehModerador(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.KickMembers) || p.has(PermissionFlagsBits.ManageMessages));
}

async function rejeitar(interaction, mensagem) {
  const payload = {
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  };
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
    allowedMentions: { parse: [] },
  }).catch(async () => {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar. Abra o comando novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  });
}

// Trava de clique duplo na remoção e no desbanimento: a segunda
// execução simultânea da mesma ação é recusada sem repetir o efeito.
const emAndamento = new Set();

async function tratarRemocao(interaction, alvoId, pagina) {
  const warnId = interaction.values?.[0];
  const chave = `remover:${interaction.guild.id}:${alvoId}:${warnId}`;
  if (!warnId || emAndamento.has(chave)) {
    await rejeitar(interaction, 'Esta remoção já está sendo processada.');
    return;
  }
  emAndamento.add(chave);
  try {
    // Número exibido antes de remover, para a confirmação bater com
    // o histórico que o moderador estava vendo.
    const antes = listarWarns(interaction.guild.id, alvoId);
    const numero = antes.findIndex((w) => w.id === warnId) + 1;
    const { removido } = removerWarn(interaction.guild.id, alvoId, warnId);
    const aviso = removido
      ? `Advertência #${numero} removida de <@${alvoId}>`
      : 'Esta advertência já tinha sido removida';
    await renderizar(interaction, containerWarnHistorico(interaction.guild, {
      executorId: interaction.user.id,
      alvoId,
      pagina,
      aviso,
    }, avatarUrl(interaction)));
  } finally {
    emAndamento.delete(chave);
  }
}

async function tratarUnbanConfirmar(interaction, token) {
  const dados = consumirUnbanPendente(token);
  if (!dados || dados.guildId !== interaction.guild.id || dados.executorId !== interaction.user.id) {
    await rejeitar(interaction, 'Esta confirmação expirou ou já foi processada. Use o /unban novamente.');
    return;
  }
  const chave = `unban:${dados.guildId}:${dados.alvoId}`;
  if (emAndamento.has(chave)) {
    await rejeitar(interaction, 'Este desbanimento já está sendo processado.');
    return;
  }
  emAndamento.add(chave);
  try {
    // Revalida o banimento: se outro moderador já desbaniu, não
    // chama o unban de novo.
    const ban = await interaction.guild.bans.fetch(dados.alvoId).catch(() => null);
    if (!ban) {
      await renderizar(interaction, containerUnbanResultado(interaction.guild, {
        executorId: interaction.user.id,
        titulo: 'Usuário já não está banido',
        linhas: [`  ◦ **Usuário:** \`${dados.tag}\` (\`${dados.alvoId}\`)`],
        detalhe: 'Nenhuma ação foi necessária.',
      }, avatarUrl(interaction)));
      return;
    }
    try {
      await interaction.guild.members.unban(dados.alvoId, dados.motivo);
    } catch {
      await renderizar(interaction, containerUnbanResultado(interaction.guild, {
        executorId: interaction.user.id,
        titulo: 'Não foi possível desbanir',
        linhas: [
          `  ◦ **Usuário:** \`${dados.tag}\` (\`${dados.alvoId}\`)`,
          '  ◦ Verifique as permissões da Kurova e tente novamente com o **/unban**.',
        ],
        detalhe: 'O usuário continua banido.',
      }, avatarUrl(interaction)));
      return;
    }
    // O log de desbanimento sai pelo evento guildBanRemove.
    await renderizar(interaction, containerUnbanResultado(interaction.guild, {
      executorId: interaction.user.id,
      titulo: 'Usuário desbanido',
      linhas: [
        `  ◦ **Usuário:** \`${dados.tag}\` (\`${dados.alvoId}\`)`,
        `  ◦ **Motivo:** ${textoSeguro(dados.motivo)}`,
      ],
      detalhe: `Desbanido por <@${interaction.user.id}> • <t:${Math.floor(Date.now() / 1000)}:f>`,
    }, avatarUrl(interaction)));
  } finally {
    emAndamento.delete(chave);
  }
}

async function tratarUnbanCancelar(interaction, token) {
  const dados = consumirUnbanPendente(token);
  await renderizar(interaction, containerUnbanResultado(interaction.guild, {
    executorId: interaction.user.id,
    titulo: 'Desbanimento cancelado',
    linhas: dados
      ? [`  ◦ **Usuário:** \`${dados.tag}\` (\`${dados.alvoId}\`)`, '  ◦ O usuário continua banido.']
      : ['  ◦ Esta confirmação já tinha expirado ou sido processada.'],
    detalhe: `Cancelado por <@${interaction.user.id}>.`,
  }, avatarUrl(interaction)));
}

async function tratarWarnInteraction(interaction) {
  const cid = interaction.customId ?? '';
  if (!ehWarnOuUnban(cid)) return false;
  try {
    if (!interaction.guild) {
      await rejeitar(interaction, 'Este comando só funciona dentro de um servidor.');
      return true;
    }
    const partes = cid.split(':');
    const base = partes[0];
    const executorId = partes[partes.length - 1];
    if (!executorId || executorId !== interaction.user.id) {
      await rejeitar(interaction, 'Só quem abriu este comando pode interagir aqui.');
      return true;
    }
    const guild = interaction.guild;
    const avatar = avatarUrl(interaction);
    const ehBotao = interaction.isButton?.();
    const ehSelect = interaction.isStringSelectMenu?.();

    // Fechar: só o executor (já conferido), sem exigir permissão.
    if (ehBotao && base === 'btn_warn_fechar') {
      await renderizar(interaction, containerWarnFechado(guild, avatar));
      return true;
    }
    if (ehBotao && base === 'btn_unban_fechar') {
      await renderizar(interaction, containerUnbanFechado(guild, avatar));
      return true;
    }

    // /unban: Banir Membros conferido também no clique.
    if (base === 'btn_unban_confirmar' || base === 'btn_unban_cancelar') {
      if (!ehBotao) return true;
      if (!interaction.memberPermissions?.has(PermissionFlagsBits.BanMembers)) {
        await rejeitar(interaction, 'Só quem tem Banir Membros confirma o desbanimento.');
        return true;
      }
      if (base === 'btn_unban_confirmar') await tratarUnbanConfirmar(interaction, partes[1]);
      else await tratarUnbanCancelar(interaction, partes[1]);
      return true;
    }

    // /warn: moderação (Expulsar Membros ou Gerenciar Mensagens)
    // conferida em toda interação do histórico, inclusive a remoção.
    if (!ehModerador(interaction)) {
      await rejeitar(interaction, 'Só quem tem Expulsar Membros ou Gerenciar Mensagens usa o /warn.');
      return true;
    }
    const alvoId = partes[1];
    const pagina = Number.parseInt(partes[2], 10);

    if (ehBotao && base === 'btn_warn_historico') {
      await renderizar(interaction, containerWarnHistorico(guild, {
        executorId: interaction.user.id,
        alvoId,
      }, avatar));
      return true;
    }
    if (ehBotao && (base === 'btn_warn_pagina' || base === 'btn_warn_voltar')) {
      await renderizar(interaction, containerWarnHistorico(guild, {
        executorId: interaction.user.id,
        alvoId,
        pagina: Number.isInteger(pagina) ? pagina : null,
      }, avatar));
      return true;
    }
    if (ehBotao && base === 'btn_warn_remover') {
      await renderizar(interaction, containerWarnRemover(guild, {
        executorId: interaction.user.id,
        alvoId,
        pagina: Number.isInteger(pagina) ? pagina : null,
      }, avatar));
      return true;
    }
    if (ehSelect && base === 'menu_warn_remover') {
      await tratarRemocao(interaction, alvoId, Number.isInteger(pagina) ? pagina : null);
      return true;
    }
    return true;
  } catch (err) {
    if (err?.code === 10062) return true;
    console.error('❌ Erro na interação do /warn ou /unban:', err);
    await rejeitar(interaction, 'Ocorreu um erro, tente novamente.');
    return true;
  }
}

module.exports = {
  name: Events.InteractionCreate,
  execute: tratarWarnInteraction,
  tratarWarnInteraction,
};
