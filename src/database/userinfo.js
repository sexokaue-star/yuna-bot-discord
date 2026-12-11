// Histórico e visualizações do /userinfo (data/userinfo.json).
// Guarda por usuário: quantas vezes o perfil foi visto (e por quem),
// nomes, avatares e banners anteriores que a Kurova já viu, últimas
// mensagens e última call. O histórico começa a partir de agora:
// o que a Kurova nunca viu, ela ainda não sabe.
const { read, write } = require('./db');

function getPerfil(userId) {
  return read('userinfo.json')[userId] ?? {
    views: 0,
    nomes: [],
    avatares: [],
    banners: [],
    mensagens: [],
    historico: [],
    ultimaCall: null,
  };
}

function salvar(userId, perfil) {
  const all = read('userinfo.json');
  all[userId] = perfil;
  write('userinfo.json', all);
  return perfil;
}

function empurrar(lista, item, max = 5) {
  lista.push(item);
  if (lista.length > max) lista.shift();
}

function registrarVisualizacao(user, member, viewer, bannerUrl) {
  const perfil = getPerfil(user.id);
  perfil.views = (perfil.views ?? 0) + 1;

  // Registros antigos (de antes desta versão) podem não ter os campos
  // novos — inicializa para não quebrar na migração.
  perfil.nomes = perfil.nomes ?? [];
  perfil.avatares = perfil.avatares ?? [];
  perfil.banners = perfil.banners ?? [];
  perfil.historico = perfil.historico ?? [];
  empurrar(perfil.historico, { por: viewer?.username ?? 'alguém', em: new Date().toISOString() }, 10);

  const nomeAtual = user.username;
  const ultimoNome = perfil.nomes[perfil.nomes.length - 1];
  if (ultimoNome?.nome !== nomeAtual) {
    empurrar(perfil.nomes, { nome: nomeAtual, em: new Date().toISOString() });
  }

  const avatarAtual = user.displayAvatarURL({ size: 256 });
  const ultimoAvatar = perfil.avatares[perfil.avatares.length - 1];
  if (ultimoAvatar?.url !== avatarAtual) {
    empurrar(perfil.avatares, { url: avatarAtual, em: new Date().toISOString() });
  }

  if (bannerUrl) {
    const ultimoBanner = perfil.banners[perfil.banners.length - 1];
    if (ultimoBanner?.url !== bannerUrl) {
      empurrar(perfil.banners, { url: bannerUrl, em: new Date().toISOString() });
    }
  }

  perfil.ultimoVisto = new Date().toISOString();
  return salvar(user.id, perfil);
}

// Últimas mensagens que a Kurova viu (só as 3 mais recentes).
function registrarMensagem(userId, { conteudo, canalId, canalNome }) {
  const perfil = getPerfil(userId);
  perfil.mensagens = perfil.mensagens ?? [];
  empurrar(perfil.mensagens, {
    conteudo: (conteudo ?? '').slice(0, 200),
    canalId,
    canalNome,
    em: new Date().toISOString(),
  }, 3);
  return salvar(userId, perfil);
}

// Última call: registra a entrada e, quando a pessoa sai, completa a saída.
function registrarCall(userId, call) {
  const perfil = getPerfil(userId);
  const ultima = perfil.ultimaCall;
  if (call.saiuEm && ultima && ultima.canalId === call.canalId && !ultima.saiuEm) {
    ultima.saiuEm = call.saiuEm;
  } else if (call.entrouEm) {
    perfil.ultimaCall = { ...call };
  }
  return salvar(userId, perfil);
}

module.exports = { getPerfil, registrarVisualizacao, registrarMensagem, registrarCall };
