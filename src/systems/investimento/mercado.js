// Bolsa fictícia da Kurova: ativo único, as cotas da Kurova.
// O preço é determinístico por hora: passeio aleatório em log-preço
// com choque vindo de um hash da hora (sem guardar preços em disco —
// o histórico sai da mesma função) e reversão à média em torno de
// 100 moedas. Clamp final entre 5 e 2.000.
//
// Passo horário: x' = x + REVERSAO * (ln(100) - x) + choque,
// choque uniforme em [-VOLATILIDADE, +VOLATILIDADE] (log). Com
// VOLATILIDADE 0,05 o choque máximo é de ~±5%/h (desvio ~2,9%/h) e
// a reversão de 1,5%/h mantém a cotação tipicamente entre ~85 e
// ~120, com excursões ocasionais bem acima/abaixo disso.
//
// O passeio começa numa âncora fixa (2020-01-01 UTC, preço 100) e
// avança hora a hora com cache em memória: a primeira chamada
// preenche o cache desde a âncora (dezenas de milhares de passos de
// hash inteiro, milissegundos) e as seguintes são O(1) por hora nova.
const HORA_MS = 60 * 60 * 1000;
const PRECO_BASE = 100;
const PRECO_MIN = 5;
const PRECO_MAX = 2000;
const VOLATILIDADE = 0.05;
const REVERSAO = 0.015;
const HORA_ANCORA = Math.floor(Date.UTC(2020, 0, 1) / HORA_MS);
const LOG_BASE = Math.log(PRECO_BASE);

// Cache hora -> log-preço (sem clamp; o clamp é só na exibição/venda).
const cache = new Map([[HORA_ANCORA, LOG_BASE]]);
let ultimaHoraCache = HORA_ANCORA;

// Hash inteiro da hora -> [0, 1). Mistura tipo splitmix/murmur com
// semente própria para a série não coincidir com outros usos.
function hashHora(hora) {
  let h = (hora ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}

function horaDe(agora) {
  const ms = agora instanceof Date ? agora.getTime() : Number(agora ?? Date.now());
  return Math.floor((Number.isFinite(ms) ? ms : Date.now()) / HORA_MS);
}

function logPrecoNaHora(hora) {
  // Antes da âncora (só em teste com data antiga): preço base.
  if (hora <= HORA_ANCORA) return LOG_BASE;
  const emCache = cache.get(hora);
  if (emCache !== undefined) return emCache;
  let x = cache.get(ultimaHoraCache);
  for (let h = ultimaHoraCache; h < hora; h += 1) {
    const choque = (hashHora(h) * 2 - 1) * VOLATILIDADE;
    x += REVERSAO * (LOG_BASE - x) + choque;
    cache.set(h + 1, x);
  }
  ultimaHoraCache = hora;
  return x;
}

function arredondar2(valor) {
  return Math.round(valor * 100) / 100;
}

// Preço da cota na hora de `agora` (ms, Date ou omitido = agora).
function precoEm(agora = Date.now()) {
  const bruto = Math.exp(logPrecoNaHora(horaDe(agora)));
  return arredondar2(Math.min(PRECO_MAX, Math.max(PRECO_MIN, bruto)));
}

// Últimas `horas` cotações (padrão 24), da mais antiga para a atual,
// uma por hora, terminando na hora de `agora`.
function historico(agora = Date.now(), horas = 24) {
  const horaAtual = horaDe(agora);
  const total = Math.max(1, Math.floor(horas) || 24);
  const precos = [];
  for (let h = horaAtual - total + 1; h <= horaAtual; h += 1) {
    precos.push(precoEm(h * HORA_MS));
  }
  return precos;
}

// Variação percentual contra 24h atrás (ex.: 3.2 = +3,2%).
function variacao24h(agora = Date.now()) {
  const atual = precoEm(agora);
  const ontem = precoEm((horaDe(agora) - 24) * HORA_MS);
  if (!ontem) return 0;
  return ((atual / ontem) - 1) * 100;
}

const BLOCOS_SPARKLINE = '▁▂▃▄▅▆▇█';

// Sparkline de texto das últimas 24h (ou de uma lista de preços).
function sparkline(agoraOuPrecos = Date.now()) {
  const precos = Array.isArray(agoraOuPrecos) ? agoraOuPrecos : historico(agoraOuPrecos, 24);
  if (precos.length === 0) return '';
  const min = Math.min(...precos);
  const max = Math.max(...precos);
  if (max === min) return BLOCOS_SPARKLINE[3].repeat(precos.length);
  return precos
    .map((p) => BLOCOS_SPARKLINE[Math.round(((p - min) / (max - min)) * (BLOCOS_SPARKLINE.length - 1))])
    .join('');
}

module.exports = {
  HORA_MS,
  PRECO_BASE,
  PRECO_MIN,
  PRECO_MAX,
  VOLATILIDADE,
  REVERSAO,
  precoEm,
  historico,
  variacao24h,
  sparkline,
};
