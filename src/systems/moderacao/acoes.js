// Ações de /lock, /unlock e /tempban: validações e execução.
// Os comandos abrem o painel de confirmação e o handler
// (src/events/lockInteractions.js) chama daqui ao confirmar.
// Logs: eventos novos da categoria 'moderacao' — o coordenador
// adiciona canal_trancado/canal_destrancado/banimento_temporario ao
// catálogo em src/systems/logs/*. O banimento em si já loga pelos
// eventos guildBanAdd/guildBanRemove; o log do tempban registra a
// duração, sem duplicar o banimento.
const { ChannelType, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { registrarLog } = require('../logs/dispatcher');
const store = require('./moderacaoStore');
const {
  containerCanalTrancado,
  containerCanalDestrancado,
  containerDmTempban,
} = require('./painelLock');

const TIPOS_CANAL_LOCK = [ChannelType.GuildText, ChannelType.GuildAnnouncement];

// Trava em memória por canal/usuário: dois painéis abertos ao mesmo
// tempo não trancam/banem duas vezes (a pendência consumida já
// cobre o clique duplo no mesmo painel).
const emAndamento = new Set();

function limparMotivo(texto) {
  const motivo = String(texto ?? '').replace(/`/g, "'").replace(/\s+/g, ' ').trim().slice(0, 200);
  return motivo || null;
}

function bitfieldDe(permissoes) {
  if (permissoes == null) return 0n;
  if (typeof permissoes === 'bigint') return permissoes;
  if (typeof permissoes.bitfield === 'bigint') return permissoes.bitfield;
  if (typeof permissoes === 'number') return BigInt(permissoes);
  return 0n;
}

function overwriteDe(canal, id) {
  const cache = canal?.permissionOverwrites?.cache;
  if (!cache) return null;
  if (typeof cache.get === 'function') return cache.get(id) ?? null;
  return null;
}

function overwritesDoCanal(canal) {
  const cache = canal?.permissionOverwrites?.cache;
  if (!cache) return null;
  if (typeof cache.values === 'function') return [...cache.values()];
  return null;
}

// Estado do SendMessages no overwrite do @everyone:
// true = permitido, false = negado, null = neutro (sem overwrite).
function estadoSendEveryone(canal, everyoneId) {
  const overwrite = overwriteDe(canal, everyoneId);
  if (!overwrite) return null;
  const send = PermissionFlagsBits.SendMessages;
  if ((bitfieldDe(overwrite.allow) & send) === send) return true;
  if ((bitfieldDe(overwrite.deny) & send) === send) return false;
  return null;
}

// Simula as permissões efetivas da Kurova no canal depois de negar
// SendMessages ao @everyone (ordem do Discord: base → overwrite do
// @everyone → overwrites de cargos → overwrite do membro). Recusa o
// lock se ela perderia ver/enviar — sem isso ela trancaria a si
// mesma para fora e nem o aviso público sairia.
function botManteriaAcesso(guild, canal) {
  const eu = guild?.members?.me;
  if (!eu) return false;
  let permissoes = bitfieldDe(eu.permissions);
  if (permissoes === 0n) {
    permissoes = bitfieldDe(guild.roles?.everyone?.permissions);
    for (const cargo of eu.roles?.cache?.values?.() ?? []) {
      permissoes |= bitfieldDe(cargo.permissions);
    }
  }
  if ((permissoes & PermissionFlagsBits.Administrator) === PermissionFlagsBits.Administrator) {
    return true;
  }
  const overwrites = overwritesDoCanal(canal);
  if (!overwrites) return false;

  const send = PermissionFlagsBits.SendMessages;
  const everyoneId = guild.roles.everyone.id;
  const owEveryone = overwrites.find((o) => o.id === everyoneId);
  if (owEveryone) {
    const allow = bitfieldDe(owEveryone.allow) & ~send;
    const deny = bitfieldDe(owEveryone.deny) | send;
    permissoes = (permissoes & ~deny) | allow;
  } else {
    permissoes &= ~send;
  }

  const meusCargos = new Set(eu.roles?.cache?.keys?.() ?? []);
  let denyCargos = 0n;
  let allowCargos = 0n;
  for (const ow of overwrites) {
    if (ow.id === everyoneId || ow.id === eu.id) continue;
    if (!meusCargos.has(ow.id)) continue;
    denyCargos |= bitfieldDe(ow.deny);
    allowCargos |= bitfieldDe(ow.allow);
  }
  permissoes = (permissoes & ~denyCargos) | allowCargos;

  const owMembro = overwrites.find((o) => o.id === eu.id);
  if (owMembro) {
    permissoes = (permissoes & ~bitfieldDe(owMembro.deny)) | bitfieldDe(owMembro.allow);
  }

  const precisa = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages;
  return (permissoes & precisa) === precisa;
}

function validarCanalLock(guild, canal) {
  if (!canal) return 'Não encontrei esse canal neste servidor.';
  if (canal.guildId && canal.guildId !== guild.id) return 'Esse canal não é deste servidor.';
  if (!TIPOS_CANAL_LOCK.includes(canal.type)) {
    return 'Só canais de texto e de anúncios podem ser trancados ou destrancados.';
  }
  return null;
}

function botTemPermissao(guild, canal, permissao) {
  const eu = guild?.members?.me;
  if (!eu?.permissions?.has?.(permissao)) return false;
  if (canal?.permissionsFor) {
    const noCanal = canal.permissionsFor(eu);
    if (noCanal && !noCanal.has(permissao)) return false;
  }
  return true;
}

function responsavelDe(user) {
  return {
    id: user.id,
    nome: user.username ?? user.tag ?? user.id,
    avatar: user.displayAvatarURL?.() ?? null,
  };
}

async function avisoPublico(canal, container) {
  try {
    await canal.send({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    return true;
  } catch {
    return false;
  }
}

async function trancarCanal({ guild, canal, motivo, executor, avatarUrl = null }) {
  const erroCanal = validarCanalLock(guild, canal);
  if (erroCanal) return { ok: false, erro: erroCanal };
  if (!botTemPermissao(guild, canal, PermissionFlagsBits.ManageChannels)) {
    return { ok: false, erro: 'A Kurova precisa da permissão Gerenciar Canais neste canal para trancá-lo.' };
  }
  const chave = `lock:${guild.id}:${canal.id}`;
  if (emAndamento.has(chave)) return { ok: false, erro: 'Esse canal já está sendo trancado. Aguarde um instante.' };
  if (store.getLock(guild.id, canal.id)) {
    return {
      ok: false,
      jaTrancado: true,
      erro: 'Esse canal já está trancado pela Kurova. Use /unlock para destrancar.',
    };
  }
  if (!botManteriaAcesso(guild, canal)) {
    return {
      ok: false,
      erro: 'Não vou trancar: a Kurova perderia o acesso de ver ou enviar mensagens neste canal, porque o acesso dela depende do cargo @everyone. Dê a ela um cargo ou uma permissão própria de ver e enviar neste canal e tente de novo.',
    };
  }

  emAndamento.add(chave);
  try {
    const everyoneId = guild.roles.everyone.id;
    const estadoAnterior = estadoSendEveryone(canal, everyoneId);
    await canal.permissionOverwrites.edit(
      everyoneId,
      { SendMessages: false },
      { reason: `Canal trancado por ${executor.username ?? executor.id}${motivo ? `: ${motivo}` : ''}`.slice(0, 512) },
    );
    store.registrarLock(guild.id, canal.id, {
      estadoAnterior,
      porId: executor.id,
      timestamp: Date.now(),
    });
    const avisoEnviado = await avisoPublico(canal, containerCanalTrancado({
      motivo,
      executorId: executor.id,
      avatarUrl,
    }));
    registrarLog(guild, 'moderacao', 'canal_trancado', {
      titulo: 'Canal trancado',
      descricao: `O canal <#${canal.id}> foi trancado para o cargo @everyone por <@${executor.id}>.`,
      responsavel: responsavelDe(executor),
      canalId: canal.id,
      canalNome: canal.name ?? null,
      motivo,
      chaveDedupe: `lock-${guild.id}-${canal.id}-${Date.now()}`,
    }).catch(() => {});
    return { ok: true, estadoAnterior, avisoEnviado };
  } catch (err) {
    console.error('❌ Lock: falha ao trancar canal:', err?.message ?? err);
    return { ok: false, erro: 'Não consegui trancar esse canal. Verifique as permissões da Kurova e tente de novo.' };
  } finally {
    emAndamento.delete(chave);
  }
}

