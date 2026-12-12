// Banner personalizado do /perfil: o usuário escolhe a imagem por
// URL ou enviando o arquivo, o bot copia para o GitHub (assets/
// banners/<userId>.<ext>) e o /perfil carrega pela URL raw — o disco
// do Render é temporário, então o GitHub é onde o banner sobrevive
// a deploys. Preço: 150 moedas da CARTEIRA por banner NOVO; remover
// e reaplicar um banner já salvo é grátis. Cooldown de 1h entre
// definições de banner novo (global por usuário).
// A cobrança acontece DEPOIS do upload: se o GitHub falhar, nada é
// debitado. O débito + salvamento é um bloco síncrono (igual à loja),
// revalidando cooldown e saldo na hora — sem await no meio.
// Validação: magic bytes (não só extensão), PNG/JPG/WEBP, máx. 5MB,
// dimensões entre 800×200 e 4000×4000 (lidas do cabeçalho do arquivo).
const { getCarteira, addMoedas } = require('../../database/economy');
const {
  enviarBufferParaGitHub,
  apagarDoGitHub,
  urlRawGitHub,
  enfileirarEnvio,
} = require('../../utils/github');
const { getLojaUser, saveLojaUser } = require('./store');

const PRECO_BANNER = 150;
const COOLDOWN_BANNER_MS = 60 * 60 * 1000; // 1 hora
const CONFIRMAR_TTL_MS = 5 * 60 * 1000; // confirmação expira em 5 min
const MAX_BYTES = 5 * 1024 * 1024; // 5MB
const MIN_LARGURA = 800;
const MIN_ALTURA = 200;
const MAX_DIMENSAO = 4000;
const DOWNLOAD_TIMEOUT_MS = 10_000;

function caminhoRepoBanner(userId, tipo) {
  return `assets/banners/${userId}.${tipo}`;
}

// ---- Validação de imagem (magic bytes + dimensões do cabeçalho) ----

function detectarTipo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (
    buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
    && buffer[4] === 0x0d && buffer[5] === 0x0a && buffer[6] === 0x1a && buffer[7] === 0x0a
  ) return 'png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

function dimensoesPng(buf) {
  if (buf.length < 24) return null;
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
}

function dimensoesJpg(buf) {
  // Percorre os marcadores até um SOF (que carrega largura/altura).
  let off = 2;
  while (off + 9 < buf.length) {
    if (buf[off] !== 0xff) return null;
    const marcador = buf[off + 1];
    if (marcador === 0xd8 || marcador === 0xd9 || marcador === 0x01 || (marcador >= 0xd0 && marcador <= 0xd7)) {
      off += 2;
      continue;
    }
    const tamanho = buf.readUInt16BE(off + 2);
    if (tamanho < 2 || off + 2 + tamanho > buf.length) return null;
    const ehSof = marcador >= 0xc0 && marcador <= 0xcf
      && marcador !== 0xc4 && marcador !== 0xc8 && marcador !== 0xcc;
    if (ehSof) {
      return { largura: buf.readUInt16BE(off + 7), altura: buf.readUInt16BE(off + 5) };
    }
    off += 2 + tamanho;
  }
  return null;
}

