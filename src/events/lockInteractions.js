// Evento: interações de /lock, /unlock e /tempban (confirmações e
// selects do tempban). Listener separado, carregado sozinho pelo
// index.js (src/events/*.js); só trata customIds btn_lock_*,
// btn_unlock_*, btn_tempban_* e menu_tempban_* e ignora o resto.
// customId: <base>:<token>:<executorId> — só quem abriu o comando
// interage, a permissão é reconferida no clique e confirmar consome
// a pendência (clique duplo não tranca/bane duas vezes).
// Regra V2: ao EDITAR uma mensagem V2, nunca usar `content` legado.
const { Events, MessageFlags, PermissionFlagsBits } = require('discord.js');
const store = require('../systems/moderacao/moderacaoStore');
const {
  trancarCanal,
  destrancarCanal,
  validarTempban,
  aplicarTempban,
} = require('../systems/moderacao/acoes');
const {
  containerConfirmarTempban,
  containerResultadoLock,
  containerResultadoUnlock,
  containerResultadoTempban,
  containerCancelado,
  containerErro,
} = require('../systems/moderacao/painelLock');
const { emojiText } = require('../utils/emojis');

const BASES = new Set([
  'btn_lock_confirmar',
  'btn_lock_cancelar',
  'btn_unlock_confirmar',
  'btn_unlock_cancelar',
  'btn_tempban_confirmar',
  'btn_tempban_cancelar',
  'menu_tempban_duracao',
  'menu_tempban_apagar',
]);

function separarCustomId(customId) {
  const partes = String(customId ?? '').split(':');
  if (partes.length !== 3) return null;
  const [base, token, executorId] = partes;
  if (!BASES.has(base)) return null;
  return { base, token, executorId };
}

function tipoDaBase(base) {
  if (base.startsWith('btn_lock_')) return 'lock';
  if (base.startsWith('btn_unlock_')) return 'unlock';
  return 'tempban';
}

function permissaoDoTipo(tipo) {
  return tipo === 'tempban' ? PermissionFlagsBits.BanMembers : PermissionFlagsBits.ManageChannels;
}

async function rejeitar(interaction, mensagem) {
  const payload = { content: `${emojiText('status_off')} ${mensagem}`, flags: MessageFlags.Ephemeral };
  if (interaction.deferred || interaction.replied) await interaction.followUp(payload).catch(() => {});
  else await interaction.reply(payload).catch(() => {});
}

function avatarUrl(interaction) {
  return interaction.client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
}

