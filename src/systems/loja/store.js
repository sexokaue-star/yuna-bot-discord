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
//             racoes: number,
//             bannersComprados: [bannerIds],
//             bannerEquipado: null | 'tema' | 'personalizado' | bannerId,
//             decoracoes: [decorIds], decoracaoEquipada: id | null,
//             presets: [{ id, nome, visual }], slotsPresetComprados: number } }
// bannerEquipado diz QUAL banner o /perfil mostra: null = padrão
// antigo (banner personalizado ativo aparece, compat), 'tema' =
// banner do tema (esconde o personalizado sem apagar o salvo),
// 'personalizado' = o banner salvo, bannerId = banner pronto
// comprado (catalogo.js). Decoração é a moldura do avatar
// (/perfil e /saldo). Presets guardam um retrato do visual inteiro
// (tema, banner, decoração, cores, fundo animado, mostrarYuna):
// 2 slots grátis, slot extra 1.000 moedas, máximo 8 presets.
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
const { getBannerPronto, getDecoracao } = require('./catalogo');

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

// Presets de visual: 2 slots grátis, slot extra 1.000 moedas da
// carteira, teto de 8 presets por usuário.
const PRESETS_GRATIS = 2;
const PRECO_SLOT_PRESET = 1000;
const MAX_PRESETS = 8;
const PRESET_NOME_MIN = 2;
const PRESET_NOME_MAX = 24;

// Nome do preset: 2–24 caracteres, sem menção e sem link (o nome
// aparece no painel da loja). Devolve o nome limpo ou null.
function validarNomePreset(nome) {
  if (typeof nome !== 'string') return null;
  const limpo = nome.replace(/\s+/g, ' ').trim();
  if (limpo.length < PRESET_NOME_MIN || limpo.length > PRESET_NOME_MAX) return null;
  const baixo = limpo.toLowerCase();
  if (limpo.includes('@') || limpo.includes('<') || limpo.includes('>')) return null;
  if (BIO_PROIBIDO.some((p) => baixo.includes(p))) return null;
  return limpo;
}

// Retrato do visual dentro de um preset, saneado campo a campo:
// id fora do catálogo vira o padrão daquele campo, cor fora da
// paleta vira null. Posse NÃO é conferida aqui — preset pode citar
// item que o usuário não possui mais (ou nunca possuiu, dado
// adulterado); quem barra é o aplicarPreset, que ignora o que não
// é possuído e mantém o visual atual naquela parte.
function sanearVisualPreset(visual) {
  const v = visual && typeof visual === 'object' ? visual : {};
  const temaValido = TEMAS.some((t) => t.id === v.equippedTheme);
  let bannerEquipado = null;
  if (v.bannerEquipado === 'tema' || v.bannerEquipado === 'personalizado') {
    bannerEquipado = v.bannerEquipado;
  } else if (typeof v.bannerEquipado === 'string' && v.bannerEquipado !== 'tema'
    && getBannerPronto(v.bannerEquipado)) {
    bannerEquipado = v.bannerEquipado;
  }
  const b = v.customBanner;
  const customBanner = (b && typeof b === 'object' && typeof b.url === 'string' && b.url)
    ? {
      url: b.url,
      tipo: ['png', 'jpg', 'webp'].includes(b.tipo) ? b.tipo : 'png',
      ativo: b.ativo !== false,
    }
    : null;
  // 'personalizado' sem banner salvo não faz sentido: volta ao tema.
  // Com banner salvo, equipado personalizado implica ativo.
  if (bannerEquipado === 'personalizado') {
    if (!customBanner) bannerEquipado = 'tema';
    else customBanner.ativo = true;
  }
  const decoracao = getDecoracao(v.decoracaoEquipada);
  return {
    equippedTheme: temaValido ? v.equippedTheme : 'padrao',
    bannerEquipado,
    customBanner,
    decoracaoEquipada: decoracao && decoracao.id !== 'nenhuma' ? decoracao.id : null,
    corFundo: corFundoValida(v.corFundo) ? v.corFundo.toLowerCase() : null,
    corBarra: corPerfilValida(v.corBarra) ? v.corBarra.toLowerCase() : null,
    corCirculo: corPerfilValida(v.corCirculo) ? v.corCirculo.toLowerCase() : null,
    fundoAnimadoEquipado: getFundoAnimado(v.fundoAnimadoEquipado) ? v.fundoAnimadoEquipado : null,
    mostrarYuna: typeof v.mostrarYuna === 'boolean' ? v.mostrarYuna : true,
  };
}

