// Backup no GitHub: baixa e envia arquivos JSON do repositório.
// O disco do Render é temporário (cada deploy/spin-down apaga tudo),
// então os dados da Kurova vivem também no GitHub (pasta data/ do repo).
// Usa o token GITHUB_TOKEN do Render (só Contents leitura/escrita
// neste repositório). Envios vão numa fila única para não conflitar
// no SHA do arquivo. Nada aqui derruba o bot se falhar: só registra.
const fs = require('node:fs');
const path = require('node:path');

const REPO = 'sexokaue-star/yuna-bot-discord';
let pushChain = Promise.resolve();

function temToken() {
  return !!process.env.GITHUB_TOKEN;
}

// Baixa o arquivo do GitHub quando não existe localmente — ou quando
// o arquivo local está vazio (`{}`), como o src/data/loja.json que
// foi enviado ao repo como loja inicial vazia: sem isso, o restore
// pula o arquivo e o bot perde temas, bio e banner a cada deploy.
// Arquivo local COM dados nunca é sobrescrito: ele pode ser mais
// novo que o backup (escrito há menos de 60s, antes do flush).
// Devolve true se restaurou, false se já existia com dados ou não achou.
async function baixarDoGitHub(caminhoLocal, caminhoRepo, rotulo) {
  if (fs.existsSync(caminhoLocal)) {
    try {
      const atual = JSON.parse(fs.readFileSync(caminhoLocal, 'utf8'));
      if (atual && typeof atual === 'object' && Object.keys(atual).length > 0) return false;
    } catch {
      // Arquivo local inválido: restaura do backup.
    }
  }
  try {
    const res = await fetch(`https://raw.githubusercontent.com/${REPO}/main/${caminhoRepo}`);
    if (!res.ok) {
      console.log(`[${rotulo}] Backup no GitHub não encontrado (HTTP ${res.status}) — começando do zero.`);
      return false;
    }
    const texto = await res.text();
    JSON.parse(texto);
    fs.mkdirSync(path.dirname(caminhoLocal), { recursive: true });
    fs.writeFileSync(caminhoLocal, texto);
    console.log(`📥 [${rotulo}] restaurado do GitHub.`);
    return true;
  } catch {
    return false;
  }
}

// Envia o arquivo local para o GitHub (cria ou atualiza).
// Devolve true se salvou, false se não tinha token, não existia
// localmente ou o GitHub recusou.
async function enviarParaGitHub(caminhoLocal, caminhoRepo, mensagemCommit, rotulo) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error(`[${rotulo}] GITHUB_TOKEN não configurado — não será salvo no GitHub e some a cada deploy.`);
    return false;
  }
  if (!fs.existsSync(caminhoLocal)) return false;
  const conteudo = fs.readFileSync(caminhoLocal, 'utf8');
  try {
    const atual = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    const dados = atual.ok ? await atual.json() : null;
    const body = {
      message: mensagemCommit,
      content: Buffer.from(conteudo).toString('base64'),
    };
    if (dados?.sha) body.sha = dados.sha;
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error(`[${rotulo}] Não consegui salvar no GitHub: HTTP ${res.status}`);
      return false;
    }
    console.log(`📤 [${rotulo}] salvo no GitHub.`);
    return true;
  } catch (err) {
    console.error(`[${rotulo}] Não consegui salvar no GitHub:`, err.message);
    return false;
  }
}

// Envia um Buffer (ex.: imagem de banner) para o GitHub (cria ou
// atualiza). Mesma autenticação e mesmo repositório do backup de
// dados. Devolve true se salvou, false caso contrário.
async function enviarBufferParaGitHub(buffer, caminhoRepo, mensagemCommit, rotulo) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error(`[${rotulo}] GITHUB_TOKEN não configurado — o arquivo não será salvo no GitHub.`);
    return false;
  }
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
  try {
    const atual = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    const dados = atual.ok ? await atual.json() : null;
    const body = {
      message: mensagemCommit,
      content: buffer.toString('base64'),
    };
    if (dados?.sha) body.sha = dados.sha;
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      console.error(`[${rotulo}] Não consegui salvar no GitHub: HTTP ${res.status}`);
      return false;
    }
    console.log(`📤 [${rotulo}] salvo no GitHub.`);
    return true;
  } catch (err) {
    console.error(`[${rotulo}] Não consegui salvar no GitHub:`, err.message);
    return false;
  }
}

// Apaga um arquivo do GitHub (best-effort: um arquivo antigo que
// ficar para trás não quebra nada, então falha silenciosa).
async function apagarDoGitHub(caminhoRepo, rotulo) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) return false;
  try {
    const atual = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (!atual.ok) return false;
    const dados = await atual.json();
    if (!dados?.sha) return false;
    const res = await fetch(`https://api.github.com/repos/${REPO}/contents/${caminhoRepo}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
      body: JSON.stringify({ message: `Remove ${caminhoRepo}`, sha: dados.sha }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

// URL pública (raw) de um arquivo do repositório — é por ela que o
// gerador do /perfil carrega o banner personalizado.
function urlRawGitHub(caminhoRepo) {
  return `https://raw.githubusercontent.com/${REPO}/main/${caminhoRepo}`;
}

// Enfileira um envio (ou qualquer função async) para rodar em série.
function enfileirarEnvio(fn) {
  pushChain = pushChain.then(fn).catch(() => {});
  return pushChain;
}

module.exports = { temToken, baixarDoGitHub, enviarParaGitHub, enviarBufferParaGitHub, apagarDoGitHub, urlRawGitHub, enfileirarEnvio };
