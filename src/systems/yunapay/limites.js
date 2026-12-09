// Limites do Yuna Pay POR SERVIDOR (yunapay-config.json).
// Padrões: mínimo 1, máximo 100000, sem limite diário, sem máximo de
// transferências por dia, taxa desativada (0).
// - limiteDiario e maxTransferenciasDia: 0 = sem limite.
// - taxa: fração do valor (0 = desativada; 0.05 = 5%). A taxa é cobrada
//   do remetente POR CIMA do valor, não é creditada a ninguém e NUNCA
//   é oculta: o painel de confirmação sempre mostra a taxa e o total.
// Não há comando de configuração neste módulo — os limites são lidos e
// escritos aqui; o subcomando /configurar yunapay (a criar) usa
// getLimites/setLimites.
const { read, write } = require('../../database/db');

const ARQUIVO_CONFIG = 'yunapay-config.json';

const PADRAO = {
  minimo: 1,
  maximo: 100000,
  limiteDiario: 0,
  maxTransferenciasDia: 0,
  taxa: 0,
};

const TAXA_MAXIMA = 0.5; // 50% — teto de segurança contra erro de digitação

function getLimites(guildId) {
  const all = read(ARQUIVO_CONFIG);
  return { ...PADRAO, ...(all[guildId] ?? {}) };
}

// Valida e salva os limites deste servidor. Devolve { ok, limites } ou
// { ok: false, motivo }.
function setLimites(guildId, patch) {
  const atual = getLimites(guildId);
  const novo = { ...atual, ...patch };
  if (!Number.isInteger(novo.minimo) || novo.minimo < 1) {
    return { ok: false, motivo: 'minimo-invalido' };
  }
  if (!Number.isInteger(novo.maximo) || novo.maximo < novo.minimo) {
    return { ok: false, motivo: 'maximo-invalido' };
  }
  if (!Number.isInteger(novo.limiteDiario) || novo.limiteDiario < 0) {
    return { ok: false, motivo: 'limite-diario-invalido' };
  }
  if (!Number.isInteger(novo.maxTransferenciasDia) || novo.maxTransferenciasDia < 0) {
    return { ok: false, motivo: 'max-dia-invalido' };
  }
  if (typeof novo.taxa !== 'number' || novo.taxa < 0 || novo.taxa > TAXA_MAXIMA) {
    return { ok: false, motivo: 'taxa-invalida' };
  }
  const all = read(ARQUIVO_CONFIG);
  all[guildId] = novo;
  write(ARQUIVO_CONFIG, all);
  return { ok: true, limites: novo };
}

// Taxa em moedas (arredondada para baixo). Taxa 0 = sem taxa.
function calcularTaxa(valor, taxa) {
  if (!taxa || taxa <= 0) return 0;
  return Math.floor(valor * taxa);
}

module.exports = { ARQUIVO_CONFIG, PADRAO, TAXA_MAXIMA, getLimites, setLimites, calcularTaxa };
