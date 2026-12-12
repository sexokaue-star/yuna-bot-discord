// PD/Lady (por servidor): quem tem permissão (administrador, cargo
// da lista ou membro da lista) escolhe 1 PD, que recebe o cargo
// configurado. Trocar tira o cargo do PD anterior e dá ao novo;
// remover tira o cargo. Desativar NÃO tira cargos já dados nem apaga
// vínculos — só bloqueia adicionar/trocar/remover até reativar.
// Fica em pd.json via database/db.js (o coordenador registra o
// backup em persistencia.js).
//
// pd.json: {
//   guilds: { guildId: {
//     enabled: false,
//     cargoId: null,              // cargo que o PD recebe
//     cargosPermissao: [],        // cargos que podem adicionar PD
//     membrosPermissao: [],       // membros que podem adicionar PD
//     pds: { donoId: { pdId, desde } },  // 1 PD por dono; a mesma
//     // pessoa pode ser PD de mais de um dono (só perde o cargo
//     // quando nenhum vínculo aponta mais para ela)
//   } },
// }
const { read, write } = require('../../database/db');

const ARQUIVO = 'pd.json';
const MAX_PERMISSOES = 25;

function normalizar(bruto) {
  const cfg = bruto && typeof bruto === 'object' ? bruto : {};
  const lista = (v) => (Array.isArray(v) ? [...new Set(v.filter((id) => typeof id === 'string' && id))] : []);
  const pds = {};
  if (cfg.pds && typeof cfg.pds === 'object') {
    for (const [donoId, vinculo] of Object.entries(cfg.pds)) {
      if (vinculo && typeof vinculo.pdId === 'string' && vinculo.pdId) {
        pds[donoId] = { pdId: vinculo.pdId, desde: Number(vinculo.desde) || 0 };
      }
    }
  }
  return {
    enabled: cfg.enabled === true,
    cargoId: typeof cfg.cargoId === 'string' && cfg.cargoId ? cfg.cargoId : null,
    cargosPermissao: lista(cfg.cargosPermissao).slice(0, MAX_PERMISSOES),
    membrosPermissao: lista(cfg.membrosPermissao).slice(0, MAX_PERMISSOES),
    pds,
  };
}

function getDados() {
  const d = read(ARQUIVO);
  const guilds = {};
  if (d && typeof d === 'object' && d.guilds && typeof d.guilds === 'object') {
    for (const [guildId, cfg] of Object.entries(d.guilds)) guilds[guildId] = normalizar(cfg);
  }
  return { guilds };
}

function saveDados(dados) {
  write(ARQUIVO, dados);
  return dados;
}

// Configuração do servidor (cópia normalizada; padrão = desativado,
// sem cargo, sem permissões, sem vínculos).
function getConfig(guildId) {
  return normalizar(getDados().guilds[guildId]);
}

// Grava só os campos de configuração (enabled/cargoId/permissões),
// preservando os vínculos. Devolve { anterior, atual } para o
// handler migrar o cargo dos PDs quando o cargoId muda.
function setConfig(guildId, patch) {
  const dados = getDados();
  const anterior = normalizar(dados.guilds[guildId]);
  const atual = normalizar({ ...anterior, ...patch, pds: anterior.pds });
  dados.guilds[guildId] = atual;
  saveDados(dados);
  return { anterior, atual };
}

// PD atual do dono neste servidor (ou null): { pdId, desde }.
function obterPd(guildId, donoId) {
  const vinculo = getConfig(guildId).pds[donoId] ?? null;
  return vinculo ? { ...vinculo } : null;
}

// IDs únicos de quem é PD de alguém no servidor (para migrar cargo).
function idsDePds(cfg) {
  return [...new Set(Object.values(cfg.pds).map((v) => v.pdId))];
}

// Alguém ainda tem esta pessoa como PD? (donoIdIgnorado = vínculo
// que está saindo/trocando e não deve contar)
function aindaEhPd(cfg, pdId, donoIdIgnorado = null) {
  return Object.entries(cfg.pds).some(([donoId, v]) => donoId !== donoIdIgnorado && v.pdId === pdId);
}

// Administrador sempre pode; senão precisa estar na lista de
// membros ou ter um cargo da lista.
function podeAdicionar(cfg, { userId, roleIds = [], ehAdmin = false } = {}) {
  if (ehAdmin) return true;
  if (cfg.membrosPermissao.includes(userId)) return true;
  return roleIds.some((id) => cfg.cargosPermissao.includes(id));
}

