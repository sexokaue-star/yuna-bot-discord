// Missões diárias: 3 missões por usuário por dia, sorteadas de
// forma determinística (seed userId + dia em America/Recife) de um
// pool fixo. O progresso é automático: o hook pós-comando em
// events/interactionCreate.js chama registrarProgressoComando quando
// o comando correspondente executa sem erro; alimentar o pet é
// botão (btn_pet_alimentar) e entra por registrarProgressoAcao via
// events/missoesInteractions.js. Recompensa resgatada no /missoes:
// moedas na carteira + XP no servidor onde resgatou (database/
// levels.js; XP desligado no servidor = ganho 0, sem mentir).
// Fica em missoes.json via database/db.js (backup: o coordenador
// registra o arquivo na persistência).
//
// missoes.json: { userId: { dia: 'AAAA-MM-DD',
//   missoes: [{ id, progresso, resgatada }] } }
// Só o dia atual é guardado: dia novo (America/Recife) = sorteio
// novo com progresso zerado, sem cron.
const crypto = require('node:crypto');
const { read, write } = require('../../database/db');
const { addMoedas } = require('../../database/economy');
const { addXpQuantidade } = require('../../database/levels');

const ARQUIVO = 'missoes.json';
const MISSOES_POR_DIA = 3;

// Pool fixo. comando = slash command que conta progresso (null =
// ação por botão, ver acao). emoji é chave existente de
// utils/emojis.js. Recompensa conforme a dificuldade/custo:
// daily é grátis e fácil (150); caixa custa moedas e investir
// exige saldo, por isso pagam mais (350/400).
const POOL = [
  { id: 'trabalhar', comando: 'trabalhar', rotulo: 'Trabalhar 2 vezes', meta: 2, moedas: 300, xp: 30, emoji: 'maleta' },
  { id: 'pescar', comando: 'pescar', rotulo: 'Pescar 1 vez', meta: 1, moedas: 180, xp: 20, emoji: 'peixe' },
  { id: 'cacar', comando: 'caçar', rotulo: 'Caçar 1 vez', meta: 1, moedas: 180, xp: 20, emoji: 'pata' },
  { id: 'minerar', comando: 'minerar', rotulo: 'Minerar 1 vez', meta: 1, moedas: 180, xp: 20, emoji: 'picareta' },
  { id: 'apostar', comando: 'apostar', rotulo: 'Apostar 1 vez', meta: 1, moedas: 250, xp: 25, emoji: 'espada' },
  { id: 'transferir', comando: 'transferir', rotulo: 'Transferir moedas 1 vez', meta: 1, moedas: 250, xp: 25, emoji: 'dinheiro' },
  { id: 'alimentar_pet', comando: null, acao: 'alimentar_pet', rotulo: 'Alimentar seu pet 1 vez', meta: 1, moedas: 200, xp: 20, emoji: 'cachorro' },
  { id: 'daily', comando: 'daily', rotulo: 'Resgatar o daily 1 vez', meta: 1, moedas: 150, xp: 15, emoji: 'presente' },
  { id: 'crime', comando: 'crime', rotulo: 'Cometer um crime 1 vez', meta: 1, moedas: 300, xp: 30, emoji: 'fogo' },
  { id: 'caixa', comando: 'caixa', rotulo: 'Abrir uma caixa 1 vez', meta: 1, moedas: 350, xp: 35, emoji: 'caixa' },
  { id: 'rep', comando: 'rep', rotulo: 'Dar reputação 1 vez', meta: 1, moedas: 200, xp: 20, emoji: 'coracao' },
  { id: 'investir', comando: 'investir', rotulo: 'Investir 1 vez', meta: 1, moedas: 400, xp: 40, emoji: 'grafico' },
];

const POR_ID = Object.fromEntries(POOL.map((m) => [m.id, m]));
const POR_COMANDO = Object.fromEntries(
  POOL.filter((m) => m.comando).map((m) => [m.comando, m]),
);

