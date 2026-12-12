// Loja da Kurova: temas, bio e o toggle da arte da Kurova — por usuário,
// GLOBAL (a economia é global, então o cosmético também é).
// Arquivo src/data/loja.json:
// { userId: { owned: [themeIds], equippedTheme: id | 'padrao',
//             mostrarYuna: true, bio: string | null,
//             customBanner: { url, tipo, updatedAt, ativo } | null,
//             lastBannerChange: number | null,
//             fundosAnimados: [fundoIds], fundoAnimadoEquipado: id | null,
//             corFundo: '#rrggbb' | null,
//             lastCorFundoChange: number | null,
//             racoes: number } }
// racoes é o estoque de ração do pet (comprada na /loja, consumida
// pelo botão Alimentar do /pet — 1 por vez, sem debitar moedas lá).
// Pode comprar sem ter pet: o estoque fica guardado para quando
// adotar (decisão 2026-12-12, mais simples que bloquear a compra).
// A cor de fundo vale só para o /perfil (o fundo do cartão, abaixo
// do banner — o banner continua sendo do tema ou personalizado).
// Trocar a cor é grátis, com cooldown curto de 5 minutos;
// voltar ao "Padrão do tema" (null) é grátis e não entra no
// cooldown. Só cores escuras, para os textos (branco, dourado,
// cinza claro) continuarem legíveis.
// O banner personalizado só aparece no /perfil (o resto dos cartões
// continua no tema). Remover desativa (ativo: false) sem apagar o
// arquivo — reaplicar depois é grátis e não entra no cooldown.
// Backup no GitHub igual aos outros dados (persistencia.js, a cada
// 60s + restore antes do login). Compra só com a CARTEIRA (nunca o
// banco, igual a transferências/apostas): débito e posse acontecem
// num único bloco síncrono, como nas transferências.
const { read, write } = require('../../database/db');
const { getCarteira, addMoedas } = require('../../database/economy');
const { getTema, TEMAS } = require('./temas');
const { getFundoAnimado } = require('./fundosAnimados');

const BIO_MAX = 100;

// Pacotes de ração do pet: desconto por volume (1 = 30, 5 sai a
// 24 cada, 10 sai a 20 cada). Compra só com a carteira, igual aos
// temas; o estoque é o campo `racoes` do usuário na loja.
const PACOTES_RACAO = [
  { id: 'racao-1', quantidade: 1, preco: 30 },
  { id: 'racao-5', quantidade: 5, preco: 120 },
  { id: 'racao-10', quantidade: 10, preco: 200 },
];

function getPacoteRacao(id) {
  return PACOTES_RACAO.find((p) => p.id === id) ?? null;
}
const COOLDOWN_COR_FUNDO_MS = 5 * 60 * 1000;

// Cores de fundo do /perfil: todas escuras, para os textos do
// cartão (branco, dourado, cinza claro) continuarem legíveis.
const CORES_FUNDO = [
  { id: 'preto', nome: 'Preto', hex: '#0a0a0f', descricao: 'Preto quase absoluto' },
  { id: 'roxo-escuro', nome: 'Roxo escuro', hex: '#1a0b2e', descricao: 'Roxo profundo' },
  { id: 'azul-escuro', nome: 'Azul escuro', hex: '#0a1a33', descricao: 'Azul marinho escuro' },
  { id: 'verde-escuro', nome: 'Verde escuro', hex: '#0a2418', descricao: 'Verde floresta escuro' },
  { id: 'vermelho-escuro', nome: 'Vermelho escuro', hex: '#2b0a0f', descricao: 'Vinho escuro' },
  { id: 'rosa-escuro', nome: 'Rosa escuro', hex: '#2b0a24', descricao: 'Magenta escuro' },
  { id: 'dourado-escuro', nome: 'Dourado escuro', hex: '#241a05', descricao: 'Âmbar escuro' },
  { id: 'cinza-escuro', nome: 'Cinza escuro', hex: '#1c1c22', descricao: 'Cinza chumbo' },
];

function getCorFundo(id) {
  return CORES_FUNDO.find((c) => c.id === id) ?? null;
}