// Lista de presets saneada: só entradas { id, nome, visual } com
// nome válido, ids únicos, no máximo MAX_PRESETS.
function sanearPresets(lista) {
  if (!Array.isArray(lista)) return [];
  const vistos = new Set();
  const presets = [];
  for (const p of lista) {
    if (!p || typeof p !== 'object') continue;
    if (typeof p.id !== 'string' || !p.id || vistos.has(p.id)) continue;
    const nome = validarNomePreset(p.nome);
    if (!nome) continue;
    vistos.add(p.id);
    presets.push({ id: p.id, nome, visual: sanearVisualPreset(p.visual) });
    if (presets.length >= MAX_PRESETS) break;
  }
  return presets;
}

function padraoUsuario() {
  return { owned: [], equippedTheme: 'padrao', mostrarYuna: true, bio: null, customBanner: null, lastBannerChange: null, corFundo: null, lastCorFundoChange: null, corBarra: null, lastCorBarraChange: null, corCirculo: null, lastCorCirculoChange: null, racoes: 0, fundosAnimados: [], fundoAnimadoEquipado: null, bannersComprados: [], bannerEquipado: null, decoracoes: [], decoracaoEquipada: null, presets: [], slotsPresetComprados: 0 };
}

function getLojaUser(userId) {
  const all = read('loja.json');
  const d = all[userId] ?? {};
  const base = { ...padraoUsuario(), ...d };
  // Temas possuídos: só ids reais do catálogo (o Padrão é grátis e
  // não entra na lista); equipado só vale se for o Padrão ou um
  // tema possuído — dado velho/adulterado não equipa de graça.
  base.owned = Array.isArray(d.owned)
    ? [...new Set(d.owned.filter((id) => id !== 'padrao' && TEMAS.some((t) => t.id === id)))]
    : [];
  base.equippedTheme = d.equippedTheme === 'padrao' || base.owned.includes(d.equippedTheme)
    ? d.equippedTheme
    : 'padrao';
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
  // Banners prontos e decorações (catalogo.js): posse só de ids
  // compráveis reais (os grátis 'tema'/'nenhuma' não são posse).
  base.bannersComprados = Array.isArray(d.bannersComprados)
    ? [...new Set(d.bannersComprados.filter((id) => id !== 'tema' && getBannerPronto(id)))]
    : [];
  base.decoracoes = Array.isArray(d.decoracoes)
    ? [...new Set(d.decoracoes.filter((id) => id !== 'nenhuma' && getDecoracao(id)))]
    : [];
  base.decoracaoEquipada = base.decoracoes.includes(d.decoracaoEquipada)
    ? d.decoracaoEquipada
    : null;
  // Qual banner o /perfil mostra. Migração: dado antigo sem o
  // campo + banner personalizado ativo = 'personalizado' (era o
  // comportamento de sempre); sem banner ativo, null (tema).
  // Equipado inválido/não possuído não dá item grátis: cai para o
  // personalizado ativo, senão para o banner do tema.
  if (d.bannerEquipado === undefined) {
    base.bannerEquipado = base.customBanner?.ativo ? 'personalizado' : null;
  } else if (d.bannerEquipado === null || d.bannerEquipado === 'tema') {
    base.bannerEquipado = d.bannerEquipado;
  } else if (d.bannerEquipado === 'personalizado') {
    base.bannerEquipado = base.customBanner?.ativo ? 'personalizado' : 'tema';
  } else if (base.bannersComprados.includes(d.bannerEquipado)) {
    base.bannerEquipado = d.bannerEquipado;
  } else {
    base.bannerEquipado = base.customBanner?.ativo ? 'personalizado' : 'tema';
  }
  // Presets de visual + slots comprados (teto: MAX_PRESETS no total).
  base.slotsPresetComprados = Number.isFinite(d.slotsPresetComprados)
    ? Math.min(MAX_PRESETS - PRESETS_GRATIS, Math.max(0, Math.floor(d.slotsPresetComprados)))
    : 0;
  base.presets = sanearPresets(d.presets);
  return base;
}