// Dia (AAAA-MM-DD) em America/Recife para um instante dado —
// mesmo padrão de systems/economia/juros.js.
function diaRecife(agora = Date.now()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(agora));
  const y = partes.find((p) => p.type === 'year').value;
  const m = partes.find((p) => p.type === 'month').value;
  const d = partes.find((p) => p.type === 'day').value;
  return `${y}-${m}-${d}`;
}

// Milissegundos até a próxima meia-noite em America/Recife,
// a partir do relógio local de Recife (sem assumir offset fixo).
function msAteMeiaNoiteRecife(agora = Date.now()) {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Recife',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(agora));
  const h = Number(partes.find((p) => p.type === 'hour').value) % 24;
  const min = Number(partes.find((p) => p.type === 'minute').value);
  const s = Number(partes.find((p) => p.type === 'second').value);
  const decorridoMs = ((h * 60 + min) * 60 + s) * 1000 + (agora % 1000);
  return Math.max(0, 86_400_000 - decorridoMs);
}

function textoTempoRestante(agora = Date.now()) {
  const totalMin = Math.ceil(msAteMeiaNoiteRecife(agora) / 60_000);
  const h = Math.floor(totalMin / 60);
  const min = totalMin % 60;
  if (h === 0) return `${min}min`;
  return min === 0 ? `${h}h` : `${h}h ${min}min`;
}