async function destrancarCanal({ guild, canal, executor, avatarUrl = null }) {
  const erroCanal = validarCanalLock(guild, canal);
  if (erroCanal) return { ok: false, erro: erroCanal };
  if (!botTemPermissao(guild, canal, PermissionFlagsBits.ManageChannels)) {
    return { ok: false, erro: 'A Kurova precisa da permissão Gerenciar Canais neste canal para destrancá-lo.' };
  }
  const chave = `lock:${guild.id}:${canal.id}`;
  if (emAndamento.has(chave)) return { ok: false, erro: 'Esse canal já está sendo alterado. Aguarde um instante.' };

  const registro = store.getLock(guild.id, canal.id);
  const everyoneId = guild.roles.everyone.id;
  if (!registro && estadoSendEveryone(canal, everyoneId) !== false) {
    return { ok: false, naoTrancado: true, erro: 'Esse canal não está trancado.' };
  }
  // Sem registro: volta ao neutro removendo o deny de SendMessages.
  const estadoRestaurar = registro ? registro.estadoAnterior : null;

  emAndamento.add(chave);
  try {
    await canal.permissionOverwrites.edit(
      everyoneId,
      { SendMessages: estadoRestaurar },
      { reason: `Canal destrancado por ${executor.username ?? executor.id}`.slice(0, 512) },
    );
    store.removerLock(guild.id, canal.id);
    const avisoEnviado = await avisoPublico(canal, containerCanalDestrancado({
      executorId: executor.id,
      avatarUrl,
    }));
    registrarLog(guild, 'moderacao', 'canal_destrancado', {
      titulo: 'Canal destrancado',
      descricao: `O canal <#${canal.id}> foi destrancado por <@${executor.id}> e as permissões de envio foram restauradas.`,
      responsavel: responsavelDe(executor),
      canalId: canal.id,
      canalNome: canal.name ?? null,
      chaveDedupe: `unlock-${guild.id}-${canal.id}-${Date.now()}`,
    }).catch(() => {});
    return { ok: true, estadoRestaurado: estadoRestaurar, avisoEnviado };
  } catch (err) {
    console.error('❌ Unlock: falha ao destrancar canal:', err?.message ?? err);
    return { ok: false, erro: 'Não consegui destrancar esse canal. Verifique as permissões da Kurova e tente de novo.' };
  } finally {
    emAndamento.delete(chave);
  }
}