function saveLojaUser(userId, dados) {
  const all = read('loja.json');
  all[userId] = dados;
  write('loja.json', all);
}

// O que os geradores de cartão consultam: tema equipado + Kurova on/off
// + cor de fundo do /perfil (null = fundo do tema equipado)
// + banner pronto equipado (id comprável ou null) e decoração
// equipada (id ou null), já validados pela normalização.
function getVisualUsuario(userId) {
  const d = getLojaUser(userId);
  return {
    tema: getTema(d.equippedTheme),
    mostrarYuna: d.mostrarYuna !== false,
    corFundo: d.corFundo,
    corBarra: d.corBarra,
    corCirculo: d.corCirculo,
    fundoAnimado: d.fundoAnimadoEquipado,
    bannerPronto: d.bannersComprados.includes(d.bannerEquipado) ? d.bannerEquipado : null,
    decoracao: d.decoracaoEquipada,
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

// ---- Banners prontos e decorações (catalogo.js) ----
// Compra só com a carteira, débito + posse num único bloco
// síncrono, saldo revalidado aqui — mesmo desenho dos temas.
// Comprar NÃO equipa sozinho; equipar é grátis e separado. Os
// itens grátis ('tema'/'nenhuma') não são compráveis.

function comprarBannerPronto(userId, bannerId) {
  const banner = getBannerPronto(bannerId);
  if (!banner || banner.id === 'tema') return { ok: false, motivo: 'item_invalido' };
  const dados = getLojaUser(userId);
  if (dados.bannersComprados.includes(bannerId)) return { ok: false, motivo: 'ja_possui' };
  const carteira = getCarteira(userId);
  if (carteira.moedas < banner.preco) {
    return { ok: false, motivo: 'sem_saldo', preco: banner.preco, saldo: carteira.moedas };
  }
  addMoedas(userId, -banner.preco);
  dados.bannersComprados.push(bannerId);
  saveLojaUser(userId, dados);
  return { ok: true, banner, item: banner, saldoDepois: getCarteira(userId).moedas };
}

// Equipar banner pronto possuído, ou 'tema' para voltar ao banner
// do tema. Nunca apaga o banner personalizado salvo: ele continua
// guardado (customBanner) para reaplicar depois, só deixa de ser
// o banner exibido enquanto outro estiver equipado.
function equiparBannerPronto(userId, bannerId) {
  const banner = getBannerPronto(bannerId);
  if (!banner) return { ok: false, motivo: 'item_invalido' };
  const dados = getLojaUser(userId);
  if (bannerId !== 'tema' && !dados.bannersComprados.includes(bannerId)) {
    return { ok: false, motivo: 'nao_possui' };
  }
  dados.bannerEquipado = bannerId;
  saveLojaUser(userId, dados);
  return { ok: true, banner, item: banner, bannerEquipado: dados.bannerEquipado };
}

function comprarDecoracao(userId, decoracaoId) {
  const decoracao = getDecoracao(decoracaoId);
  if (!decoracao || decoracao.id === 'nenhuma') return { ok: false, motivo: 'item_invalido' };
  const dados = getLojaUser(userId);
  if (dados.decoracoes.includes(decoracaoId)) return { ok: false, motivo: 'ja_possui' };
  const carteira = getCarteira(userId);
  if (carteira.moedas < decoracao.preco) {
    return { ok: false, motivo: 'sem_saldo', preco: decoracao.preco, saldo: carteira.moedas };
  }
  addMoedas(userId, -decoracao.preco);
  dados.decoracoes.push(decoracaoId);
  saveLojaUser(userId, dados);
  return { ok: true, decoracao, item: decoracao, saldoDepois: getCarteira(userId).moedas };
}

// Equipar decoração possuída, ou 'nenhuma' para limpar a moldura.
function equiparDecoracao(userId, decoracaoId) {
  const decoracao = getDecoracao(decoracaoId);
  if (!decoracao) return { ok: false, motivo: 'item_invalido' };
  const dados = getLojaUser(userId);
  if (decoracaoId !== 'nenhuma' && !dados.decoracoes.includes(decoracaoId)) {
    return { ok: false, motivo: 'nao_possui' };
  }
  dados.decoracaoEquipada = decoracaoId === 'nenhuma' ? null : decoracaoId;
  saveLojaUser(userId, dados);
  return { ok: true, decoracao, item: decoracao, decoracaoEquipada: dados.decoracaoEquipada };
}

// ---- Presets de visual ----
// Retrato do visual inteiro para trocar de "look" num clique.
// Salvar/aplicar/excluir é grátis; slot além dos 2 grátis custa
// PRECO_SLOT_PRESET, até MAX_PRESETS presets no total.

// Quantos presets o usuário pode ter (2 grátis + slots comprados,
// teto MAX_PRESETS). Aceita o objeto de dados da loja (ou userId).
function limitePresets(dados) {
  const d = typeof dados === 'string' ? getLojaUser(dados) : dados;
  const slots = Number.isFinite(d?.slotsPresetComprados)
    ? Math.max(0, Math.floor(d.slotsPresetComprados))
    : 0;
  return Math.min(MAX_PRESETS, PRESETS_GRATIS + slots);
}

function salvarPreset(userId, nome) {
  const dados = getLojaUser(userId);
  const limite = limitePresets(dados);
  const nomeLimpo = validarNomePreset(nome);
  if (!nomeLimpo) return { ok: false, motivo: 'nome_invalido', limite };
  if (dados.presets.length >= limite) return { ok: false, motivo: 'sem_slot', limite };
  const preset = {
    id: `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    nome: nomeLimpo,
    visual: {
      equippedTheme: dados.equippedTheme,
      bannerEquipado: dados.bannerEquipado,
      customBanner: dados.customBanner
        ? { url: dados.customBanner.url, tipo: dados.customBanner.tipo, ativo: dados.customBanner.ativo }
        : null,
      decoracaoEquipada: dados.decoracaoEquipada,
      corFundo: dados.corFundo,
      corBarra: dados.corBarra,
      corCirculo: dados.corCirculo,
      fundoAnimadoEquipado: dados.fundoAnimadoEquipado,
      mostrarYuna: dados.mostrarYuna,
    },
  };
  dados.presets.push(preset);
  saveLojaUser(userId, dados);
  return { ok: true, preset, limite };
}

// Aplica o retrato: tema/banner/decoração/fundo animado só entram
// se o usuário possuir o item — o que não possui vai para
// `ignorados` ('tema' | 'banner' | 'decoracao' | 'fundoAnimado') e
// o visual atual daquela parte fica como está. Cores já vêm
// saneadas pelas paletas; o banner personalizado do retrato volta
// como estava (url/tipo/ativo), sem custo e sem cooldown — aplicar
// preset não é definir banner novo.
function aplicarPreset(userId, presetId) {
  const dados = getLojaUser(userId);
  const preset = dados.presets.find((p) => p.id === presetId);
  if (!preset) return { ok: false, motivo: 'preset_invalido' };
  const v = preset.visual;
  const ignorados = [];

  if (v.equippedTheme === 'padrao' || dados.owned.includes(v.equippedTheme)) {
    dados.equippedTheme = v.equippedTheme;
  } else {
    ignorados.push('tema');
  }

  const bannerPossuido = v.bannerEquipado === null
    || v.bannerEquipado === 'tema'
    || v.bannerEquipado === 'personalizado'
    || dados.bannersComprados.includes(v.bannerEquipado);
  if (bannerPossuido) {
    dados.bannerEquipado = v.bannerEquipado;
    // Restaura o banner personalizado salvo do retrato (inclusive
    // null: o retrato não tinha banner salvo). updatedAt não faz
    // parte do retrato; mantém o atual quando a URL é a mesma.
    if (v.customBanner) {
      dados.customBanner = {
        url: v.customBanner.url,
        tipo: v.customBanner.tipo,
        updatedAt: dados.customBanner?.url === v.customBanner.url
          ? dados.customBanner.updatedAt
          : null,
        ativo: v.customBanner.ativo,
      };
    } else {
      dados.customBanner = null;
    }
  } else {
    ignorados.push('banner');
  }

  if (!v.decoracaoEquipada || dados.decoracoes.includes(v.decoracaoEquipada)) {
    dados.decoracaoEquipada = v.decoracaoEquipada;
  } else {
    ignorados.push('decoracao');
  }

  if (!v.fundoAnimadoEquipado || dados.fundosAnimados.includes(v.fundoAnimadoEquipado)) {
    dados.fundoAnimadoEquipado = v.fundoAnimadoEquipado;
  } else {
    ignorados.push('fundoAnimado');
  }

  dados.corFundo = v.corFundo;
  dados.corBarra = v.corBarra;
  dados.corCirculo = v.corCirculo;
  dados.mostrarYuna = v.mostrarYuna;
  saveLojaUser(userId, dados);
  return { ok: true, preset, ignorados };
}

function excluirPreset(userId, presetId) {
  const dados = getLojaUser(userId);
  const preset = dados.presets.find((p) => p.id === presetId);
  if (!preset) return { ok: false, motivo: 'preset_invalido' };
  dados.presets = dados.presets.filter((p) => p.id !== presetId);
  saveLojaUser(userId, dados);
  return { ok: true, preset };
}

// Slot extra de preset: carteira, débito + slot síncronos. No teto
// (MAX_PRESETS), motivo 'limite_maximo' sem debitar nada.
function comprarSlotPreset(userId) {
  const dados = getLojaUser(userId);
  if (limitePresets(dados) >= MAX_PRESETS) {
    return { ok: false, motivo: 'limite_maximo', limite: MAX_PRESETS };
  }
  const carteira = getCarteira(userId);
  if (carteira.moedas < PRECO_SLOT_PRESET) {
    return { ok: false, motivo: 'sem_saldo', preco: PRECO_SLOT_PRESET, saldo: carteira.moedas };
  }
  addMoedas(userId, -PRECO_SLOT_PRESET);
  dados.slotsPresetComprados += 1;
  saveLojaUser(userId, dados);
  return {
    ok: true,
    preco: PRECO_SLOT_PRESET,
    slotsPresetComprados: dados.slotsPresetComprados,
    limite: limitePresets(dados),
    saldoDepois: getCarteira(userId).moedas,
  };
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
  comprarBannerPronto,
  equiparBannerPronto,
  comprarDecoracao,
  equiparDecoracao,
  PRESETS_GRATIS,
  PRECO_SLOT_PRESET,
  MAX_PRESETS,
  limitePresets,
  salvarPreset,
  aplicarPreset,
  excluirPreset,
  comprarSlotPreset,
  setMostrarYuna,
  validarBio,
  setBio,
  removerBio,
};
