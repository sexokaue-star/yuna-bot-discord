// Navegação da Central de Configurações (/config): pilha de seções
// por usuário (guildId + userId). Voltar desempilha, Início volta ao
// hub, Atualizar só relê a vista atual do armazenamento.
// Em memória: os painéis são efêmeros e morrem com o restart mesmo,
// então não há nada para persistir aqui.
const pilhas = new Map(); // `${guildId}:${userId}` -> [vista, ...]

function chave(guildId, userId) {
  return `${guildId}:${userId}`;
}

function pilhaAtual(guildId, userId) {
  const p = pilhas.get(chave(guildId, userId));
  return Array.isArray(p) && p.length > 0 ? p : ['hub'];
}

// Abre uma vista (empilha, sem duplicar a mesma no topo).
function navegar(guildId, userId, vista) {
  const p = pilhaAtual(guildId, userId);
  if (p[p.length - 1] !== vista) p.push(vista);
  pilhas.set(chave(guildId, userId), p);
  return p[p.length - 1];
}

// Volta à vista anterior, mantendo as seleções (a vista relê o
// armazenamento ao renderizar). No hub, ficar no hub.
function voltar(guildId, userId) {
  const p = pilhaAtual(guildId, userId);
  if (p.length > 1) p.pop();
  pilhas.set(chave(guildId, userId), p);
  return p[p.length - 1];
}

// Volta ao painel principal e limpa o histórico.
function inicio(guildId, userId) {
  pilhas.set(chave(guildId, userId), ['hub']);
  return 'hub';
}

// Substitui a vista do topo (filtros/paginação do histórico de
// logs: mudar de página não empilha uma volta para cada página).
function substituir(guildId, userId, vista) {
  const p = pilhaAtual(guildId, userId);
  p[p.length - 1] = vista;
  pilhas.set(chave(guildId, userId), p);
  return vista;
}

function vistaAtual(guildId, userId) {
  return pilhaAtual(guildId, userId).slice(-1)[0];
}

function limpar(guildId, userId) {
  pilhas.delete(chave(guildId, userId));
}

module.exports = { navegar, voltar, inicio, substituir, vistaAtual, limpar };
