// Dados do painel do dono (/dono): opções do bot e pedidos pro Xodó.
// dono.json: {
//   manutencao: boolean,
//   statusPersonalizado: string | null,
//   pedidos: [{ id, data, texto }]  // mais recentes primeiro, máx. 50
// }
// O arquivo entra no backup do GitHub (persistencia.js): o disco do
// Render é temporário, e nada pode se perder num deploy.
const { read, write } = require('../../database/db');

const ARQUIVO = 'dono.json';
const MAX_PEDIDOS = 50;
const STATUS_MAX = 128; // limite do nome da atividade no Discord

function padrao() {
  return { manutencao: false, statusPersonalizado: null, pedidos: [] };
}

function getOpcoes() {
  const dados = read(ARQUIVO);
  return { ...padrao(), ...(dados && typeof dados === 'object' ? dados : {}) };
}

function salvar(patch) {
  const dados = { ...getOpcoes(), ...patch };
  write(ARQUIVO, dados);
  return dados;
}

function manutencaoLigada() {
  return getOpcoes().manutencao === true;
}

function setManutencao(ligada) {
  return salvar({ manutencao: ligada === true }).manutencao;
}

function getStatusPersonalizado() {
  const s = getOpcoes().statusPersonalizado;
  return typeof s === 'string' && s.trim() ? s : null;
}

// Texto vazio/nulo volta à rotação automática de status.
function setStatusPersonalizado(texto) {
  const limpo = typeof texto === 'string' ? texto.trim().slice(0, STATUS_MAX) : '';
  return salvar({ statusPersonalizado: limpo || null }).statusPersonalizado;
}

function listarPedidos() {
  const pedidos = getOpcoes().pedidos;
  return Array.isArray(pedidos) ? pedidos : [];
}

function adicionarPedido(texto, agora = Date.now()) {
  const limpo = String(texto ?? '').trim().slice(0, 1000);
  if (!limpo) return null;
  const pedido = {
    id: `ped-${agora.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    data: agora,
    texto: limpo,
  };
  const pedidos = [pedido, ...listarPedidos()].slice(0, MAX_PEDIDOS);
  salvar({ pedidos });
  return pedido;
}

function apagarPedido(id) {
  const pedidos = listarPedidos();
  const restantes = pedidos.filter((p) => p.id !== id);
  if (restantes.length === pedidos.length) return false;
  salvar({ pedidos: restantes });
  return true;
}

module.exports = {
  ARQUIVO,
  MAX_PEDIDOS,
  STATUS_MAX,
  getOpcoes,
  manutencaoLigada,
  setManutencao,
  getStatusPersonalizado,
  setStatusPersonalizado,
  listarPedidos,
  adicionarPedido,
  apagarPedido,
};
