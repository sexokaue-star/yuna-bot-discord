// /warn — advertências registradas por servidor (sem punição
// automática). Subcomandos: aplicar (usuario + motivo) e historico
// (usuario, paginado, com remoção por botão + menu). Quem modera:
// Expulsar Membros ou Gerenciar Mensagens (conferido no comando e
// nos cliques do histórico).
const { MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { adicionarWarn } = require('../../systems/moderacao/warnStore');
const {
  containerWarnAplicado,
  containerWarnDm,
  containerWarnHistorico,
} = require('../../systems/moderacao/painelWarn');
const { registrarLog } = require('../../systems/logs/dispatcher');
const { emojiText } = require('../../utils/emojis');

function ehModerador(interaction) {
  const p = interaction.memberPermissions;
  return !!p && (p.has(PermissionFlagsBits.KickMembers) || p.has(PermissionFlagsBits.ManageMessages));
}

async function recusar(interaction, mensagem) {
  await interaction.reply({
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  });
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Trava contra envio duplicado do mesmo comando enquanto o primeiro
// ainda processa (gravação + DM): a repetição deliberada depois de
// concluir continua permitida.
const aplicando = new Set();

async function aplicar(interaction) {
  const guild = interaction.guild;
  const alvo = interaction.options.getUser('usuario', true);
  const motivo = (interaction.options.getString('motivo', true) ?? '').replace(/\s+/g, ' ').trim();

  if (!motivo || motivo.length > 200) {
    await recusar(interaction, 'Informe um motivo de até 200 caracteres.');
    return;
  }
  if (alvo.id === interaction.user.id) {
    await recusar(interaction, 'Você não pode advertir a si mesmo.');
    return;
  }
  if (alvo.bot) {
    await recusar(interaction, 'Não é possível advertir um bot.');
    return;
  }
  if (alvo.id === guild.ownerId) {
    await recusar(interaction, 'Não é possível advertir o dono do servidor.');
    return;
  }
  const membroAlvo = guild.members.cache.get(alvo.id)
    ?? await guild.members.fetch(alvo.id).catch(() => null);
  if (!membroAlvo) {
    await recusar(interaction, 'Esse usuário não está no servidor.');
    return;
  }
  // Hierarquia: o executor precisa estar acima do alvo (o dono do
  // servidor passa sempre).
  if (interaction.user.id !== guild.ownerId) {
    const posExecutor = interaction.member?.roles?.highest?.position;
    const posAlvo = membroAlvo.roles?.highest?.position;
    if (Number.isFinite(posExecutor) && Number.isFinite(posAlvo) && posExecutor <= posAlvo) {
      await recusar(interaction, 'Você não pode advertir um membro com cargo igual ou acima do seu.');
      return;
    }
  }

  const chave = `${guild.id}:${interaction.user.id}:${alvo.id}:${motivo}`;
  if (aplicando.has(chave)) {
    await recusar(interaction, 'Esta advertência já está sendo aplicada. Aguarde a conclusão.');
    return;
  }
  aplicando.add(chave);
  try {
    const timestamp = Date.now();
    const { warn, total } = adicionarWarn(guild.id, alvo.id, {
      motivo,
      moderadorId: interaction.user.id,
      timestamp,
    });

    // DM ao advertido: falha (DM fechada etc.) não bloqueia o warn.
    let dmEnviada = true;
    await alvo.send({
      components: [containerWarnDm(guild, { motivo, total })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    }).catch(() => { dmEnviada = false; });

    registrarLog(guild, 'moderacao', 'advertencia', {
      titulo: `${alvo.username} recebeu uma advertência`,
      descricao: `**${alvo.tag ?? alvo.username}** foi advertido no servidor e agora tem **${total}** advertência(s).`,
      responsavel: {
        id: interaction.user.id,
        nome: interaction.user.username,
        avatar: interaction.user.displayAvatarURL?.() ?? null,
      },
      afetado: {
        id: alvo.id,
        nome: alvo.username,
        avatar: alvo.displayAvatarURL?.() ?? null,
      },
      motivo,
      campos: [{ nome: 'Total de advertências', valor: String(total), inline: true }],
      chaveDedupe: `warn-${warn.id}`,
      cargosMembro: [...(membroAlvo.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});

    await interaction.reply({
      components: [containerWarnAplicado(guild, {
        executorId: interaction.user.id,
        alvo,
        motivo,
        total,
        moderadorId: interaction.user.id,
        timestamp,
        dmEnviada,
      }, avatarUrl(interaction))],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
      allowedMentions: { parse: [] },
    });
  } finally {
    aplicando.delete(chave);
  }
}

async function historico(interaction) {
  const alvo = interaction.options.getUser('usuario', true);
  await interaction.reply({
    components: [containerWarnHistorico(interaction.guild, {
      executorId: interaction.user.id,
      alvoId: alvo.id,
    }, avatarUrl(interaction))],
    flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    allowedMentions: { parse: [] },
  });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Advirta um membro e consulte advertências')
    .addSubcommand((s) => s
      .setName('aplicar')
      .setDescription('Aplique uma advertência a um membro')
      .addUserOption((o) => o.setName('usuario').setDescription('Quem advertir').setRequired(true))
      .addStringOption((o) => o.setName('motivo').setDescription('Motivo da advertência').setRequired(true).setMaxLength(200)))
    .addSubcommand((s) => s
      .setName('historico')
      .setDescription('Veja as advertências de um usuário')
      .addUserOption((o) => o.setName('usuario').setDescription('Usuário para consultar').setRequired(true)))
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .setDMPermission(false),

  async execute(interaction) {
    if (!interaction.guild) {
      await recusar(interaction, 'O /warn só funciona dentro de um servidor — use o /warn em um servidor.');
      return;
    }
    if (!ehModerador(interaction)) {
      await recusar(interaction, 'Só quem tem Expulsar Membros ou Gerenciar Mensagens usa o /warn.');
      return;
    }
    const sub = interaction.options.getSubcommand();
    if (sub === 'aplicar') await aplicar(interaction);
    else if (sub === 'historico') await historico(interaction);
  },
};
