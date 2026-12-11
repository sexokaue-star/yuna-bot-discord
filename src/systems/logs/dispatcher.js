// Sistema de LOGS — dispatcher (o coração do sistema).
// registrarLog(guild, {...}) é chamado por TODOS os eventos do bot.
// Ele decide se o log vai (categoria/evento ativos, canal configurado,
// sem ignorados), grava no histórico e envia pela fila (rate limit).
// Nunca joga erro para fora: falha vira aviso registrado, nunca crash.
// Nunca loga DM: sem guild, não faz nada.
const { ChannelType, PermissionFlagsBits } = require('discord.js');
const store = require('./store');
const { montarEmbedLog } = require('./format');
const fila = require('./queue');

const DEDUPE_JANELA_MS = 5000;
const vistos = new Map(); // chave -> timestamp

function chaveDedupe(guildId, categoria, evento, chave) {
  return `${guildId}:${categoria}:${evento}:${chave ?? ''}`;
}

function jaVisto(guildId, categoria, evento, chave) {
  if (!chave) return false;
  const k = chaveDedupe(guildId, categoria, evento, chave);
  const agora = Date.now();
  const ultimo = vistos.get(k);
  if (ultimo && agora - ultimo < DEDUPE_JANELA_MS) return true;
  vistos.set(k, agora);
  // Limpa entradas velhas para não crescer sem fim.
  if (vistos.size > 5000) {
    for (const [kk, t] of vistos) if (agora - t > DEDUPE_JANELA_MS) vistos.delete(kk);
  }
  return false;
}

// Identifica o responsável via Audit Log quando possível. Sem a
// permissão View Audit Log, devolve null e NÃO quebra.
async function buscarResponsavel(guild, tipoAudit, alvoId) {
  try {
    const eu = guild.members.me;
    if (!eu?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
    const logs = await guild.fetchAuditLogs({ type: tipoAudit, limit: 5 });
    const agora = Date.now();
    for (const entry of logs.entries.values()) {
      if (alvoId && entry.target?.id !== alvoId) continue;
      if (agora - entry.createdTimestamp > 15000) continue;
      return {
        id: entry.executor?.id ?? null,
        nome: entry.executor?.tag ?? entry.executor?.username ?? null,
        avatar: entry.executor?.displayAvatarURL?.() ?? null,
        motivo: entry.reason ?? null,
      };
    }
    return null;
  } catch {
    return null;
  }
}

// Checa se o bot consegue logar num canal: enviar mensagens + (se
// quiser audit log) ver o audit log. Devolve o que falta, para avisar.
function verificarPermissoes(guild, canalId) {
  const faltando = [];
  const canal = canalId ? guild.channels.cache.get(canalId) ?? null : null;
  if (!canal || !canal.isTextBased()) {
    faltando.push('canal de log não configurado ou inválido');
    return { ok: false, canal: null, podeEnviar: false, temAuditLog: false, faltando };
  }
  const eu = guild.members.me;
  const perms = canal.permissionsFor(eu);
  const podeEnviar = !!perms?.has(PermissionFlagsBits.SendMessages)
    && !!perms?.has(PermissionFlagsBits.ViewChannel)
    && !!perms?.has(PermissionFlagsBits.EmbedLinks);
  if (!perms?.has(PermissionFlagsBits.ViewChannel)) faltando.push('ver o canal');
  if (!perms?.has(PermissionFlagsBits.SendMessages)) faltando.push('enviar mensagens no canal');
  if (!perms?.has(PermissionFlagsBits.EmbedLinks)) faltando.push('enviar embeds no canal');
  const temAuditLog = !!eu?.permissions.has(PermissionFlagsBits.ViewAuditLog);
  if (!temAuditLog) faltando.push('ver o registro de auditoria (responsáveis não serão identificados)');
  return { ok: podeEnviar, canal, podeEnviar, temAuditLog, faltando };
}

// Cria o canal de log da categoria: só a moderação vê.
// @everyone sem acesso; cargos com Gerenciar Mensagens / Banir /
// Expulsar / Gerenciar Servidor ganham acesso.
async function criarCanalLog(guild, categoria) {
  const nome = `logs-${categoria}`;
  const overwrites = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
  ];
  for (const cargo of guild.roles.cache.values()) {
    if (cargo.managed || cargo.id === guild.roles.everyone.id) continue;
    if (
      cargo.permissions.has(PermissionFlagsBits.ManageMessages)
      || cargo.permissions.has(PermissionFlagsBits.BanMembers)
      || cargo.permissions.has(PermissionFlagsBits.KickMembers)
      || cargo.permissions.has(PermissionFlagsBits.ManageGuild)
      || cargo.permissions.has(PermissionFlagsBits.Administrator)
    ) {
      overwrites.push({ id: cargo.id, allow: [PermissionFlagsBits.ViewChannel] });
    }
  }
  const eu = guild.members.me;
  if (eu) overwrites.push({ id: eu.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks] });
  const canal = await guild.channels.create({
    name: nome,
    type: ChannelType.GuildText,
    topic: `Logs de ${store.CATEGORIAS[categoria]?.nome ?? categoria} da Kurova`,
    permissionOverwrites: overwrites,
    reason: `Canal de logs (${categoria}) criado pela Kurova`,
  });
  return canal;
}

