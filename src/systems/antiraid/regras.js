// Regras do anti-raid (/antiraid).
// Decisões puras (avaliarEntrada/avaliarMencoes, com `agora`
// injetável para teste) + janela de entradas de 60s + registro de
// expulsos recentes em memória (para o autorole não dar cargo a
// quem acabou de ser expulso). Os aplicar* executam a decisão
// (kick/timeout + log) e são chamados pelos eventos.
//
// Salvaguardas: nunca agir em bots, dono do servidor,
// administradores/Gerenciar Servidor, nem em quem a Kurova não
// alcança (kickable/moderatable falsos → só loga e ignora).
// Nunca banir. Convites/links são do automod — aqui não duplica.
const { PermissionFlagsBits } = require('discord.js');
const { getAntiraid } = require('../../database/config');
const { registrarLog } = require('../logs/dispatcher');

const OPCOES_ANTIRAID = {
  idadeMinDias: [0, 1, 3, 7, 14, 30],
  maxEntradasMin: [0, 5, 10, 20, 30],
  mencoesMax: [0, 5, 10, 15],
  timeoutMin: [5, 10, 30, 60],
};

const JANELA_ENTRADAS_MS = 60_000;
const TTL_EXPULSO_MS = 60_000;
const DIA_MS = 86_400_000;

// guildId -> [timestamps das entradas sujeitas à regra]
const entradasPorGuild = new Map();
// `${guildId}:${userId}` -> timestamp da expulsão
const expulsosRecentes = new Map();

function ehIsento(member) {
  if (!member) return false;
  if (member.user?.bot) return true;
  if (member.guild?.ownerId && member.id === member.guild.ownerId) return true;
  const p = member.permissions;
  return !!p && (p.has(PermissionFlagsBits.Administrator) || p.has(PermissionFlagsBits.ManageGuild));
}

// Registra a entrada na janela de 60s e devolve quantas entradas
// (incluindo esta) caíram na janela.
function registrarEntrada(guildId, agora = Date.now()) {
  const recentes = (entradasPorGuild.get(guildId) ?? [])
    .filter((t) => agora - t < JANELA_ENTRADAS_MS);
  recentes.push(agora);
  entradasPorGuild.set(guildId, recentes);
  return recentes.length;
}

function marcarExpulso(guildId, userId, agora = Date.now()) {
  expulsosRecentes.set(`${guildId}:${userId}`, agora);
}

function desmarcarExpulso(guildId, userId) {
  expulsosRecentes.delete(`${guildId}:${userId}`);
}

function foiExpulsoRecentemente(guildId, userId, agora = Date.now()) {
  const chave = `${guildId}:${userId}`;
  const quando = expulsosRecentes.get(chave);
  if (quando == null) return false;
  if (agora - quando >= TTL_EXPULSO_MS) {
    expulsosRecentes.delete(chave);
    return false;
  }
  return true;
}

// Só para os testes: zera janela e registro em memória.
function limparEstadoAntiraid() {
  entradasPorGuild.clear();
  expulsosRecentes.clear();
}

// Decide a entrada de um membro. Devolve
// { acao: 'permitir' | 'kick' | 'ignorar', regra?, motivo?,
//   naoAlcancavel? }. 'ignorar' = a regra disparou, mas a Kurova
// não alcança o membro (kickable falso): só logar, sem expulsar.
// Isentos não contam na janela de entradas.
function avaliarEntrada(member, cfg, agora = Date.now()) {
  if (!cfg?.enabled) return { acao: 'permitir', motivo: 'desligado' };
  if (ehIsento(member)) return { acao: 'permitir', motivo: 'isento' };

  const entradas = cfg.maxEntradasMin > 0
    ? registrarEntrada(member.guild.id, agora)
    : 0;

  let disparo = null;
  if (cfg.idadeMinDias > 0) {
    const idadeMs = agora - (member.user?.createdTimestamp ?? agora);
    if (idadeMs < cfg.idadeMinDias * DIA_MS) {
      disparo = {
        regra: 'idade',
        motivo: `conta com menos de ${cfg.idadeMinDias} dia(s) de idade (mínimo do anti-raid)`,
      };
    }
  }
  if (!disparo && cfg.maxEntradasMin > 0 && entradas > cfg.maxEntradasMin) {
    disparo = {
      regra: 'entradas',
      motivo: `mais de ${cfg.maxEntradasMin} entradas em 1 minuto (limite do anti-raid)`,
    };
  }
  if (!disparo) return { acao: 'permitir' };
  if (member.kickable === false) return { acao: 'ignorar', naoAlcancavel: true, ...disparo };
  return { acao: 'kick', ...disparo };
}

