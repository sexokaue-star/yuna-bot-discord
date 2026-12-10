// Loja da Yuna: temas, bio e o toggle da arte da Yuna — por usuário,
// GLOBAL (a economia é global, então o cosmético também é).
// Arquivo src/data/loja.json:
// { userId: { owned: [themeIds], equippedTheme: id | 'padrao',
//             mostrarYuna: true, bio: string | null,
//             customBanner: { url, tipo, updatedAt, ativo } | null,
//             lastBannerChange: number | null } }
// O banner personalizado só aparece no /perfil (o resto dos cartões
// continua no tema). Remover desativa (ativo: false) sem apagar o
// arquivo — reaplicar depois é grátis e não entra no cooldown.
// Backup no GitHub igual aos outros dados (persistencia.js, a cada
// 60s + restore antes do login). Compra só com a CARTEIRA (nunca o
// banco, igual a transferências/apostas): débito e posse acontecem
// num único bloco síncrono, como o Yuna Pay.
const { read, write } = require('../../database/db');
const { getCarteira, addMoedas } = require('../../database/economy');
const { getTema } = require('./temas');

const BIO_MAX = 100;
// Sem menção em massa e sem link: a bio aparece no /perfil público.
const BIO_PROIBIDO = ['@everyone', '@here', 'http://', 'https://', 'discord.gg', 'www.'];

function padraoUsuario() {
  return { owned: [], equippedTheme: 'padrao', mostrarYuna: true, bio: null, customBanner: null, lastBannerChange: null };
}

function getLojaUser(userId) {
  const all = read('loja.json');
  const d = all[userId] ?? {};
  const base = { ...padraoUsuario(), ...d };
  base.owned = Array.isArray(d.owned) ? [...new Set(d.owned)] : [];
  if (typeof base.mostrarYuna !== 'boolean') base.mostrarYuna = true;
  if (typeof base.bio !== 'string') base.bio = null;
  const b = d.customBanner;
  base.customBanner = (b && typeof b === 'object' && typeof b.url === 'string')
    ? { url: b.url, tipo: typeof b.tipo === 'string' ? b.tipo : 'png', updatedAt: typeof b.updatedAt === 'number' ? b.updatedAt : null, ativo: b.ativo !== false }
    : null;
  base.lastBannerChange = typeof d.lastBannerChange === 'number' ? d.lastBannerChange : null;
  return base;
}

function saveLojaUser(userId, dados) {
  const all = read('loja.json');
  all[userId] = dados;
  write('loja.json', all);
}

// O que os geradores de cartão consultam: tema equipado + Yuna on/off.
function getVisualUsuario(userId) {
  const d = getLojaUser(userId);
  return { tema: getTema(d.equippedTheme), mostrarYuna: d.mostrarYuna !== false };
}

function comprarTema(userId, temaId) {
  const tema = getTema(temaId);
  if (!tema || temaId === 'padrao') return { ok: false, motivo: 'tema_invalido' };
  const dados = getLojaUser(userId);
  if (dados.owned.includes(temaId)) return { ok: false, motivo: 'ja_possui' };
  const carteira = getCarteira(userId);
  if (carteira.moedas < tema.preco) {
    return { ok: false, motivo: 'sem_saldo', preco: tema.preco, saldo: carteira.moedas };
  }
  // Bloco síncrono: débito da carteira + posse do tema.
  addMoedas(userId, -tema.preco);
  dados.owned.push(temaId);
  saveLojaUser(userId, dados);
  return { ok: true, tema, saldoDepois: getCarteira(userId).moedas };
}

function equiparTema(userId, temaId) {
  const tema = getTema(temaId);
  if (!tema) return { ok: false, motivo: 'tema_invalido' };
  const dados = getLojaUser(userId);
  if (temaId !== 'padrao' && !dados.owned.includes(temaId)) {
    return { ok: false, motivo: 'nao_possui' };
  }
  dados.equippedTheme = temaId;
  saveLojaUser(userId, dados);
  return { ok: true, tema };
}

function desequiparTema(userId) {
  const dados = getLojaUser(userId);
  dados.equippedTheme = 'padrao';
  saveLojaUser(userId, dados);
  return { ok: true };
}

function setMostrarYuna(userId, valor) {
  const dados = getLojaUser(userId);
  dados.mostrarYuna = !!valor;
  saveLojaUser(userId, dados);
  return dados.mostrarYuna;
}

// Bio: uma linha só, até 100 caracteres, sem @everyone/@here e sem
// links. Devolve { ok, bio } ou { ok: false, motivo }.
function validarBio(texto) {
  if (typeof texto !== 'string') return { ok: false, motivo: 'bio_vazia' };
  const bio = texto.replace(/\s+/g, ' ').trim();
  if (!bio) return { ok: false, motivo: 'bio_vazia' };
  if (bio.length > BIO_MAX) return { ok: false, motivo: 'bio_longa', max: BIO_MAX };
  const baixo = bio.toLowerCase();
  if (BIO_PROIBIDO.some((p) => baixo.includes(p))) {
    return { ok: false, motivo: 'bio_proibida' };
  }
  return { ok: true, bio };
}

function setBio(userId, texto) {
  const v = validarBio(texto);
  if (!v.ok) return v;
  const dados = getLojaUser(userId);
  dados.bio = v.bio;
  saveLojaUser(userId, dados);
  return { ok: true, bio: v.bio };
}

function removerBio(userId) {
  const dados = getLojaUser(userId);
  dados.bio = null;
  saveLojaUser(userId, dados);
  return { ok: true };
}

module.exports = {
  BIO_MAX,
  padraoUsuario,
  getLojaUser,
  saveLojaUser,
  getVisualUsuario,
  comprarTema,
  equiparTema,
  desequiparTema,
  setMostrarYuna,
  validarBio,
  setBio,
  removerBio,
};
