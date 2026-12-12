// Persistência da moderação nova (/lock, /unlock, /tempban) em
// src/data/moderacao.json via database/db.js (o coordenador registra
// moderacao.json na persistência/GitHub).
//
// moderacao.json: {
//   locks: { guildId: { channelId: {
//     estadoAnterior: true|false|null, // SendMessages do @everyone
//                                      // antes do lock (allow/deny/neutro)
//     porId, timestamp,
//   } } },
//   tempbans: [ { guildId, userId, expiraEm, motivo, moderadorId } ],
// }
//
// Também guarda as pendências dos painéis de confirmação (memória,
// TTL de 5 min): o motivo e as escolhas dos selects não cabem com
// segurança no customId, que carrega só token + executor. Confirmar
// consome a pendência antes de agir — clique duplo não repete a ação.
const crypto = require('node:crypto');
const { read, write } = require('../../database/db');

const ARQUIVO = 'moderacao.json';
const PENDENCIA_TTL_MS = 5 * 60 * 1000;
const INTERVALO_TEMPBANS_MS = 60 * 1000;

// Durações do /tempban (select) e janelas de apagar mensagens
// recentes (deleteMessageSeconds do ban; máximo do Discord: 7 dias).
const DURACOES_TEMPBAN = [
  { valor: '1h', rotulo: '1 hora', ms: 60 * 60 * 1000 },
  { valor: '6h', rotulo: '6 horas', ms: 6 * 60 * 60 * 1000 },
  { valor: '12h', rotulo: '12 horas', ms: 12 * 60 * 60 * 1000 },
  { valor: '1d', rotulo: '1 dia', ms: 24 * 60 * 60 * 1000 },
  { valor: '3d', rotulo: '3 dias', ms: 3 * 24 * 60 * 60 * 1000 },
  { valor: '7d', rotulo: '7 dias', ms: 7 * 24 * 60 * 60 * 1000 },
  { valor: '30d', rotulo: '30 dias', ms: 30 * 24 * 60 * 60 * 1000 },
];
const DURACAO_PADRAO = '1d';

const APAGAR_MENSAGENS = [
  { valor: '0', rotulo: 'Não apagar', segundos: 0 },
  { valor: '1h', rotulo: 'Última 1 hora', segundos: 60 * 60 },
  { valor: '6h', rotulo: 'Últimas 6 horas', segundos: 6 * 60 * 60 },
  { valor: '12h', rotulo: 'Últimas 12 horas', segundos: 12 * 60 * 60 },
  { valor: '1d', rotulo: 'Último 1 dia', segundos: 24 * 60 * 60 },
  { valor: '3d', rotulo: 'Últimos 3 dias', segundos: 3 * 24 * 60 * 60 },
  { valor: '7d', rotulo: 'Últimos 7 dias', segundos: 7 * 24 * 60 * 60 },
];
const APAGAR_PADRAO = '0';

function duracaoPorValor(valor) {
  return DURACOES_TEMPBAN.find((d) => d.valor === valor) ?? null;
}

function apagarPorValor(valor) {
  return APAGAR_MENSAGENS.find((a) => a.valor === valor) ?? null;
}

function normalizar(dados) {
  const base = dados && typeof dados === 'object' ? dados : {};
  if (!base.locks || typeof base.locks !== 'object' || Array.isArray(base.locks)) base.locks = {};
  if (!Array.isArray(base.tempbans)) base.tempbans = [];
  return base;
}

function getDados() {
  return normalizar(read(ARQUIVO));
}

function saveDados(dados) {
  write(ARQUIVO, normalizar(dados));
  return dados;
}

// ---------- Locks ----------

function getLock(guildId, channelId) {
  return getDados().locks[guildId]?.[channelId] ?? null;
}

function registrarLock(guildId, channelId, registro) {
  const dados = getDados();
  if (!dados.locks[guildId]) dados.locks[guildId] = {};
  dados.locks[guildId][channelId] = registro;
  saveDados(dados);
  return registro;
}

function removerLock(guildId, channelId) {
  const dados = getDados();
  const registro = dados.locks[guildId]?.[channelId] ?? null;
  if (registro) {
    delete dados.locks[guildId][channelId];
    if (Object.keys(dados.locks[guildId]).length === 0) delete dados.locks[guildId];
    saveDados(dados);
  }
  return registro;
}

// ---------- Tempbans ----------

function getTempban(guildId, userId) {
  return getDados().tempbans.find((t) => t.guildId === guildId && t.userId === userId) ?? null;
}

// Um tempban ativo por usuário/servidor: reaplicar atualiza a
// expiração (e motivo/moderador) em vez de duplicar o registro.
function registrarTempban(registro) {
  const dados = getDados();
  const existente = dados.tempbans.find(
    (t) => t.guildId === registro.guildId && t.userId === registro.userId,
  );
  if (existente) Object.assign(existente, registro);
  else dados.tempbans.push(registro);
  saveDados(dados);
  return existente ?? registro;
}