// Decide uma mensagem quanto a menções em massa (usuários +
// cargos; @everyone/@here conta como estouro). Acima de
// mencoesMax → apaga + timeout. Devolve
// { acao: 'permitir' | 'timeout' | 'ignorar', ... }.
function avaliarMencoes(message, cfg) {
  if (!cfg?.enabled || !(cfg.mencoesMax > 0)) return { acao: 'permitir', motivo: 'desligado' };
  if (message.author?.bot || ehIsento(message.member)) return { acao: 'permitir', motivo: 'isento' };

  const total = (message.mentions?.users?.size ?? 0) + (message.mentions?.roles?.size ?? 0);
  const everyone = !!message.mentions?.everyone;
  if (!everyone && total <= cfg.mencoesMax) return { acao: 'permitir', total };

  const disparo = {
    regra: 'mencoes',
    total,
    everyone,
    timeoutMin: cfg.timeoutMin,
    motivo: everyone
      ? 'menção @everyone/@here em massa (anti-raid)'
      : `${total} menções numa mensagem (máximo do anti-raid: ${cfg.mencoesMax})`,
  };
  if (message.member?.moderatable === false) {
    return { acao: 'ignorar', naoAlcancavel: true, ...disparo };
  }
  return { acao: 'timeout', ...disparo };
}

function responsavelKurova(guild) {
  const eu = guild?.client?.user ?? guild?.members?.me?.user ?? null;
  return {
    id: eu?.id ?? null,
    nome: 'Kurova (anti-raid)',
    avatar: eu?.displayAvatarURL?.() ?? null,
  };
}

function afetado(member) {
  return {
    id: member.id,
    nome: member.user?.username ?? member.id,
    avatar: member.user?.displayAvatarURL?.() ?? null,
  };
}

