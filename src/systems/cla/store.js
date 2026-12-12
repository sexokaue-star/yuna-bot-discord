// Clã por usuário (global, 1 clã por pessoa): criar custa moedas da
// carteira, membros depositam no tesouro comum, convites expiram em
// 24h e o alvo aceita no próprio /cla. Fica em cla.json via
// database/db.js (backup registrado pelo coordenador em
// utils/persistencia.js).
//
// cla.json: {
//   clas: { claId: { id, nome, tag, liderId, membros: [userId...],
//                    tesouro, criadoEm } },
//   convites: { userIdAlvo: { claId, deId, expiraEm } }
// }
// Um convite pendente por pessoa: um convite novo substitui o
// anterior. Nome e tag são únicos (sem diferenciar maiúsculas).
// O líder não sai do clã: transfere a liderança ou dissolve (na
// dissolução o tesouro some, sem reembolso).
const { read, write } = require('../../database/db');
const { addMoedas, getCarteira } = require('../../database/economy');

const ARQUIVO = 'cla.json';

const CUSTO_CRIAR = 5000;
const LIMITE_MEMBROS = 20;
const CONVITE_EXPIRA_MS = 24 * 60 * 60 * 1000;
const NOME_MIN = 3;
const NOME_MAX = 24;
const TAG_MIN = 2;
const TAG_MAX = 5;