// PRNG determinístico (mulberry32) semeado pelo hash de
// userId + dia: mesmo usuário no mesmo dia = mesmas 3 missões,
// em qualquer servidor e após restart, sem guardar o sorteio.
function rngDaSeed(seedTexto) {
  const hash = crypto.createHash('sha256').update(seedTexto).digest();
  let estado = hash.readUInt32LE(0);
  return () => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

// Sorteio puro: 3 missões distintas do pool para userId + dia.
function sortearMissoes(userId, dia) {
  const rng = rngDaSeed(`${userId}:${dia}`);
  const embaralhado = [...POOL];
  for (let i = embaralhado.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [embaralhado[i], embaralhado[j]] = [embaralhado[j], embaralhado[i]];
  }
  return embaralhado.slice(0, MISSOES_POR_DIA);
}

function getDados() {
  return read(ARQUIVO);
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

function estadoDoDia(userId, dia) {
  return {
    dia,
    missoes: sortearMissoes(userId, dia).map((m) => ({
      id: m.id,
      progresso: 0,
      resgatada: false,
    })),
  };
}

// Missões de hoje do usuário, já juntando definição do pool com
// progresso/resgate salvos. Dia novo (ou primeiro contato) sorteia
// de novo e persiste o estado zerado — é o reset diário.
function getMissoes(userId, agora = Date.now()) {
  const dia = diaRecife(agora);
  const dados = getDados();
  let estado = dados[userId];
  if (!estado || estado.dia !== dia || !Array.isArray(estado.missoes)) {
    estado = estadoDoDia(userId, dia);
    dados[userId] = estado;
    saveDados(dados);
  }
  return {
    dia,
    missoes: estado.missoes
      .filter((m) => POR_ID[m.id])
      .map((m) => ({
        ...POR_ID[m.id],
        progresso: Math.min(POR_ID[m.id].meta, Math.max(0, Number(m.progresso) || 0)),
        resgatada: m.resgatada === true,
      })),
  };
}

// Soma 1 de progresso na missão de hoje com esse id, se ela estiver
// entre as 3 do dia e ainda não estiver completa. Devolve
// { missao, progresso, meta, completouAgora } ou null quando o
// comando/ação não conta para nenhuma missão de hoje (sem criar
// estado para quem só usou comando fora do pool — o chamador filtra
// antes; aqui o estado só nasce para comando do pool).
function registrarProgresso(userId, missaoId, agora = Date.now()) {
  if (!POR_ID[missaoId]) return null;
  const dia = diaRecife(agora);
  const dados = getDados();
  let estado = dados[userId];
  if (!estado || estado.dia !== dia || !Array.isArray(estado.missoes)) {
    estado = estadoDoDia(userId, dia);
    dados[userId] = estado;
  }
  const item = estado.missoes.find((m) => m.id === missaoId);
  if (!item) {
    saveDados(dados);
    return null;
  }
  const def = POR_ID[missaoId];
  const antes = Math.min(def.meta, Math.max(0, Number(item.progresso) || 0));
  if (antes >= def.meta) return null;
  item.progresso = antes + 1;
  saveDados(dados);
  return {
    missao: def,
    progresso: item.progresso,
    meta: def.meta,
    completouAgora: item.progresso >= def.meta,
  };
}

// Hook pós-comando: só comandos do pool contam (execução sem erro;
// clique de botão não passa por aqui).
function registrarProgressoComando(userId, comando, agora = Date.now()) {
  const def = POR_COMANDO[comando];
  if (!def) return null;
  return registrarProgresso(userId, def.id, agora);
}

// Ação por botão (alimentar o pet): o sucesso interno do botão não
// é observável sem tocar no sistema do pet, então conta o clique
// do próprio executor — a meta é 1x e o progresso é limitado.
function registrarProgressoAcao(userId, acao, agora = Date.now()) {
  const def = POOL.find((m) => m.acao === acao);
  if (!def) return null;
  return registrarProgresso(userId, def.id, agora);
}

// Resgate idempotente com revalidação: marca resgatada e salva
// ANTES de creditar, então clique repetido/duplo cai em
// 'ja_resgatada' e nunca paga duas vezes. Missão de ontem não
// existe mais (o estado vira o de hoje) e resgate incompleto não
// credita nada. XP vai para o servidor do resgate (DM = grupo DM);
// com XP desligado no servidor o ganho real é 0.
function resgatarMissao(userId, missaoId, guildId = null, agora = Date.now()) {
  const dia = diaRecife(agora);
  const dados = getDados();
  let estado = dados[userId];
  if (!estado || estado.dia !== dia || !Array.isArray(estado.missoes)) {
    estado = estadoDoDia(userId, dia);
    dados[userId] = estado;
    saveDados(dados);
    return { ok: false, motivo: 'expirada', erro: 'Essas missões já viraram. Veja as de hoje no /missoes.' };
  }
  const item = estado.missoes.find((m) => m.id === missaoId);
  const def = POR_ID[missaoId];
  if (!item || !def) {
    return { ok: false, motivo: 'inexistente', erro: 'Essa missão não está entre as suas de hoje. Abra o /missoes de novo.' };
  }
  if (item.resgatada === true) {
    return { ok: false, motivo: 'ja_resgatada', erro: 'Você já resgatou a recompensa dessa missão.' };
  }
  const progresso = Math.min(def.meta, Math.max(0, Number(item.progresso) || 0));
  if (progresso < def.meta) {
    return { ok: false, motivo: 'incompleta', erro: `Essa missão ainda não está completa (${progresso}/${def.meta}).` };
  }
  item.resgatada = true;
  saveDados(dados);
  const saldo = addMoedas(userId, def.moedas);
  let xpGanho = 0;
  let subiuNivel = false;
  try {
    const r = addXpQuantidade(guildId ?? null, userId, def.xp);
    xpGanho = r.ganho;
    subiuNivel = r.subiu;
  } catch (err) {
    console.error('[missoes] Não consegui creditar o XP da missão:', err.message);
  }
  return { ok: true, missao: def, moedas: def.moedas, xp: xpGanho, subiuNivel, saldo };
}

module.exports = {
  ARQUIVO,
  MISSOES_POR_DIA,
  POOL,
  diaRecife,
  msAteMeiaNoiteRecife,
  textoTempoRestante,
  sortearMissoes,
  getMissoes,
  registrarProgresso,
  registrarProgressoComando,
  registrarProgressoAcao,
  resgatarMissao,
};