// Avalia e, se for o caso, expulsa quem entrou. Marca o expulso
// ANTES do kick (o listener do autorole roda em paralelo e
// consulta o registro). Devolve a decisão + { expulso }.
async function aplicarAntiraidEntrada(member, agora = Date.now()) {
  const cfg = getAntiraid(member.guild.id);
  const decisao = avaliarEntrada(member, cfg, agora);

  if (decisao.acao === 'ignorar' && decisao.naoAlcancavel) {
    await registrarLog(member.guild, 'moderacao', 'expulsao', {
      titulo: `Anti-raid não conseguiu expulsar ${member.user.username}`,
      descricao: `**${member.user.tag ?? member.user.username}** disparou o anti-raid, mas a Kurova não alcança esse membro (cargo acima do dela ou sem permissão de expulsar). Nenhuma ação foi tomada.`,
      responsavel: responsavelKurova(member.guild),
      afetado: afetado(member),
      motivo: decisao.motivo,
      chaveDedupe: `antiraid-sem-alcance-${member.id}-${agora}`,
      cargosMembro: [...(member.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
    return { ...decisao, expulso: false };
  }
  if (decisao.acao !== 'kick') return { ...decisao, expulso: false };

  marcarExpulso(member.guild.id, member.id, agora);
  try {
    await member.kick(`Anti-raid da Kurova: ${decisao.motivo}`);
  } catch (err) {
    desmarcarExpulso(member.guild.id, member.id);
    console.error(`[antiraid] Não consegui expulsar ${member.id}:`, err.message);
    return { ...decisao, expulso: false };
  }
  // Mesma chave do guildMemberRemove: a expulsão não loga duas vezes.
  await registrarLog(member.guild, 'moderacao', 'expulsao', {
    titulo: `${member.user.username} foi expulso pelo anti-raid`,
    descricao: `**${member.user.tag ?? member.user.username}** foi expulso ao entrar no servidor pelo anti-raid.`,
    responsavel: responsavelKurova(member.guild),
    afetado: afetado(member),
    motivo: decisao.motivo,
    chaveDedupe: `kick-${member.id}`,
    cargosMembro: [...(member.roles?.cache?.keys?.() ?? [])],
  }).catch(() => {});
  return { ...decisao, expulso: true };
}

// Avalia menções em massa: apaga a mensagem e aplica timeout.
// Devolve a decisão + { apagou } — quem chama para o fluxo
// (sem AFK/XP) quando apagou.
async function aplicarAntiraidMencoes(message, agora = Date.now()) {
  const cfg = getAntiraid(message.guild.id);
  const decisao = avaliarMencoes(message, cfg);

  if (decisao.acao === 'ignorar' && decisao.naoAlcancavel) {
    await registrarLog(message.guild, 'moderacao', 'timeout_aplicado', {
      titulo: `Anti-raid não conseguiu punir ${message.author.username}`,
      descricao: `**${message.author.tag ?? message.author.username}** disparou o anti-raid de menções, mas a Kurova não alcança esse membro (cargo acima do dela ou sem permissão de timeout). Nenhuma ação foi tomada.`,
      responsavel: responsavelKurova(message.guild),
      afetado: afetado(message.member ?? { id: message.author.id, user: message.author }),
      motivo: decisao.motivo,
      canalId: message.channelId ?? null,
      chaveDedupe: `antiraid-sem-alcance-${message.author.id}-${agora}`,
      cargosMembro: [...(message.member?.roles?.cache?.keys?.() ?? [])],
    }).catch(() => {});
    return { ...decisao, apagou: false };
  }
  if (decisao.acao !== 'timeout') return { ...decisao, apagou: false };

  await message.delete().catch(() => {});
  let timeoutAplicado = false;
  if (message.member?.timeout) {
    try {
      await message.member.timeout(
        decisao.timeoutMin * 60_000,
        `Anti-raid da Kurova: ${decisao.motivo}`,
      );
      timeoutAplicado = true;
    } catch (err) {
      console.error(`[antiraid] Não consegui aplicar timeout em ${message.author.id}:`, err.message);
    }
  }
  await registrarLog(message.guild, 'moderacao', 'timeout_aplicado', {
    titulo: `${message.author.username} recebeu timeout pelo anti-raid`,
    descricao: `**${message.author.tag ?? message.author.username}** teve a mensagem apagada e recebeu timeout de **${decisao.timeoutMin} minuto(s)** por menções em massa.`,
    responsavel: responsavelKurova(message.guild),
    afetado: afetado(message.member ?? { id: message.author.id, user: message.author }),
    motivo: decisao.motivo,
    canalId: message.channelId ?? null,
    chaveDedupe: `antiraid-timeout-${message.id ?? message.author.id}-${agora}`,
    cargosMembro: [...(message.member?.roles?.cache?.keys?.() ?? [])],
  }).catch(() => {});
  return { ...decisao, apagou: true, timeoutAplicado };
}

module.exports = {
  OPCOES_ANTIRAID,
  JANELA_ENTRADAS_MS,
  TTL_EXPULSO_MS,
  ehIsento,
  registrarEntrada,
  marcarExpulso,
  desmarcarExpulso,
  foiExpulsoRecentemente,
  limparEstadoAntiraid,
  avaliarEntrada,
  avaliarMencoes,
  aplicarAntiraidEntrada,
  aplicarAntiraidMencoes,
};
