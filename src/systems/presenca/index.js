// Presença da Kurova: status rotativo + descrição do bot.
// Configuração centralizada aqui — para mudar os status, o intervalo
// ou os tipos de atividade, edite só este arquivo.
// Tipos válidos: Playing, Watching, Listening, Competing.
// Regras:
// - A rotação é aleatória, sem repetir o status anterior.
// - Se o status sorteado for igual ao atual, não manda nada ao
//   Discord (evita atualizações desnecessárias).
// - iniciarPresenca só cria UM intervalo por processo: se o ready
//   disparar de novo, o segundo chamado não faz nada.
const { ActivityType } = require('discord.js');

const INTERVALO_MS = 30_000;

const STATUS = [
  { texto: 'Kurova • Sua diversão começa aqui!', tipo: 'Playing' },
  { texto: 'Cuidando de comunidades 🖤', tipo: 'Watching' },
  { texto: '/rank • Suba no ranking!', tipo: 'Competing' },
  { texto: '/saldo • Acompanhe suas moedas', tipo: 'Playing' },
  { texto: 'Protegendo seu servidor!', tipo: 'Watching' },
  { texto: '/trabalhar • Construa sua carreira!', tipo: 'Playing' },
  { texto: 'Explore todos os comandos da Kurova!', tipo: 'Playing' },
  { texto: 'Sua comunidade, nossa prioridade!', tipo: 'Watching' },
  { texto: 'suas ideias', tipo: 'Listening' },
];

const TIPOS = {
  Playing: ActivityType.Playing,
  Watching: ActivityType.Watching,
  Listening: ActivityType.Listening,
  Competing: ActivityType.Competing,
};

// Descrição profissional da Kurova (About Me). O Discord não deixa o
// bot mudar a própria descrição por comando — ela é definida na
// aplicação (Developer Portal ou API PATCH /applications/@me, máx.
// 400 caracteres). Este texto é a fonte oficial: se mudar aqui, mude
// lá também.
const DESCRICAO = 'Kurova 🖤 — sua companheira no Discord! Moderação, economia com banco, níveis e XP, rankings, boas-vindas e desafios de perguntas. Personalize seu servidor e suba no ranking com /rank, /daily e /trabalhar. Sua comunidade, nossa prioridade!';

let intervalo = null;
let ultimoIndice = -1;
let atual = null; // { texto, tipo } da presença atual

function resolverTipo(tipo) {
  return TIPOS[tipo] ?? ActivityType.Playing;
}

function sortearIndice() {
  if (STATUS.length === 0) return -1;
  if (STATUS.length === 1) return 0;
  let i;
  do {
    i = Math.floor(Math.random() * STATUS.length);
  } while (i === ultimoIndice);
  return i;
}

// Aplica o status de índice dado. Devolve false quando não fez nada
// (índice inválido ou status idêntico ao atual).
function aplicarStatus(client, indice) {
  const s = STATUS[indice];
  if (!s) return false;
  if (atual && atual.texto === s.texto && atual.tipo === s.tipo) return false;
  client.user.setPresence({ activities: [{ name: s.texto, type: resolverTipo(s.tipo) }], status: 'online' });
  atual = { texto: s.texto, tipo: s.tipo };
  ultimoIndice = indice;
  return true;
}

// Status personalizado do painel do dono (/dono → Opções): quando
// existe, fica fixo e a rotação pausa; apagar o texto volta à
// rotação automática. Lido do dono.json a cada troca (sobrevive a
// restart, entra no backup do GitHub).
function statusPersonalizado() {
  try {
    return require('../dono/store').getStatusPersonalizado();
  } catch {
    return null;
  }
}

function aplicarStatusPersonalizado(client, texto) {
  if (atual && atual.texto === texto && atual.tipo === 'Playing') return false;
  client.user.setPresence({ activities: [{ name: texto, type: ActivityType.Playing }], status: 'online' });
  atual = { texto, tipo: 'Playing' };
  return true;
}

// Aplica já o que vale agora (personalizado ou próximo da rotação).
// Chamado pelo painel do dono ao trocar o status.
function aplicarPresencaAtual(client) {
  const custom = statusPersonalizado();
  if (custom) {
    if (aplicarStatusPersonalizado(client, custom)) {
      console.log(`🖤 Status personalizado da Kurova: ${custom}`);
    }
    return;
  }
  trocarStatus(client);
}

function trocarStatus(client) {
  const custom = statusPersonalizado();
  if (custom) {
    aplicarStatusPersonalizado(client, custom);
    return;
  }
  const i = sortearIndice();
  if (i === -1) return;
  if (aplicarStatus(client, i)) {
    console.log(`🖤 Status da Kurova: ${STATUS[i].tipo} ${STATUS[i].texto}`);
  }
}

// Liga a rotação. Se já estiver ligada, não cria outro intervalo.
function iniciarPresenca(client) {
  if (intervalo) return false;
  trocarStatus(client);
  intervalo = setInterval(() => trocarStatus(client), INTERVALO_MS);
  if (typeof intervalo.unref === 'function') intervalo.unref();
  return true;
}

function pararPresenca() {
  if (intervalo) {
    clearInterval(intervalo);
    intervalo = null;
  }
}

function _resetarParaTestes() {
  pararPresenca();
  ultimoIndice = -1;
  atual = null;
}

module.exports = {
  INTERVALO_MS,
  STATUS,
  DESCRICAO,
  TIPOS,
  resolverTipo,
  aplicarStatus,
  aplicarPresencaAtual,
  trocarStatus,
  iniciarPresenca,
  pararPresenca,
  _resetarParaTestes,
};