// Validações do /tempban (comando e clique de confirmação).
// alvoMember pode ser null (usuário fora do servidor: ban por ID,
// como no /ban; hierarquia/bannable só se aplicam a membros).
function validarTempban({ guild, executorUser, executorMember, alvoUser }) {
  if (!alvoUser) return 'Não encontrei esse usuário.';
  if (alvoUser.id === executorUser.id) return 'Você não pode banir a si mesmo.';
  if (alvoUser.bot) return 'Não é possível banir um bot com o /tempban.';
  if (alvoUser.id === guild.ownerId) return 'Não é possível banir o dono do servidor.';
  if (!guild.members?.me?.permissions?.has?.(PermissionFlagsBits.BanMembers)) {
    return 'A Kurova precisa da permissão Banir Membros para usar o /tempban.';
  }
  const alvoMember = guild.members?.cache?.get?.(alvoUser.id) ?? null;
  if (alvoMember) {
    if (alvoMember.bannable === false) {
      return 'Não é possível banir esse membro: o cargo dele está acima do cargo da Kurova ou ele é o dono do servidor.';
    }
    const posicaoExecutor = executorMember?.roles?.highest?.position;
    const posicaoAlvo = alvoMember.roles?.highest?.position;
    if (
      executorUser.id !== guild.ownerId
      && Number.isFinite(posicaoExecutor)
      && Number.isFinite(posicaoAlvo)
      && posicaoAlvo >= posicaoExecutor
    ) {
      return 'Não é possível banir esse membro: o cargo dele é igual ou superior ao seu.';
    }
  }
  return null;
}

async function aplicarTempban({
  guild, alvoUser, motivo, duracao, apagarSegundos, moderador, avatarUrl = null, agora = Date.now(),
}) {
  const chave = `tempban:${guild.id}:${alvoUser.id}`;
  if (emAndamento.has(chave)) return { ok: false, erro: 'Esse banimento já está sendo aplicado. Aguarde um instante.' };
  emAndamento.add(chave);
  try {
    const expiraEm = agora + duracao.ms;
    // DM antes do ban: depois de banido, o usuário pode não ter
    // servidor em comum com a Kurova para receber a mensagem.
    let dmEnviada = false;
    try {
      await alvoUser.send({
        components: [containerDmTempban({
          guildNome: guild.name,
          motivo,
          duracaoRotulo: duracao.rotulo,
          expiraEm,
          avatarUrl,
        })],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
      });
      dmEnviada = true;
    } catch {
      dmEnviada = false;
    }

    try {
      await guild.members.ban(alvoUser.id, {
        reason: `[Banimento temporário: ${duracao.rotulo}] ${motivo ?? 'Sem motivo'} — por ${moderador.username ?? moderador.id}`.slice(0, 512),
        deleteMessageSeconds: apagarSegundos,
      });
    } catch (err) {
      console.error('❌ Tempban: falha ao banir:', err?.message ?? err);
      return {
        ok: false,
        dmEnviada,
        erro: 'Não consegui banir esse usuário. Verifique a hierarquia de cargos e as permissões da Kurova.',
      };
    }

    store.registrarTempban({
      guildId: guild.id,
      userId: alvoUser.id,
      expiraEm,
      motivo: motivo ?? null,
      moderadorId: moderador.id,
    });
    registrarLog(guild, 'moderacao', 'banimento_temporario', {
      titulo: 'Banimento temporário',
      descricao: `<@${alvoUser.id}> foi banido temporariamente por <@${moderador.id}> e será desbanido automaticamente ao fim do prazo.`,
      responsavel: responsavelDe(moderador),
      afetado: responsavelDe(alvoUser),
      motivo,
      campos: [
        { nome: 'Duração', valor: duracao.rotulo, inline: true },
        { nome: 'Expira em', valor: `<t:${Math.floor(expiraEm / 1000)}:f>`, inline: true },
      ],
      chaveDedupe: `tempban-${guild.id}-${alvoUser.id}-${expiraEm}`,
    }).catch(() => {});
    return { ok: true, expiraEm, dmEnviada };
  } finally {
    emAndamento.delete(chave);
  }
}

module.exports = {
  TIPOS_CANAL_LOCK,
  limparMotivo,
  estadoSendEveryone,
  botManteriaAcesso,
  validarCanalLock,
  botTemPermissao,
  trancarCanal,
  destrancarCanal,
  validarTempban,
  aplicarTempban,
};