function getDados() {
  const dados = read(ARQUIVO);
  if (!dados.clas || typeof dados.clas !== 'object') dados.clas = {};
  if (!dados.convites || typeof dados.convites !== 'object') dados.convites = {};
  return dados;
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

function copiaCla(cla) {
  return cla ? { ...cla, membros: [...cla.membros] } : null;
}

function claDoUsuarioNosDados(dados, userId) {
  return Object.values(dados.clas).find((cla) => cla.membros.includes(userId)) ?? null;
}

// Clã do usuário (ou null). Exportado também para o /perfil mostrar
// o clã no cartão (integração do coordenador).
function obterClaDoUsuario(userId) {
  return copiaCla(claDoUsuarioNosDados(getDados(), userId));
}

function obterCla(claId) {
  return copiaCla(getDados().clas[claId] ?? null);
}

// Nome do clã: 3–24 caracteres, sem menção nem link (o nome é
// repetido pela Kurova no painel e no ranking).
function validarNomeCla(texto) {
  const nome = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (nome.length < NOME_MIN || nome.length > NOME_MAX) {
    return { ok: false, erro: `O nome precisa ter de ${NOME_MIN} a ${NOME_MAX} caracteres.` };
  }
  if (/@everyone|@here|<@[!&]?\d+>|<#\d+>/i.test(nome)) {
    return { ok: false, erro: 'O nome não pode ter menções.' };
  }
  if (/https?:\/\/|www\.|discord\.gg\//i.test(nome)) {
    return { ok: false, erro: 'O nome não pode ter links.' };
  }
  return { ok: true, nome };
}

// Tag: 2–5 letras maiúsculas (minúsculas são convertidas).
function validarTagCla(texto) {
  const tag = String(texto ?? '').trim().toUpperCase();
  if (!new RegExp(`^[A-Z]{${TAG_MIN},${TAG_MAX}}$`).test(tag)) {
    return { ok: false, erro: `A tag precisa ter de ${TAG_MIN} a ${TAG_MAX} letras maiúsculas.` };
  }
  return { ok: true, tag };
}

// Criar clã: debita CUSTO_CRIAR da carteira (só carteira, banco não
// entra) e o criador vira líder. Todas as checagens vêm antes do
// débito — repetir o envio não debita de novo (já estará num clã).
function criarCla(userId, nomeTexto, tagTexto, agora = Date.now()) {
  const nomeValidado = validarNomeCla(nomeTexto);
  if (!nomeValidado.ok) return nomeValidado;
  const tagValidada = validarTagCla(tagTexto);
  if (!tagValidada.ok) return tagValidada;

  const dados = getDados();
  if (claDoUsuarioNosDados(dados, userId)) {
    return { ok: false, erro: 'Você já está em um clã. Saia dele antes de criar outro.' };
  }
  const { nome } = nomeValidado;
  const { tag } = tagValidada;
  const existentes = Object.values(dados.clas);
  if (existentes.some((cla) => cla.nome.toLowerCase() === nome.toLowerCase())) {
    return { ok: false, erro: 'Já existe um clã com esse nome. Escolha outro.' };
  }
  if (existentes.some((cla) => cla.tag === tag)) {
    return { ok: false, erro: 'Já existe um clã com essa tag. Escolha outra.' };
  }
  const carteira = getCarteira(userId).moedas;
  if (carteira < CUSTO_CRIAR) {
    return {
      ok: false,
      erro: `Criar um clã custa ${CUSTO_CRIAR.toLocaleString('pt-BR')} moedas da carteira e você tem ${carteira.toLocaleString('pt-BR')}.`,
    };
  }

  addMoedas(userId, -CUSTO_CRIAR);
  const id = `cla_${agora.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  dados.clas[id] = {
    id,
    nome,
    tag,
    liderId: userId,
    membros: [userId],
    tesouro: 0,
    criadoEm: agora,
  };
  delete dados.convites[userId];
  saveDados(dados);
  return { ok: true, cla: copiaCla(dados.clas[id]), custo: CUSTO_CRIAR };
}

// Convite pendente do usuário (ou null). Convite expirado é apagado
// na leitura; convite de clã que não existe mais também.
function convitePendente(userId, agora = Date.now()) {
  const dados = getDados();
  const convite = dados.convites[userId] ?? null;
  if (!convite) return null;
  const cla = dados.clas[convite.claId] ?? null;
  if (!cla || convite.expiraEm <= agora) {
    delete dados.convites[userId];
    saveDados(dados);
    return null;
  }
  return { ...convite, cla: copiaCla(cla) };
}

// Convidar: qualquer membro pode convidar. O alvo aceita (ou recusa)
// no próprio /cla; o convite expira em 24h.
function convidar(deId, alvoId, agora = Date.now()) {
  if (!alvoId || alvoId === deId) {
    return { ok: false, erro: 'Escolha outra pessoa para convidar.' };
  }
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, deId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  if (cla.membros.length >= LIMITE_MEMBROS) {
    return { ok: false, erro: `O clã já está cheio (${LIMITE_MEMBROS}/${LIMITE_MEMBROS} membros).` };
  }
  if (claDoUsuarioNosDados(dados, alvoId)) {
    return { ok: false, erro: 'Essa pessoa já está em um clã.' };
  }
  dados.convites[alvoId] = { claId: cla.id, deId, expiraEm: agora + CONVITE_EXPIRA_MS };
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla), expiraEm: dados.convites[alvoId].expiraEm };
}

function aceitarConvite(userId, agora = Date.now()) {
  const dados = getDados();
  const convite = dados.convites[userId] ?? null;
  if (!convite) return { ok: false, erro: 'Você não tem convite pendente.' };
  const cla = dados.clas[convite.claId] ?? null;
  if (!cla || convite.expiraEm <= agora) {
    delete dados.convites[userId];
    saveDados(dados);
    return { ok: false, erro: 'Esse convite expirou. Peça um novo.' };
  }
  if (claDoUsuarioNosDados(dados, userId)) {
    delete dados.convites[userId];
    saveDados(dados);
    return { ok: false, erro: 'Você já está em um clã.' };
  }
  if (cla.membros.length >= LIMITE_MEMBROS) {
    return { ok: false, erro: `O clã encheu (${LIMITE_MEMBROS}/${LIMITE_MEMBROS} membros) antes de você aceitar.` };
  }
  cla.membros.push(userId);
  delete dados.convites[userId];
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla) };
}

function recusarConvite(userId) {
  const dados = getDados();
  if (!dados.convites[userId]) return { ok: false, erro: 'Você não tem convite pendente.' };
  delete dados.convites[userId];
  saveDados(dados);
  return { ok: true };
}

// Depositar no tesouro: carteira → tesouro. O saldo é revalidado na
// hora da execução, então repetir o envio não deposita além do que
// a carteira tem.
function depositarTesouro(userId, valor) {
  const quantia = Math.floor(Number(valor));
  if (!Number.isFinite(quantia) || quantia < 1) {
    return { ok: false, erro: 'Informe um valor inteiro maior que zero.' };
  }
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, userId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  const carteira = getCarteira(userId).moedas;
  if (carteira < quantia) {
    return {
      ok: false,
      erro: `Você tem ${carteira.toLocaleString('pt-BR')} moedas na carteira, não dá para depositar ${quantia.toLocaleString('pt-BR')}.`,
    };
  }
  addMoedas(userId, -quantia);
  cla.tesouro += quantia;
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla), valor: quantia };
}

// Sair: membro comum sai na hora. O líder não sai — transfere a
// liderança ou dissolve o clã antes.
function sairCla(userId) {
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, userId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  if (cla.liderId === userId) {
    return {
      ok: false,
      erro: 'Você é o líder: transfira a liderança para um membro ou dissolva o clã antes de sair.',
    };
  }
  cla.membros = cla.membros.filter((id) => id !== userId);
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla) };
}

function expulsar(liderId, alvoId) {
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, liderId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  if (cla.liderId !== liderId) return { ok: false, erro: 'Só o líder pode expulsar membros.' };
  if (alvoId === liderId) return { ok: false, erro: 'Você não pode expulsar a si mesmo.' };
  if (!cla.membros.includes(alvoId)) return { ok: false, erro: 'Essa pessoa não está no seu clã.' };
  cla.membros = cla.membros.filter((id) => id !== alvoId);
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla) };
}

function transferirLideranca(liderId, novoLiderId) {
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, liderId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  if (cla.liderId !== liderId) return { ok: false, erro: 'Só o líder pode transferir a liderança.' };
  if (novoLiderId === liderId) return { ok: false, erro: 'Você já é o líder do clã.' };
  if (!cla.membros.includes(novoLiderId)) {
    return { ok: false, erro: 'Escolha um membro do clã para virar líder.' };
  }
  cla.liderId = novoLiderId;
  saveDados(dados);
  return { ok: true, cla: copiaCla(cla) };
}

// Dissolver: apaga o clã e os convites para ele. O tesouro some,
// sem reembolso (o painel avisa antes de confirmar).
function dissolver(liderId) {
  const dados = getDados();
  const cla = claDoUsuarioNosDados(dados, liderId);
  if (!cla) return { ok: false, erro: 'Você não está em um clã.' };
  if (cla.liderId !== liderId) return { ok: false, erro: 'Só o líder pode dissolver o clã.' };
  const resumo = copiaCla(cla);
  delete dados.clas[cla.id];
  for (const [alvoId, convite] of Object.entries(dados.convites)) {
    if (convite.claId === cla.id) delete dados.convites[alvoId];
  }
  saveDados(dados);
  return { ok: true, cla: resumo };
}

// Ranking de clãs: tesouro primeiro, membros como desempate e o
// clã mais antigo na frente se empatar tudo.
function rankingClas(limite = 10) {
  return Object.values(getDados().clas)
    .map(copiaCla)
    .sort((a, b) => b.tesouro - a.tesouro
      || b.membros.length - a.membros.length
      || a.criadoEm - b.criadoEm)
    .slice(0, limite);
}

module.exports = {
  ARQUIVO,
  CUSTO_CRIAR,
  LIMITE_MEMBROS,
  CONVITE_EXPIRA_MS,
  NOME_MIN,
  NOME_MAX,
  TAG_MIN,
  TAG_MAX,
  validarNomeCla,
  validarTagCla,
  obterClaDoUsuario,
  obterCla,
  convitePendente,
  criarCla,
  convidar,
  aceitarConvite,
  recusarConvite,
  depositarTesouro,
  sairCla,
  expulsar,
  transferirLideranca,
  dissolver,
  rankingClas,
};