// Cores da barra de XP e do círculo (anel) do avatar do /perfil:
// paleta fechada, vivas o bastante para ler no preto. Grátis, com o
// mesmo cooldown de 5 min da cor de fundo; "Padrão" (null) volta a
// seguir o tema equipado e não entra no cooldown. Equipar tema NÃO
// apaga estas cores — são escolha separada, como o banner.
const CORES_PERFIL = [
  { id: 'roxo', nome: 'Roxo', hex: '#a855f7', descricao: 'Roxo vivo' },
  { id: 'rosa', nome: 'Rosa', hex: '#ec4899', descricao: 'Rosa vivo' },
  { id: 'azul', nome: 'Azul', hex: '#3b82f6', descricao: 'Azul vivo' },
  { id: 'ciano', nome: 'Ciano', hex: '#22d3ee', descricao: 'Ciano claro' },
  { id: 'verde', nome: 'Verde', hex: '#22c55e', descricao: 'Verde vivo' },
  { id: 'amarelo', nome: 'Amarelo', hex: '#eab308', descricao: 'Amarelo vivo' },
  { id: 'laranja', nome: 'Laranja', hex: '#f97316', descricao: 'Laranja vivo' },
  { id: 'vermelho', nome: 'Vermelho', hex: '#ef4444', descricao: 'Vermelho vivo' },
];

function getCorPerfil(id) {
  return CORES_PERFIL.find((c) => c.id === id) ?? null;
}

function corPerfilValida(hex) {
  return typeof hex === 'string' && CORES_PERFIL.some((c) => c.hex.toLowerCase() === hex.toLowerCase());
}

function corFundoValida(hex) {
  return typeof hex === 'string' && CORES_FUNDO.some((c) => c.hex.toLowerCase() === hex.toLowerCase());
}
// Sem menção em massa e sem link: a bio aparece no /perfil público.
const BIO_PROIBIDO = ['@everyone', '@here', 'http://', 'https://', 'discord.gg', 'www.'];

function padraoUsuario() {
  return { owned: [], equippedTheme: 'padrao', mostrarYuna: true, bio: null, customBanner: null, lastBannerChange: null, corFundo: null, lastCorFundoChange: null, corBarra: null, lastCorBarraChange: null, corCirculo: null, lastCorCirculoChange: null, racoes: 0, fundosAnimados: [], fundoAnimadoEquipado: null };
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
  base.corFundo = corFundoValida(d.corFundo) ? d.corFundo.toLowerCase() : null;
  base.lastCorFundoChange = typeof d.lastCorFundoChange === 'number' ? d.lastCorFundoChange : null;
  base.corBarra = corPerfilValida(d.corBarra) ? d.corBarra.toLowerCase() : null;
  base.lastCorBarraChange = typeof d.lastCorBarraChange === 'number' ? d.lastCorBarraChange : null;
  base.corCirculo = corPerfilValida(d.corCirculo) ? d.corCirculo.toLowerCase() : null;
  base.lastCorCirculoChange = typeof d.lastCorCirculoChange === 'number' ? d.lastCorCirculoChange : null;
  base.racoes = Number.isFinite(d.racoes) && d.racoes > 0 ? Math.floor(d.racoes) : 0;
  // Fundos animados: só ids do catálogo contam, e o equipado só vale
  // se o usuário realmente possui o fundo (dado velho/adulterado não
  // equipa fundo de graça).
  base.fundosAnimados = Array.isArray(d.fundosAnimados)
    ? [...new Set(d.fundosAnimados.filter((id) => getFundoAnimado(id)))]
    : [];
  base.fundoAnimadoEquipado = base.fundosAnimados.includes(d.fundoAnimadoEquipado)
    ? d.fundoAnimadoEquipado
    : null;
  return base;
}

function saveLojaUser(userId, dados) {
  const all = read('loja.json');
  all[userId] = dados;
  write('loja.json', all);
}

// O que os geradores de cartão consultam: tema equipado + Kurova on/off
// + cor de fundo do /perfil (null = fundo do tema equipado).
function getVisualUsuario(userId) {
  const d = getLojaUser(userId);
  return {
    tema: getTema(d.equippedTheme),
    mostrarYuna: d.mostrarYuna !== false,
    corFundo: d.corFundo,
    corBarra: d.corBarra,
    corCirculo: d.corCirculo,
    fundoAnimado: d.fundoAnimadoEquipado,
  };
}

// Cor de fundo do /perfil: grátis, cooldown curto de 5 minutos.
// Voltar ao "Padrão do tema" (null) é grátis e não entra no
// cooldown. Escolher a cor atual de novo é no-op (sem cooldown).
function podeTrocarCorFundo(userId) {
  const dados = getLojaUser(userId);
  if (!dados.lastCorFundoChange) return { ok: true, faltaMs: 0 };
  const faltaMs = dados.lastCorFundoChange + COOLDOWN_COR_FUNDO_MS - Date.now();
  if (faltaMs <= 0) return { ok: true, faltaMs: 0 };
  return { ok: false, faltaMs };
}

