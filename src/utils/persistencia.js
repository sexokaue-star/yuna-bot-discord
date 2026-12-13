// Persistência de TODOS os dados da Kurova no GitHub, para o bot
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
const github = require('./github');

const ARQUIVOS = [
  { local: 'levels.json', repo: 'data/levels.json', rotulo: 'níveis', msg: 'Backup dos níveis (XP)' },
  { local: 'economia.json', repo: 'data/economia.json', rotulo: 'economia', msg: 'Backup da economia (moedas)' },
  { local: 'daily.json', repo: 'data/daily.json', rotulo: 'daily', msg: 'Backup do daily' },
  { local: 'eco-cooldown.json', repo: 'data/eco-cooldown.json', rotulo: 'eco-cooldown', msg: 'Backup dos cooldowns de economia' },
  { local: 'xp-cooldown.json', repo: 'data/xp-cooldown.json', rotulo: 'xp-cooldown', msg: 'Backup dos cooldowns de XP' },
  { local: 'userinfo.json', repo: 'data/userinfo.json', rotulo: 'userinfo', msg: 'Backup do histórico do /userinfo' },
  { local: 'jobs.json', repo: 'data/jobs.json', rotulo: 'trabalhos', msg: 'Backup dos trabalhos (profissões)' },
  { local: 'yunapay.json', repo: 'data/yunapay.json', rotulo: 'yunapay', msg: 'Backup de transferências e solicitações' },
  { local: 'yunapay-config.json', repo: 'data/yunapay-config.json', rotulo: 'yunapay-config', msg: 'Backup dos limites de transferências' },
  { local: 'arena.json', repo: 'data/arena.json', rotulo: 'arena', msg: 'Backup da Arena (duelos, campeonatos, ranking)' },
  { local: 'loja.json', repo: 'data/loja.json', rotulo: 'loja', msg: 'Backup da loja (temas, bios e Kurova no fundo)' },
  { local: 'logs.json', repo: 'data/logs.json', rotulo: 'logs', msg: 'Backup dos logs (config por servidor e histórico)' },
  { local: 'dono.json', repo: 'data/dono.json', rotulo: 'dono', msg: 'Backup do painel do dono (opções e pedidos pro Xodó)' },
  { local: 'afk.json', repo: 'data/afk.json', rotulo: 'afk', msg: 'Backup do AFK por servidor' },
  { local: 'eco-novos.json', repo: 'data/eco-novos.json', rotulo: 'eco-novos', msg: 'Backup dos comandos novos de economia (cooldowns, prisão e rep)' },
  { local: 'investimento.json', repo: 'data/investimento.json', rotulo: 'investimento', msg: 'Backup da bolsa (posições de investimento)' },
  { local: 'warn.json', repo: 'data/warn.json', rotulo: 'warn', msg: 'Backup das advertências por servidor' },
  { local: 'moderacao.json', repo: 'data/moderacao.json', rotulo: 'moderacao', msg: 'Backup da moderação (canais trancados e banimentos temporários)' },
  { local: 'pet.json', repo: 'data/pet.json', rotulo: 'pet', msg: 'Backup dos pets dos usuários' },
  { local: 'missoes.json', repo: 'data/missoes.json', rotulo: 'missoes', msg: 'Backup das missões diárias' },
  { local: 'casamento.json', repo: 'data/casamento.json', rotulo: 'casamento', msg: 'Backup dos casamentos dos usuários' },
  { local: 'cla.json', repo: 'data/cla.json', rotulo: 'cla', msg: 'Backup dos clãs e convites' },
  { local: 'pd.json', repo: 'data/pd.json', rotulo: 'pd', msg: 'Backup do PD/Lady por servidor' },
  { local: 'tickets.json', repo: 'data/tickets.json', rotulo: 'tickets', msg: 'Backup dos tickets por servidor (config e abertos)' },
  { local: 'paineis.json', repo: 'data/paineis.json', rotulo: 'paineis', msg: 'Backup dos painéis do servidor (boas-vindas, regras, novidades, suporte)' },
];
const INTERVALO_MS = 60_000;
const LIMITE_DESLIGAR_MS = 20_000;

const sujos = new Set();
let timer = null;
let desligarInstalado = false;
// Quando o último arquivo foi salvo com sucesso nesta sessão
// (null = nenhum ainda). É o que o /ping mostra como status da
// database — sem expor token, repositório nem URLs.
let ultimoBackupEm = null;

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
    const enviado = await github.enviarParaGitHub(caminhoLocal(nome), a.repo, a.msg, a.rotulo);
    if (enviado) ultimoBackupEm = Date.now();
    if (!enviado) {
      sujos.add(nome);
      ok = false;
    }
  }
  return ok;
}

function flushEnfileirado() {
  github.enfileirarEnvio(flush);
}

// Restaura do GitHub o que não existe localmente.
async function restaurar() {
  for (const a of ARQUIVOS) {
    await github.baixarDoGitHub(caminhoLocal(a.local), a.repo, a.rotulo).catch(() => {});
  }
}

// Liga o backup automático: envio a cada 60s + envio final ao desligar.
function iniciar() {
  if (timer) return;
  timer = setInterval(flushEnfileirado, INTERVALO_MS);
  if (typeof timer.unref === 'function') timer.unref();
  if (!desligarInstalado) {
    desligarInstalado = true;
    const desligar = async () => {
      console.log('💾 Salvando dados antes de desligar...');
      try {
        await Promise.race([
          flush(),
          new Promise((r) => setTimeout(r, LIMITE_DESLIGAR_MS)),
        ]);
      } catch {}
      process.exit(0);
    };
    process.once('SIGTERM', desligar);
    process.once('SIGINT', desligar);
  }
}

// Status da database para exibição (ex.: /ping). Só fatos medidos:
// ativa = backup automático ligado e configurado; ultimoBackupEm =
// último salvamento com sucesso nesta sessão (null se nenhum);
// pendentes = arquivos aguardando o próximo envio.
function statusDatabase() {
  return {
    ativa: !!timer && github.temToken(),
    ultimoBackupEm,
    pendentes: sujos.size,
  };
}

module.exports = { ARQUIVOS, marcarSujo, listarSujos, flush, flushEnfileirado, restaurar, iniciar, statusDatabase };