function deveIgnorar(config, dados) {
  // Ignorar cargos: o membro afetado ou o responsável tem o cargo.
  const cargosIgnorados = new Set(config.ignorarCargos ?? []);
  if (cargosIgnorados.size > 0) {
    const cargos = dados.cargosMembro ?? [];
    if (cargos.some((id) => cargosIgnorados.has(id))) return true;
  }
  // Ignorar canais: o evento aconteceu num canal ignorado.
  const canaisIgnorados = new Set(config.ignorarCanais ?? []);
  if (canaisIgnorados.size > 0 && dados.canalId && canaisIgnorados.has(dados.canalId)) return true;
  return false;
}

// Registra um log. dados: { titulo, descricao, responsavel, afetado,
// canalId, canalNome, motivo, eventoId, em, campos, chaveDedupe,
// cargosMembro }. Devolve { ok, motivo?, enviado? }.
async function registrarLog(guild, categoria, evento, dados = {}) {
  try {
    if (!guild || !guild.id) return { ok: false, motivo: 'sem-guild' };
    if (!store.CATEGORIAS[categoria] || !(evento in store.CATEGORIAS[categoria].eventos)) {
      return { ok: false, motivo: 'evento-desconhecido' };
    }
    // Dedupe antes de tudo (chave de evento + janela de tempo).
    if (dados.chaveDedupe && jaVisto(guild.id, categoria, evento, dados.chaveDedupe)) {
      return { ok: false, motivo: 'duplicado' };
    }
    const config = store.getConfig(guild.id);
    const cat = config.categorias[categoria];
    const em = dados.em ?? Date.now();
    const eventoId = dados.eventoId ?? `${categoria}-${evento}-${em.toString(36)}`;

    // Histórico sempre registra (mesmo com a categoria desligada? não:
    // desligado = o servidor não quer esse log — não registra nem envia).
    if (!cat.ativo || !cat.eventos[evento]) return { ok: false, motivo: 'desligado' };
    if (deveIgnorar(config, dados)) return { ok: false, motivo: 'ignorado' };

    store.adicionarHistorico(guild.id, {
      id: eventoId,
      categoria,
      evento,
      titulo: dados.titulo,
      descricao: dados.descricao,
      responsavelId: dados.responsavel?.id ?? null,
      responsavelNome: dados.responsavel?.nome ?? null,
      afetadoId: dados.afetado?.id ?? null,
      afetadoNome: dados.afetado?.nome ?? null,
      canalId: dados.canalId ?? null,
      motivo: dados.motivo ?? null,
      em,
    });

    if (!cat.canalId) return { ok: false, motivo: 'sem-canal' };
    const perm = verificarPermissoes(guild, cat.canalId);
    if (!perm.podeEnviar) {
      fila.registrarFalha(guild.id, `Sem permissão no canal de logs (${categoria}): ${perm.faltando.join(', ')}`);
      return { ok: false, motivo: 'sem-permissao', faltando: perm.faltando };
    }
    const embed = montarEmbedLog(categoria, evento, { ...dados, eventoId, em }, cat.cor, cat.formato);
    const canal = perm.canal;
    const res = await fila.enfileirar(canal.id, () => canal.send({ embeds: [embed] }));
    if (!res.ok) {
      fila.registrarFalha(guild.id, `Falha ao enviar log (${categoria}/${evento}): ${res.erro?.message ?? 'erro desconhecido'}`);
      return { ok: false, motivo: 'falha-envio' };
    }
    return { ok: true, enviado: true };
  } catch (err) {
    try { fila.registrarFalha(guild?.id, `Erro no dispatcher: ${err.message}`); } catch {}
    return { ok: false, motivo: 'erro', erro: err.message };
  }
}

// Log de teste: envia um registro de exemplo no canal da categoria
// (ou de todas as categorias ativas, quando sem filtro).
async function registrarLogTeste(guild, categoria = null) {
  const config = store.getConfig(guild.id);
  const cats = categoria ? [categoria] : Object.keys(store.CATEGORIAS);
  const resultados = [];
  for (const catId of cats) {
    if (!store.CATEGORIAS[catId]) { resultados.push({ categoria: catId, ok: false, motivo: 'categoria-desconhecida' }); continue; }
    const cat = config.categorias[catId];
    if (!cat.ativo) { resultados.push({ categoria: catId, ok: false, motivo: 'desligado' }); continue; }
    if (!cat.canalId) { resultados.push({ categoria: catId, ok: false, motivo: 'sem-canal' }); continue; }
    const r = await registrarLog(guild, catId, Object.keys(store.CATEGORIAS[catId].eventos)[0], {
      titulo: 'Teste de logs',
      descricao: `Este é um log de teste da categoria **${store.CATEGORIAS[catId].nome}**. Se você está vendo isso, os logs dessa categoria estão funcionando.`,
      responsavel: { id: guild.client?.user?.id ?? null, nome: 'Kurova (teste)', avatar: guild.client?.user?.displayAvatarURL?.() ?? null },
      afetado: null,
      eventoId: `teste-${catId}-${Date.now().toString(36)}`,
      chaveDedupe: `teste-${catId}-${Date.now()}`,
    });
    resultados.push({ categoria: catId, ...r });
  }
  return resultados;
}

module.exports = {
  registrarLog,
  registrarLogTeste,
  buscarResponsavel,
  verificarPermissoes,
  criarCanalLog,
  jaVisto,
  DEDUPE_JANELA_MS,
};