function removerTempban(guildId, userId) {
  const dados = getDados();
  const antes = dados.tempbans.length;
  dados.tempbans = dados.tempbans.filter((t) => !(t.guildId === guildId && t.userId === userId));
  if (dados.tempbans.length !== antes) saveDados(dados);
  return dados.tempbans.length !== antes;
}

// Desbane quem venceu e remove do store. Testável: relê o arquivo a
// cada chamada (restart = nova leitura). Erro "não está banido"
// (10026) também remove; outros erros mantêm o registro para a
// próxima checagem tentar de novo.
async function verificarTempbans(client, agora = Date.now()) {
  const dados = getDados();
  const resultado = { verificados: 0, desbanidos: 0, mantidos: 0, falhas: 0 };
  if (dados.tempbans.length === 0) return resultado;

  const restantes = [];
  for (const tempban of dados.tempbans) {
    if (!tempban || tempban.expiraEm > agora) {
      restantes.push(tempban);
      resultado.mantidos += 1;
      continue;
    }
    resultado.verificados += 1;
    let guild = client?.guilds?.cache?.get?.(tempban.guildId) ?? null;
    if (!guild && client?.guilds?.fetch) {
      guild = await client.guilds.fetch(tempban.guildId).catch(() => null);
    }
    if (!guild) {
      // Servidor indisponível agora: mantém e tenta na próxima volta.
      restantes.push(tempban);
      resultado.falhas += 1;
      continue;
    }
    try {
      await guild.members.unban(tempban.userId, 'Banimento temporário expirado — Kurova');
      resultado.desbanidos += 1;
    } catch (err) {
      if (err?.code === 10026) {
        // Não estava mais banido: o registro cumpriu o papel.
        resultado.desbanidos += 1;
      } else {
        restantes.push(tempban);
        resultado.falhas += 1;
        console.error(`❌ Tempban: não consegui desbanir ${tempban.userId} em ${tempban.guildId}:`, err?.message ?? err);
      }
    }
  }
  if (restantes.length !== dados.tempbans.length) {
    dados.tempbans = restantes;
    saveDados(dados);
  }
  return resultado;
}

let intervaloTempbans = null;

// Checagem imediata no boot + intervalo leve de 60s (unref: não
// segura o processo). O coordenador chama no ready/index, depois do
// login e da restauração dos dados. Chamar de novo não duplica.
function iniciarTempbans(client) {
  verificarTempbans(client).catch((err) => {
    console.error('❌ Tempban: falha na checagem inicial:', err?.message ?? err);
  });
  if (intervaloTempbans) return intervaloTempbans;
  intervaloTempbans = setInterval(() => {
    verificarTempbans(client).catch((err) => {
      console.error('❌ Tempban: falha na checagem periódica:', err?.message ?? err);
    });
  }, INTERVALO_TEMPBANS_MS);
  intervaloTempbans.unref?.();
  return intervaloTempbans;
}

// ---------- Pendências dos painéis (memória) ----------

const pendencias = new Map(); // token -> { tipo, executorId, guildId, criadoEm, ... }

function limparPendenciasVencidas(agora = Date.now()) {
  for (const [token, p] of pendencias) {
    if (agora - p.criadoEm > PENDENCIA_TTL_MS) pendencias.delete(token);
  }
}

function criarPendencia(dados, agora = Date.now()) {
  limparPendenciasVencidas(agora);
  const token = crypto.randomBytes(6).toString('hex');
  pendencias.set(token, { ...dados, criadoEm: agora });
  return token;
}

function getPendencia(token, agora = Date.now()) {
  const p = pendencias.get(token) ?? null;
  if (!p) return null;
  if (agora - p.criadoEm > PENDENCIA_TTL_MS) {
    pendencias.delete(token);
    return null;
  }
  return p;
}

// Consome (apaga e devolve): confirmar/cancelar só acontece uma vez.
function consumirPendencia(token, agora = Date.now()) {
  const p = getPendencia(token, agora);
  if (p) pendencias.delete(token);
  return p;
}

module.exports = {
  ARQUIVO,
  PENDENCIA_TTL_MS,
  INTERVALO_TEMPBANS_MS,
  DURACOES_TEMPBAN,
  DURACAO_PADRAO,
  APAGAR_MENSAGENS,
  APAGAR_PADRAO,
  duracaoPorValor,
  apagarPorValor,
  getDados,
  saveDados,
  getLock,
  registrarLock,
  removerLock,
  getTempban,
  registrarTempban,
  removerTempban,
  verificarTempbans,
  iniciarTempbans,
  criarPendencia,
  getPendencia,
  consumirPendencia,
};