function setCorFundo(userId, corId) {
  if (corId === 'padrao' || corId === null || corId === undefined) {
    const dados = getLojaUser(userId);
    dados.corFundo = null;
    // Voltar ao padrão limpa o cooldown: não faz sentido punir
    // quem desistiu da cor com 5 minutos sem poder escolher outra.
    dados.lastCorFundoChange = null;
    saveLojaUser(userId, dados);
    return { ok: true, cor: null };
  }
  const cor = getCorFundo(corId);
  if (!cor) return { ok: false, motivo: 'cor_invalida' };
  const dados = getLojaUser(userId);
  if (dados.corFundo === cor.hex) return { ok: true, cor, jaEstava: true };
  const cooldown = podeTrocarCorFundo(userId);
  if (!cooldown.ok) return { ok: false, motivo: 'cooldown', faltaMs: cooldown.faltaMs };
  dados.corFundo = cor.hex;
  dados.lastCorFundoChange = Date.now();
  saveLojaUser(userId, dados);
  return { ok: true, cor };
}

// Cor da barra de XP / do círculo do avatar: mesmo desenho da cor
// de fundo (grátis, cooldown de 5 min, "Padrão" limpa sem cooldown,
// escolher a atual é no-op). `campo` é 'corBarra' ou 'corCirculo'.
const CAMPOS_COR_PERFIL = {
  corBarra: 'lastCorBarraChange',
  corCirculo: 'lastCorCirculoChange',
};

function podeTrocarCorPerfil(userId, campo) {
  const dados = getLojaUser(userId);
  const ultimo = dados[CAMPOS_COR_PERFIL[campo]];
  if (!ultimo) return { ok: true, faltaMs: 0 };
  const faltaMs = ultimo + COOLDOWN_COR_FUNDO_MS - Date.now();
  if (faltaMs <= 0) return { ok: true, faltaMs: 0 };
  return { ok: false, faltaMs };
}

function setCorPerfil(userId, campo, corId) {
  if (!CAMPOS_COR_PERFIL[campo]) return { ok: false, motivo: 'campo_invalido' };
  const dados = getLojaUser(userId);
  if (corId === 'padrao' || corId === null || corId === undefined) {
    dados[campo] = null;
    dados[CAMPOS_COR_PERFIL[campo]] = null;
    saveLojaUser(userId, dados);
    return { ok: true, cor: null };
  }
  const cor = getCorPerfil(corId);
  if (!cor) return { ok: false, motivo: 'cor_invalida' };
  if (dados[campo] === cor.hex) return { ok: true, cor, jaEstava: true };
  const cooldown = podeTrocarCorPerfil(userId, campo);
  if (!cooldown.ok) return { ok: false, motivo: 'cooldown', faltaMs: cooldown.faltaMs };
  dados[campo] = cor.hex;
  dados[CAMPOS_COR_PERFIL[campo]] = Date.now();
  saveLojaUser(userId, dados);
  return { ok: true, cor };
}

function setCorBarra(userId, corId) {
  return setCorPerfil(userId, 'corBarra', corId);
}

function setCorCirculo(userId, corId) {
  return setCorPerfil(userId, 'corCirculo', corId);
}

