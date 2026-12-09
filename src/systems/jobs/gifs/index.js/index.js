// GIFs animados do trabalho: arquivos reais em
// assets/gifs/jobs/<profissao>/, um GIF por arquivo, sorteado a cada
// trabalho. Sem GIF na pasta (ou com o arquivo corrompido), o comando
// usa o GIF de outra profissão; sem nenhum GIF, trabalha sem imagem —
// nunca trava o comando.
// Validação: o arquivo precisa ser um GIF de verdade (cabeçalho GIF87a
// ou GIF89a) e ANIMADO (2+ quadros). A contagem de quadros usa um
// parser mínimo do formato GIF, sem depender de biblioteca externa.
// YUNA_GIFS_DIR existe só para os testes apontarem uma pasta temporária.
const fs = require('node:fs');
const path = require('node:path');

const PASTA_PADRAO = path.join(__dirname, '..', '..', '..', '..', 'assets', 'gifs', 'jobs');
const MAX_TAMANHO = 8 * 1024 * 1024; // 8 MB — limite seguro de anexo

function pastaBase() {
  return process.env.YUNA_GIFS_DIR || PASTA_PADRAO;
}

// Conta os quadros (image descriptors) de um GIF. Devolve 0 quando o
// arquivo não é um GIF válido.
function contarQuadros(buf) {
  if (!buf || buf.length < 13) return 0;
  const cabecalho = buf.toString('ascii', 0, 6);
  if (cabecalho !== 'GIF87a' && cabecalho !== 'GIF89a') return 0;
  // Logical Screen Descriptor (7 bytes) + possível tabela de cores global.
  let i = 13;
  const packed = buf[10];
  if (packed & 0x80) i += 3 * (1 << ((packed & 0x07) + 1));
  let quadros = 0;
  while (i < buf.length) {
    const b = buf[i];
    if (b === 0x3b) break; // trailer — fim do GIF
    if (b === 0x2c) {
      // Image Descriptor: 10 bytes + possível tabela de cores local.
      quadros += 1;
      i += 1;
      if (i + 9 >= buf.length) break;
      const p = buf[i + 8];
      i += 9;
      if (p & 0x80) i += 3 * (1 << ((p & 0x07) + 1));
      // Dados da imagem: sub-blocos até o terminador 0x00.
      i += 1; // LZW minimum code size
      while (i < buf.length && buf[i] !== 0) i += 1 + buf[i];
      i += 1;
    } else if (b === 0x21) {
      // Extensão: rótulo + sub-blocos até o terminador 0x00.
      i += 2;
      while (i < buf.length && buf[i] !== 0) i += 1 + buf[i];
      i += 1;
    } else {
      break; // byte inesperado — arquivo inválido
    }
  }
  return quadros;
}

function ehGifAnimado(caminho) {
  try {
    const stat = fs.statSync(caminho);
    if (!stat.isFile() || stat.size > MAX_TAMANHO) return false;
    const buf = fs.readFileSync(caminho);
    return contarQuadros(buf) >= 2;
  } catch {
    return false;
  }
}

// GIFs válidos da pasta de uma profissão. O resultado é guardado em
// cache por pasta (os arquivos só mudam com deploy).
const cachePastas = new Map();

function listarGifs(profissaoId, base = pastaBase()) {
  const pasta = path.join(base, profissaoId);
  if (cachePastas.has(pasta)) return cachePastas.get(pasta);
  let lista = [];
  try {
    lista = fs
      .readdirSync(pasta)
      .filter((f) => f.toLowerCase().endsWith('.gif'))
      .map((f) => ({ nome: f, caminho: path.join(pasta, f) }))
      .filter((g) => ehGifAnimado(g.caminho))
      .sort((a, b) => a.nome.localeCompare(b.nome));
  } catch {
    lista = [];
  }
  cachePastas.set(pasta, lista);
  return lista;
}

function limparCache() {
  cachePastas.clear();
}

// Sorteia um GIF da profissão, sem repetir o último do usuário. Se a
// pasta estiver vazia, usa o GIF de outra profissão qualquer; sem
// nenhum GIF no disco, devolve null (o comando segue sem imagem).
function escolherGif(profissaoId, ultimoGif, base = pastaBase()) {
  const daProfissao = listarGifs(profissaoId, base);
  const candidatos = daProfissao.length > 1
    ? daProfissao.filter((g) => g.nome !== ultimoGif)
    : daProfissao;
  if (candidatos.length > 0) {
    return candidatos[Math.floor(Math.random() * candidatos.length)];
  }
  // Fallback: qualquer outra profissão com GIF válido.
  let outras = [];
  try {
    outras = fs
      .readdirSync(base, { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name !== profissaoId)
      .flatMap((e) => listarGifs(e.name, base));
  } catch {
    outras = [];
  }
  if (outras.length === 0) return null;
  return outras[Math.floor(Math.random() * outras.length)];
}

module.exports = { PASTA_PADRAO, pastaBase, contarQuadros, ehGifAnimado, listarGifs, escolherGif, limparCache };
