// Identificação do dono da Kurova — quem pode abrir o /dono e quem
// continua usando os comandos durante a manutenção.
// Fonte principal: o dono da APLICAÇÃO no Discord (client.application
// .owner, buscado via API na inicialização e guardado em cache).
// Se a env OWNER_ID existir, ela também vale (reserva, caso a busca
// na API falhe). Sem nenhuma das duas, ninguém é dono — o painel
// fica fechado em vez de abrir para a pessoa errada.
let donoIdCache = null;
let buscaEmAndamento = null;

function idDaEnv() {
  const id = String(process.env.OWNER_ID ?? '').trim();
  return /^\d{5,25}$/.test(id) ? id : null;
}

// owner pode ser User ou Team (aplicação de equipe): na Team, o dono
// é owner.ownerId.
function extrairDonoId(owner) {
  if (!owner) return null;
  if (typeof owner === 'string') return owner;
  return owner.ownerId ?? owner.id ?? null;
}

// Busca o dono na API uma vez e guarda em cache. Chamado no ready e,
// por segurança, na primeira abertura do /dono. Nunca lança.
async function garantirDono(client) {
  if (donoIdCache) return donoIdCache;
  if (!client?.application?.fetch) return idDaEnv();
  if (!buscaEmAndamento) {
    buscaEmAndamento = (async () => {
      try {
        const app = await client.application.fetch();
        donoIdCache = extrairDonoId(app?.owner) ?? extrairDonoId(client.application.owner);
      } catch (err) {
        console.error('Não consegui identificar o dono da aplicação:', err.message);
      } finally {
        buscaEmAndamento = null;
      }
      return donoIdCache;
    })();
  }
  return buscaEmAndamento;
}

function ehDono(userId) {
  if (!userId) return false;
  const id = String(userId);
  return id === donoIdCache || id === idDaEnv();
}

function getDonoId() {
  return donoIdCache ?? idDaEnv();
}

function _setDonoParaTestes(id) {
  donoIdCache = id;
}

module.exports = { garantirDono, ehDono, getDonoId, extrairDonoId, _setDonoParaTestes };
