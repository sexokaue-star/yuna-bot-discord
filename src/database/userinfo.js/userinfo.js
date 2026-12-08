// Histórico e visualizações do /userinfo (data/userinfo.json).
// Guarda por usuário: quantas vezes o perfil foi visto, nomes e avatares
// anteriores que a Yuna já viu. O histórico começa a partir de agora:
// o que a Yuna nunca viu, ela ainda não sabe.
const { read, write } = require('./db');

function getPerfil(userId) {
  return read('userinfo.json')[userId] ?? { views: 0, nomes: [], avatares: [] };
}

function registrarVisualizacao(user, member) {
  const all = read('userinfo.json');
  const perfil = all[user.id] ?? { views: 0, nomes: [], avatares: [] };
  perfil.views = (perfil.views ?? 0) + 1;

  const nomeAtual = user.username;
  const ultimoNome = perfil.nomes[perfil.nomes.length - 1];
  if (ultimoNome?.nome !== nomeAtual) {
    perfil.nomes.push({ nome: nomeAtual, em: new Date().toISOString() });
    if (perfil.nomes.length > 5) perfil.nomes.shift();
  }

  const avatarAtual = user.displayAvatarURL({ size: 256 });
  const ultimoAvatar = perfil.avatares[perfil.avatares.length - 1];
  if (ultimoAvatar?.url !== avatarAtual) {
    perfil.avatares.push({ url: avatarAtual, em: new Date().toISOString() });
    if (perfil.avatares.length > 5) perfil.avatares.shift();
  }

  perfil.ultimoVisto = new Date().toISOString();
  all[user.id] = perfil;
  write('userinfo.json', all);
  return perfil;
}

module.exports = { getPerfil, registrarVisualizacao };
