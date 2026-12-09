// Regras do trabalho: nível, cooldown, recompensa e pagamento.
// - Nível: consultado direto no banco de XP por servidor (levels.js).
// - Cooldown: COMPARTILHADO (1h) entre todas as profissões neste
//   servidor — um trabalho por hora por servidor.
// - Pagamento: idempotente pelo interactionId — se a mesma interação
//   for processada duas vezes, a segunda não paga de novo. O histórico
//   (últimos 50 trabalhos) guarda profissão, recompensa e interactionId.
// - Moedas são globais por usuário (economia.js); profissão, cooldown
//   e histórico são POR SERVIDOR (jobs.json).
const { addMoedas, getCarteira, tempoRestante } = require('../../../database/economy');
const { getPerfil } = require('../../../database/levels');
const store = require('../store');
const { configEfetiva, getProfissao } = require('../professions');

const COOLDOWN_PADRAO_SEGUNDOS = 3600;

function getProfissaoDoUsuario(guildId, userId) {
  return store.getRegistro(guildId, userId)?.profissao ?? 'organizador';
}

// Troca de profissão. Só permite se o nível do usuário alcançar o
// mínimo. Devolve { ok } ou { ok: false, faltam, nivel, nivelMin }.
function escolherProfissao(guildId, userId, profissaoId) {
  const cfg = configEfetiva(guildId, profissaoId);
  if (!cfg) return { ok: false, motivo: 'profissao-invalida' };
  const nivel = getPerfil(guildId, userId).nivel;
  if (nivel < cfg.nivelMin) {
    return { ok: false, motivo: 'nivel', faltam: cfg.nivelMin - nivel, nivel, nivelMin: cfg.nivelMin, profissao: cfg };
  }
  const registro = store.getRegistroOuNovo(guildId, userId);
  registro.profissao = profissaoId;
  store.saveRegistro(guildId, userId, registro);
  return { ok: true, profissao: cfg };
}

// Verifica se pode trabalhar: nível + cooldown. Devolve
// { pode, motivo ('nivel' | 'cooldown' | null), ... }.
function podeTrabalhar(guildId, userId, agora = Date.now()) {
  const profissaoId = getProfissaoDoUsuario(guildId, userId);
  const cfg = configEfetiva(guildId, profissaoId);
  const nivel = getPerfil(guildId, userId).nivel;
  if (nivel < cfg.nivelMin) {
    return { pode: false, motivo: 'nivel', faltam: cfg.nivelMin - nivel, nivel, nivelMin: cfg.nivelMin, profissao: cfg };
  }
  const registro = store.getRegistro(guildId, userId);
  const ultimo = registro?.ultimoTrabalho ?? 0;
  const faltaMs = cfg.cooldownSegundos * 1000 - (agora - ultimo);
  if (faltaMs > 0) {
    return { pode: false, motivo: 'cooldown', faltaMs, profissao: cfg };
  }
  return { pode: true, motivo: null, profissao: cfg, nivel };
}

function recompensaAleatoria(cfg) {
  return Math.floor(Math.random() * (cfg.recompensaMax - cfg.recompensaMin + 1)) + cfg.recompensaMin;
}

function cenarioAleatorio(cfg) {
  const cenarios = cfg.cenarios?.length ? cfg.cenarios : getProfissao(cfg.id)?.cenarios ?? [];
  if (cenarios.length === 0) return 'trabalhou duro';
  return cenarios[Math.floor(Math.random() * cenarios.length)];
}

// Paga o trabalho: soma as moedas, marca o cooldown, registra no
// histórico. Se o interactionId já estiver no histórico, NÃO paga de
// novo — devolve o registro anterior ({ duplicado: true }).
function pagarTrabalho({ guildId, userId, profissaoId, recompensa, interactionId, agora = Date.now() }) {
  const registro = store.getRegistroOuNovo(guildId, userId);
  const anterior = registro.historico.find((h) => h.interactionId === interactionId);
  if (anterior) {
    return { duplicado: true, recompensa: anterior.recompensa, saldoDepois: getCarteira(userId).moedas };
  }
  const cfg = configEfetiva(guildId, profissaoId);
  const saldoAntes = getCarteira(userId).moedas;
  const saldoDepois = addMoedas(userId, recompensa);
  registro.ultimoTrabalho = agora;
  registro.historico.push({ ts: agora, profissao: profissaoId, recompensa, interactionId });
  if (registro.historico.length > store.MAX_HISTORICO) {
    registro.historico = registro.historico.slice(-store.MAX_HISTORICO);
  }
  store.saveRegistro(guildId, userId, registro);
  return { duplicado: false, recompensa, saldoAntes, saldoDepois, cooldownSegundos: cfg.cooldownSegundos };
}

module.exports = {
  COOLDOWN_PADRAO_SEGUNDOS,
  getProfissaoDoUsuario,
  escolherProfissao,
  podeTrabalhar,
  recompensaAleatoria,
  cenarioAleatorio,
  pagarTrabalho,
  tempoRestante,
};
