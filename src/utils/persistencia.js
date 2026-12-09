// Persistência de TODOS os dados da Yuna no GitHub, para o bot
// sobreviver a deploys e desligamentos do Render (disco temporário)
// sem perder XP, moedas, daily, cooldowns ou histórico.
// Como funciona:
// - Toda escrita em disco (db.write) marca o arquivo como sujo.
// - A cada 60 segundos os arquivos sujos são enviados ao GitHub.
// - Ao receber SIGTERM/SIGINT (desligamento ou novo deploy) faz um
//   envio final antes de sair (com limite de 20s).
// - Ao ligar, baixa do GitHub o que não existe localmente.
// Arquivos com backup próprio (config.json, lembretes.json) não entram
// aqui, para não haver dois envios do mesmo arquivo.
// Se o GITHUB_TOKEN não estiver configurado ou o GitHub falhar, o bot
// continua funcionando normal — só registra o erro no log.
const path = require('node:path');
const { baixarDoGitHub, enviarParaGitHub, enfileirarEnvio } = require('./github');

const ARQUIVOS = [
  { local: 'levels.json', repo: 'data/levels.json', rotulo: 'níveis', msg: 'Backup dos níveis (XP)' },
  { local: 'economia.json', repo: 'data/economia.json', rotulo: 'economia', msg: 'Backup da economia (moedas)' },
  { local: 'daily.json', repo: 'data/daily.json', rotulo: 'daily', msg: 'Backup do daily' },
  { local: 'eco-cooldown.json', repo: 'data/eco-cooldown.json', rotulo: 'eco-cooldown', msg: 'Backup dos cooldowns da economia' },
  { local: 'xp-cooldown.json', repo: 'data/xp-cooldown.json', rotulo: 'xp-cooldown', msg: 'Backup dos cooldowns de XP' },
  { local: 'userinfo.json', repo: 'data/userinfo.json', rotulo: 'userinfo', msg: 'Backup do histórico do /userinfo' },
  { local: 'jobs.json', repo: 'data/jobs.json', rotulo: 'trabalhos', msg: 'Backup dos trabalhos (profissões)' },
];
const INTERVALO_MS = 60_000;
const LIMITE_DESLIGAR_MS = 20_000;

const sujos = new Set();
let timer = null;
let desligarInstalado = false;

function caminhoLocal(nome) {
  return path.join(__dirname, '..', 'data', nome);
}

function arquivoDe(nome) {
  return ARQUIVOS.find((a) => a.local === nome);
}

// Chamado a cada db.write; só marca os arquivos da lista.
function marcarSujo(nome) {
  if (arquivoDe(nome)) sujos.add(nome);
}

function listarSujos() {
  return [...sujos];
}

// Envia os arquivos sujos. Quem falhar volta para a lista (tenta no
// próximo ciclo). Devolve true quando tudo foi enviado.
async function flush() {
  if (sujos.size === 0) return true;
  const lista = [...sujos];
  sujos.clear();
  let ok = true;
  for (const nome of lista) {
    const a = arquivoDe(nome);
    const enviado = await enviarParaGitHub(caminhoLocal(nome), a.repo, a.msg, a.rotulo);
    if (!enviado) {
      sujos.add(nome);
      ok = false;
    }
  }
  return ok;
}

function flushEnfileirado() {
  enfileirarEnvio(flush);
}

// Restaura do GitHub o que não existe localmente.
async function restaurar() {
  for (const a of ARQUIVOS) {
    await baixarDoGitHub(caminhoLocal(a.local), a.repo, a.rotulo).catch(() => {});
  }
}

function iniciar() {
  if (timer) return;
  timer = setInterval(flushEnfileirado, INTERVALO_MS);
  timer.unref?.();
  console.log('[persistencia] Backup automático iniciado (a cada 60s).');
}

// Envio final ao desligar. O timeout evita que o processo trave
// se o GitHub estiver lento (o Render mata o processo depois).
async function flushFinal() {
  if (sujos.size === 0) return;
  console.log('[persistencia] Enviando backup final antes de desligar...');
  const timeout = new Promise((resolve) => setTimeout(resolve, LIMITE_DESLIGAR_MS));
  await Promise.race([flush(), timeout]);
  console.log('[persistencia] Backup final concluído.');
}

function instalarDesligamento() {
  if (desligarInstalado) return;
  desligarInstalado = true;
  const aoDesligar = () => {
    flushFinal().finally(() => process.exit(0));
  };
  process.once('SIGTERM', aoDesligar);
  process.once('SIGINT', aoDesligar);
}

module.exports = {
  ARQUIVOS,
  marcarSujo,
  listarSujos,
  flush,
  flushEnfileirado,
  restaurar,
  iniciar,
  instalarDesligamento,
};