function dimensoesWebp(buf) {
  if (buf.length < 12) return null;
  const formato = buf.toString('ascii', 12, 16);
  if (formato === 'VP8X') {
    if (buf.length < 30) return null;
    return {
      largura: (buf.readUIntLE(24, 3) ?? 0) + 1,
      altura: (buf.readUIntLE(27, 3) ?? 0) + 1,
    };
  }
  if (formato === 'VP8L') {
    if (buf.length < 25) return null;
    const v = buf.readUInt32LE(21);
    return { largura: (v & 0x3fff) + 1, altura: ((v >> 14) & 0x3fff) + 1 };
  }
  if (formato === 'VP8 ') {
    if (buf.length < 30) return null;
    return {
      largura: buf.readUInt16LE(26) & 0x3fff,
      altura: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  return null;
}

function lerDimensoes(buffer, tipo) {
  try {
    if (tipo === 'png') return dimensoesPng(buffer);
    if (tipo === 'jpg') return dimensoesJpg(buffer);
    if (tipo === 'webp') return dimensoesWebp(buffer);
  } catch {
    return null;
  }
  return null;
}

// Devolve { ok, tipo, largura, altura, bytes } ou { ok: false, motivo }.
// Motivos: vazio, grande_demais, tipo_invalido, imagem_invalida,
// dimensoes_pequenas, dimensoes_grandes.
function validarImagem(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return { ok: false, motivo: 'vazio' };
  if (buffer.length > MAX_BYTES) return { ok: false, motivo: 'grande_demais', bytes: buffer.length };
  const tipo = detectarTipo(buffer);
  if (!tipo) return { ok: false, motivo: 'tipo_invalido' };
  const dim = lerDimensoes(buffer, tipo);
  if (!dim || !dim.largura || !dim.altura) return { ok: false, motivo: 'imagem_invalida' };
  if (dim.largura < MIN_LARGURA || dim.altura < MIN_ALTURA) {
    return { ok: false, motivo: 'dimensoes_pequenas', largura: dim.largura, altura: dim.altura };
  }
  if (dim.largura > MAX_DIMENSAO || dim.altura > MAX_DIMENSAO) {
    return { ok: false, motivo: 'dimensoes_grandes', largura: dim.largura, altura: dim.altura };
  }
  return { ok: true, tipo, largura: dim.largura, altura: dim.altura, bytes: buffer.length };
}

// ---- Download (URL ou anexo do Discord) com timeout e teto de 5MB ----

async function baixarImagem(url) {
  let res;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS),
      headers: { 'User-Agent': 'KurovaBot/1.0' },
    });
  } catch {
    return { ok: false, motivo: 'baixar_falhou' };
  }
  if (!res.ok) return { ok: false, motivo: 'baixar_falhou', status: res.status };
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.startsWith('image/')) return { ok: false, motivo: 'tipo_invalido' };
  const declarado = Number(res.headers.get('content-length'));
  if (Number.isFinite(declarado) && declarado > MAX_BYTES) {
    return { ok: false, motivo: 'grande_demais' };
  }
  try {
    if (!res.body) {
      const ab = await res.arrayBuffer();
      if (ab.byteLength > MAX_BYTES) return { ok: false, motivo: 'grande_demais' };
      return { ok: true, buffer: Buffer.from(ab) };
    }
    const reader = res.body.getReader();
    const partes = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_BYTES) {
        try { await reader.cancel(); } catch {}
        return { ok: false, motivo: 'grande_demais' };
      }
      partes.push(value);
    }
    return { ok: true, buffer: Buffer.concat(partes) };
  } catch {
    return { ok: false, motivo: 'baixar_falhou' };
  }
}

// ---- Upload para o GitHub (usa o token que já existe no ambiente) ----

async function enviarBanner(userId, buffer, tipo) {
  const caminho = caminhoRepoBanner(userId, tipo);
  const ok = await enfileirarEnvio(() => enviarBufferParaGitHub(
    buffer,
    caminho,
    `Banner personalizado de ${userId}`,
    'banner',
  ));
  if (!ok) return { ok: false };
  // Tipo mudou desde o banner anterior? Apaga o arquivo antigo
  // (best-effort: se ficar para trás, não quebra nada).
  const dados = getLojaUser(userId);
  const antigo = dados.customBanner;
  if (antigo?.tipo && antigo.tipo !== tipo) {
    enfileirarEnvio(() => apagarDoGitHub(caminhoRepoBanner(userId, antigo.tipo), 'banner'));
  }
  return { ok: true, url: urlRawGitHub(caminho) };
}

// ---- Cooldown (1h entre definições de banner novo) ----

function podeDefinir(userId, agora = Date.now()) {
  const dados = getLojaUser(userId);
  const ultimo = dados.lastBannerChange ?? null;
  if (typeof ultimo === 'number' && agora - ultimo < COOLDOWN_BANNER_MS) {
    return { ok: false, faltaMs: COOLDOWN_BANNER_MS - (agora - ultimo) };
  }
  return { ok: true };
}