function comprarTema(userId, temaId) {
  // Id estrito: getTema cai para o Padrão em id desconhecido (para a
  // renderização nunca quebrar), mas comprar/equipar id inválido
  // NÃO pode virar compra grátis do Padrão.
  if (!TEMAS.some((t) => t.id === temaId) || temaId === 'padrao') {
    return { ok: false, motivo: 'tema_invalido' };
  }
  const tema = getTema(temaId);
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

// Estoque atual de rações do pet do usuário (0 se nunca comprou).
function getRacoes(userId) {
  return getLojaUser(userId).racoes;
}

// Comprar um pacote de ração: débito da carteira + crédito no
// estoque num único bloco síncrono, saldo revalidado aqui (na hora
// do clique em Confirmar). A idempotência do clique duplo na mesma
// confirmação é do handler (lojaInteractions.js consome a
// confirmação uma vez só) — comprar de novo por uma confirmação
// nova é compra legítima, ração é consumível.
function comprarRacao(userId, pacoteId) {
  const pacote = getPacoteRacao(pacoteId);
  if (!pacote) return { ok: false, motivo: 'pacote_invalido' };
  const dados = getLojaUser(userId);
  const carteira = getCarteira(userId);
  if (carteira.moedas < pacote.preco) {
    return { ok: false, motivo: 'sem_saldo', preco: pacote.preco, saldo: carteira.moedas };
  }
  addMoedas(userId, -pacote.preco);
  dados.racoes += pacote.quantidade;
  saveLojaUser(userId, dados);
  return { ok: true, pacote, racoes: dados.racoes, saldoDepois: getCarteira(userId).moedas };
}

// Consumir 1 ração do estoque (botão Alimentar do /pet). Sem
// estoque, nada muda. Bloco síncrono, como a compra.
function consumirRacao(userId) {
  const dados = getLojaUser(userId);
  if (dados.racoes < 1) return { ok: false, motivo: 'sem_racao', racoes: 0 };
  dados.racoes -= 1;
  saveLojaUser(userId, dados);
  return { ok: true, racoes: dados.racoes };
}

function equiparTema(userId, temaId) {
  if (!TEMAS.some((t) => t.id === temaId)) return { ok: false, motivo: 'tema_invalido' };
  const tema = getTema(temaId);
  const dados = getLojaUser(userId);
  if (temaId !== 'padrao' && !dados.owned.includes(temaId)) {
    return { ok: false, motivo: 'nao_possui' };
  }
  dados.equippedTheme = temaId;
  // Equipar aplica o tema INTEIRO: a cor de fundo escolhida antes
  // mascarava o fundo do tema novo (relato 2026-12-11: tema azul
  // equipado, fundo continuava roxo da corFundo — "não pegou").
  // Limpar aqui (com o cooldown) faz o fundo virar o do tema na
  // hora; quem quiser a cor de novo escolhe depois, grátis.
  dados.corFundo = null;
  dados.lastCorFundoChange = null;
  saveLojaUser(userId, dados);
  return { ok: true, tema };
}

function desequiparTema(userId) {
  const dados = getLojaUser(userId);
  dados.equippedTheme = 'padrao';
  // Desequipar = Padrão preto todo: sem cor de fundo residual.
  dados.corFundo = null;
  dados.lastCorFundoChange = null;
  saveLojaUser(userId, dados);
  return { ok: true };
}

// Fundo animado do /perfil (item premium, 1.500 moedas): compra só
// com a carteira, débito + posse num único bloco síncrono, igual aos
// temas. Comprar NÃO equipa sozinho — equipar é grátis e separado.
function comprarFundoAnimado(userId, fundoId) {
  const fundo = getFundoAnimado(fundoId);
  if (!fundo) return { ok: false, motivo: 'fundo_invalido' };
  const dados = getLojaUser(userId);
  if (dados.fundosAnimados.includes(fundoId)) return { ok: false, motivo: 'ja_possui' };
  const carteira = getCarteira(userId);
  if (carteira.moedas < fundo.preco) {
    return { ok: false, motivo: 'sem_saldo', preco: fundo.preco, saldo: carteira.moedas };
  }
  addMoedas(userId, -fundo.preco);
  dados.fundosAnimados.push(fundoId);
  saveLojaUser(userId, dados);
  return { ok: true, fundo, saldoDepois: getCarteira(userId).moedas };
}

// Equipar fundo animado possuído: grátis, um por vez (equipar outro
// troca o atual). Não mexe em tema/banner/cores — o fundo animado é
// só a camada de fundo do /perfil.
function equiparFundoAnimado(userId, fundoId) {
  const fundo = getFundoAnimado(fundoId);
  if (!fundo) return { ok: false, motivo: 'fundo_invalido' };
  const dados = getLojaUser(userId);
  if (!dados.fundosAnimados.includes(fundoId)) {
    return { ok: false, motivo: 'nao_possui' };
  }
  dados.fundoAnimadoEquipado = fundoId;
  saveLojaUser(userId, dados);
  return { ok: true, fundo };
}

// Desequipar: o /perfil volta ao PNG estático de sempre. A posse
// fica — equipar de novo depois é grátis.
function desequiparFundoAnimado(userId) {
  const dados = getLojaUser(userId);
  dados.fundoAnimadoEquipado = null;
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
  COOLDOWN_COR_FUNDO_MS,
  CORES_FUNDO,
  getCorFundo,
  corFundoValida,
  podeTrocarCorFundo,
  setCorFundo,
  CORES_PERFIL,
  getCorPerfil,
  corPerfilValida,
  podeTrocarCorPerfil,
  setCorPerfil,
  setCorBarra,
  setCorCirculo,
  padraoUsuario,
  getLojaUser,
  saveLojaUser,
  getVisualUsuario,
  comprarTema,
  PACOTES_RACAO,
  getPacoteRacao,
  getRacoes,
  comprarRacao,
  consumirRacao,
  equiparTema,
  desequiparTema,
  comprarFundoAnimado,
  equiparFundoAnimado,
  desequiparFundoAnimado,
  setMostrarYuna,
  validarBio,
  setBio,
  removerBio,
};