// Edita o painel (V2) com o novo container; se a edição falhar,
// avisa por followUp efêmero para a ação não ficar sem resposta.
async function renderizar(interaction, container) {
  const payload = { components: [container], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
  try {
    if (interaction.deferred || interaction.replied) await interaction.editReply(payload);
    else await interaction.update(payload);
  } catch {
    await interaction.followUp({
      content: `${emojiText('status_off')} Não consegui atualizar o painel. Verifique o resultado no canal ou abra o comando novamente.`,
      flags: MessageFlags.Ephemeral,
    }).catch(() => {});
  }
}

async function resolverCanal(guild, channelId) {
  return guild.channels?.cache?.get?.(channelId)
    ?? await guild.channels?.fetch?.(channelId).catch(() => null)
    ?? null;
}

async function resolverUsuario(interaction, userId, tagReserva) {
  const membro = interaction.guild.members?.cache?.get?.(userId);
  if (membro?.user) return membro.user;
  const emCache = interaction.client?.users?.cache?.get?.(userId);
  if (emCache) return emCache;
  try {
    const usuario = await interaction.client?.users?.fetch?.(userId);
    if (usuario) return usuario;
  } catch {}
  // Sem o objeto do usuário, a DM falha (registrado no resultado) e
  // o banimento segue por ID.
  return {
    id: userId,
    tag: tagReserva ?? userId,
    username: tagReserva ?? userId,
    send: async () => { throw new Error('usuário não resolvido'); },
  };
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      const partes = separarCustomId(interaction.customId);
      if (!partes) return;
      const { base, token, executorId } = partes;
      const tipo = tipoDaBase(base);

      if (!interaction.guild) {
        await rejeitar(interaction, 'Este comando só funciona dentro de um servidor.');
        return;
      }
      if (executorId !== interaction.user.id) {
        await rejeitar(interaction, 'Só quem abriu o comando pode confirmar aqui.');
        return;
      }
      if (!interaction.memberPermissions?.has(permissaoDoTipo(tipo))) {
        await rejeitar(interaction, tipo === 'tempban'
          ? 'Você precisa da permissão Banir Membros para confirmar o banimento.'
          : 'Você precisa da permissão Gerenciar Canais para confirmar.');
        return;
      }

      const guild = interaction.guild;
      const avatar = avatarUrl(interaction);

      // Selects do tempban: atualizam a pendência e redesenham.
      if (interaction.isStringSelectMenu?.() && base.startsWith('menu_tempban_')) {
        const pendencia = store.getPendencia(token);
        if (!pendencia || pendencia.tipo !== 'tempban' || pendencia.guildId !== guild.id) {
          await rejeitar(interaction, 'Essa confirmação expirou. Abra o /tempban novamente.');
          return;
        }
        const valor = interaction.values?.[0];
        if (base === 'menu_tempban_duracao' && store.duracaoPorValor(valor)) {
          pendencia.duracaoValor = valor;
        }
        if (base === 'menu_tempban_apagar' && store.apagarPorValor(valor)) {
          pendencia.apagarValor = valor;
        }
        await renderizar(interaction, containerConfirmarTempban({
          guild,
          alvo: { id: pendencia.userId, tag: pendencia.alvoTag },
          motivo: pendencia.motivo,
          duracaoValor: pendencia.duracaoValor,
          apagarValor: pendencia.apagarValor,
          token,
          executorId,
          avatarUrl: avatar,
        }));
        return;
      }

      if (!interaction.isButton?.()) return;

      // Cancelar e confirmar consomem a pendência: um clique só.
      const pendencia = store.consumirPendencia(token);
      if (!pendencia || pendencia.tipo !== tipo || pendencia.guildId !== guild.id) {
        await rejeitar(interaction, 'Essa confirmação já foi processada ou expirou. Abra o comando novamente se ainda precisar.');
        return;
      }
      if (base.endsWith('_cancelar')) {
        await renderizar(interaction, containerCancelado({ guild, avatarUrl: avatar }));
        return;
      }

      await interaction.deferUpdate().catch(() => {});

      if (tipo === 'lock' || tipo === 'unlock') {
        const canal = await resolverCanal(guild, pendencia.channelId);
        const resultado = tipo === 'lock'
          ? await trancarCanal({
            guild, canal, motivo: pendencia.motivo, executor: interaction.user, avatarUrl: avatar,
          })
          : await destrancarCanal({
            guild, canal, executor: interaction.user, avatarUrl: avatar,
          });
        if (!resultado.ok) {
          await renderizar(interaction, containerErro({ guild, mensagem: resultado.erro, avatarUrl: avatar }));
          return;
        }
        await renderizar(interaction, tipo === 'lock'
          ? containerResultadoLock({ guild, canalId: pendencia.channelId, executorId, avatarUrl: avatar })
          : containerResultadoUnlock({ guild, canalId: pendencia.channelId, avatarUrl: avatar }));
        if (!resultado.avisoEnviado) {
          await interaction.followUp({
            content: `${emojiText('aviso')} A alteração foi feita, mas não consegui enviar o aviso público no canal.`,
            flags: MessageFlags.Ephemeral,
          }).catch(() => {});
        }
        return;
      }

      // Tempban: valida de novo no clique (hierarquia pode ter mudado).
      if (!guild.members?.cache?.get?.(pendencia.userId)) {
        try {
          await guild.members?.fetch?.(pendencia.userId);
        } catch {}
      }
      const alvoUser = await resolverUsuario(interaction, pendencia.userId, pendencia.alvoTag);
      const erroValidacao = validarTempban({
        guild,
        executorUser: interaction.user,
        executorMember: interaction.member,
        alvoUser,
      });
      if (erroValidacao) {
        await renderizar(interaction, containerErro({ guild, mensagem: erroValidacao, avatarUrl: avatar }));
        return;
      }
      const duracao = store.duracaoPorValor(pendencia.duracaoValor) ?? store.duracaoPorValor(store.DURACAO_PADRAO);
      const apagar = store.apagarPorValor(pendencia.apagarValor) ?? store.apagarPorValor(store.APAGAR_PADRAO);
      const resultado = await aplicarTempban({
        guild,
        alvoUser,
        motivo: pendencia.motivo,
        duracao,
        apagarSegundos: apagar.segundos,
        moderador: interaction.user,
        avatarUrl: avatar,
      });
      if (!resultado.ok) {
        await renderizar(interaction, containerErro({ guild, mensagem: resultado.erro, avatarUrl: avatar }));
        return;
      }
      await renderizar(interaction, containerResultadoTempban({
        guild,
        alvo: alvoUser,
        motivo: pendencia.motivo,
        duracaoRotulo: duracao.rotulo,
        expiraEm: resultado.expiraEm,
        moderadorId: interaction.user.id,
        dmEnviada: resultado.dmEnviada,
        avatarUrl: avatar,
      }));
    } catch (err) {
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação de lock/unlock/tempban:', err);
      await rejeitar(interaction, 'Ocorreu um erro, tente novamente.');
    }
  },
};