function formatarTempoRestante(ms) {
  const totalSeg = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSeg / 3600);
  const m = Math.floor((totalSeg % 3600) / 60);
  const s = totalSeg % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  if (m > 0) return `${m}min ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}

// ---- Cobrança + salvamento (bloco síncrono, sem await no meio) ----
// SEMPRE chamar depois do upload: se o GitHub falhar, nada é debitado.
// Revalida cooldown e saldo na hora; se travar aqui, nada muda.

function aplicarBannerNovo(userId, url, tipo, agora = Date.now()) {
  const dados = getLojaUser(userId);
  const ultimo = dados.lastBannerChange ?? null;
  if (typeof ultimo === 'number' && agora - ultimo < COOLDOWN_BANNER_MS) {
    return { ok: false, motivo: 'cooldown', faltaMs: COOLDOWN_BANNER_MS - (agora - ultimo) };
  }
  const carteira = getCarteira(userId);
  if (carteira.moedas < PRECO_BANNER) {
    return { ok: false, motivo: 'sem_saldo', preco: PRECO_BANNER, saldo: carteira.moedas };
  }
  addMoedas(userId, -PRECO_BANNER);
  dados.customBanner = { url, tipo, updatedAt: agora, ativo: true };
  // Banner novo vira o banner exibido, mesmo se um banner pronto
  // (ou o do tema) estava equipado.
  dados.bannerEquipado = 'personalizado';
  dados.lastBannerChange = agora;
  saveLojaUser(userId, dados);
  return { ok: true, saldoDepois: getCarteira(userId).moedas };
}

// Remover é grátis e não entra no cooldown: só desativa o banner
// (o arquivo salvo continua no GitHub para reaplicar depois). Se
// ele era o banner exibido, o /perfil volta ao banner do tema —
// banner pronto equipado continua equipado, sem ser tocado.
function removerBanner(userId) {
  const dados = getLojaUser(userId);
  if (!dados.customBanner) return { ok: false, motivo: 'sem_banner' };
  if (!dados.customBanner.ativo && dados.bannerEquipado !== 'personalizado') {
    return { ok: false, motivo: 'ja_removido' };
  }
  dados.customBanner.ativo = false;
  if (dados.bannerEquipado === 'personalizado') dados.bannerEquipado = 'tema';
  saveLojaUser(userId, dados);
  return { ok: true };
}

// Reaplicar um banner já salvo também é grátis e sem cooldown:
// reativa e volta a ser o banner exibido (mesmo se estava ativo
// mas escondido atrás de um banner pronto ou do tema).
function reaplicarBanner(userId) {
  const dados = getLojaUser(userId);
  if (!dados.customBanner) return { ok: false, motivo: 'sem_banner' };
  if (dados.customBanner.ativo && dados.bannerEquipado === 'personalizado') {
    return { ok: false, motivo: 'ja_ativo' };
  }
  dados.customBanner.ativo = true;
  dados.bannerEquipado = 'personalizado';
  saveLojaUser(userId, dados);
  return { ok: true, url: dados.customBanner.url };
}

// URL do banner personalizado exibido (null = banner pronto ou do
// tema). Só devolve a URL se o banner salvo está ativo E é o
// equipado ('personalizado', ou ausente/null nos dados antigos).
// O /perfil usa isso; se a imagem não carregar, cai para o banner
// pronto equipado ou o do tema.
function getBannerAtivo(userId) {
  const dados = getLojaUser(userId);
  const b = dados.customBanner;
  if (!b || !b.ativo || typeof b.url !== 'string') return null;
  if (dados.bannerEquipado !== 'personalizado'
    && dados.bannerEquipado !== null
    && dados.bannerEquipado !== undefined) return null;
  return b.url;
}

// ---- Confirmações pendentes (5 min, em memória) ----
// O botão Confirmar só carrega userId + ts; a URL da imagem fica
// aqui (customId tem no máximo 100 caracteres e não cabe URL).
const pendentes = new Map();

function criarPendente(userId, dados) {
  const ts = Date.now();
  if (pendentes.size > 200) {
    const maisAntigo = [...pendentes.keys()][0];
    pendentes.delete(maisAntigo);
  }
  pendentes.set(`${userId}:${ts}`, { ...dados, ts });
  return ts;
}

function pegarPendente(userId, ts) {
  const p = pendentes.get(`${userId}:${ts}`);
  if (!p) return null;
  if (Date.now() - p.ts > CONFIRMAR_TTL_MS) {
    pendentes.delete(`${userId}:${ts}`);
    return null;
  }
  return p;
}

function consumirPendente(userId, ts) {
  const p = pegarPendente(userId, ts);
  if (p) pendentes.delete(`${userId}:${ts}`);
  return p;
}

module.exports = {
  PRECO_BANNER,
  COOLDOWN_BANNER_MS,
  CONFIRMAR_TTL_MS,
  MAX_BYTES,
  MIN_LARGURA,
  MIN_ALTURA,
  MAX_DIMENSAO,
  caminhoRepoBanner,
  detectarTipo,
  lerDimensoes,
  validarImagem,
  baixarImagem,
  enviarBanner,
  podeDefinir,
  formatarTempoRestante,
  aplicarBannerNovo,
  removerBanner,
  reaplicarBanner,
  getBannerAtivo,
  criarPendente,
  pegarPendente,
  consumirPendente,
};