// Valida adicionar/trocar sem gravar (o handler dá o cargo no
// Discord primeiro e só então chama gravarPd, para não ficar
// vínculo sem cargo se a API recusar).
// Recusas: desativado, sem-permissao, sem-cargo, si-mesmo, bot,
// ja-e-seu-pd.
function validarAdicionar({ guildId, donoId, pdId, pdBot = false, roleIds = [], ehAdmin = false }) {
  const cfg = getConfig(guildId);
  if (!cfg.enabled) return { ok: false, motivo: 'desativado', cfg };
  if (!podeAdicionar(cfg, { userId: donoId, roleIds, ehAdmin })) return { ok: false, motivo: 'sem-permissao', cfg };
  if (!cfg.cargoId) return { ok: false, motivo: 'sem-cargo', cfg };
  if (pdId === donoId) return { ok: false, motivo: 'si-mesmo', cfg };
  if (pdBot) return { ok: false, motivo: 'bot', cfg };
  const anterior = cfg.pds[donoId] ?? null;
  if (anterior && anterior.pdId === pdId) return { ok: false, motivo: 'ja-e-seu-pd', cfg, anterior };
  return {
    ok: true,
    cfg,
    anteriorId: anterior?.pdId ?? null,
    // O anterior só perde o cargo se nenhum outro dono o tem como PD.
    tirarCargoDoAnterior: anterior ? !aindaEhPd(cfg, anterior.pdId, donoId) : false,
  };
}

// Grava o vínculo (depois do cargo dado no Discord). Revalida o
// básico para clique duplo não trocar duas vezes.
function gravarPd({ guildId, donoId, pdId, agora = Date.now() }) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  const anteriorId = cfg.pds[donoId]?.pdId ?? null;
  cfg.pds[donoId] = { pdId, desde: agora };
  dados.guilds[guildId] = cfg;
  saveDados(dados);
  return { ok: true, anteriorId, cfg };
}

// Valida remover sem gravar. Recusas: desativado (desligar bloqueia
// mudanças), sem-permissao, sem-pd.
function validarRemover({ guildId, donoId, roleIds = [], ehAdmin = false }) {
  const cfg = getConfig(guildId);
  if (!cfg.enabled) return { ok: false, motivo: 'desativado', cfg };
  if (!podeAdicionar(cfg, { userId: donoId, roleIds, ehAdmin })) return { ok: false, motivo: 'sem-permissao', cfg };
  const atual = cfg.pds[donoId] ?? null;
  if (!atual) return { ok: false, motivo: 'sem-pd', cfg };
  return {
    ok: true,
    cfg,
    pdId: atual.pdId,
    tirarCargo: !aindaEhPd(cfg, atual.pdId, donoId),
  };
}

function gravarRemocao({ guildId, donoId }) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  const pdId = cfg.pds[donoId]?.pdId ?? null;
  delete cfg.pds[donoId];
  dados.guilds[guildId] = cfg;
  saveDados(dados);
  return { ok: true, pdId, cfg };
}

// Quem saiu do servidor: apaga o vínculo dele como dono e todos os
// vínculos em que ele era o PD. Devolve os PDs que devem perder o
// cargo (dono saiu e ninguém mais os tem como PD); quem era PD e
// saiu não precisa de ação (já não está no servidor).
function limparSaida(guildId, userId) {
  const dados = getDados();
  const cfg = normalizar(dados.guilds[guildId]);
  const removidos = [];
  for (const [donoId, vinculo] of Object.entries(cfg.pds)) {
    if (donoId === userId || vinculo.pdId === userId) {
      removidos.push({ donoId, pdId: vinculo.pdId });
      delete cfg.pds[donoId];
    }
  }
  if (removidos.length === 0) return { removidos, tirarCargoDe: [], cfg };
  dados.guilds[guildId] = cfg;
  saveDados(dados);
  const tirarCargoDe = [...new Set(
    removidos
      .map((r) => r.pdId)
      .filter((pdId) => pdId !== userId && !aindaEhPd(cfg, pdId)),
  )];
  return { removidos, tirarCargoDe, cfg };
}

module.exports = {
  ARQUIVO,
  MAX_PERMISSOES,
  getConfig,
  setConfig,
  obterPd,
  idsDePds,
  aindaEhPd,
  podeAdicionar,
  validarAdicionar,
  gravarPd,
  validarRemover,
  gravarRemocao,
  limparSaida,
};
