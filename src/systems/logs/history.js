// Sistema de LOGS — histórico: busca, filtros e exportação.
const store = require('./store');
const { nomeCategoria, tituloEvento } = require('./format');

const POR_PAGINA = 5;

function filtrar(guildId, filtros = {}) {
  return store.buscarHistorico(guildId, filtros);
}

function paginar(lista, pagina = 1, porPagina = POR_PAGINA) {
  const totalPaginas = Math.max(1, Math.ceil(lista.length / porPagina));
  const p = Math.min(Math.max(1, pagina), totalPaginas);
  return {
    itens: lista.slice((p - 1) * porPagina, p * porPagina),
    pagina: p,
    totalPaginas,
    total: lista.length,
  };
}

function formatarLinha(registro) {
  const data = `<t:${Math.floor((registro.em ?? Date.now()) / 1000)}:R>`;
  const quem = registro.responsavelNome ?? registro.afetadoNome ?? '—';
  return `• **${nomeCategoria(registro.categoria)} — ${tituloEvento(registro.categoria, registro.evento)}** — ${registro.titulo} (${quem}, ${data})`;
}

// Exporta o histórico filtrado como arquivo (JSON legível).
function exportarHistorico(guildId, filtros = {}) {
  const lista = filtrar(guildId, filtros);
  const linhas = lista.map((r) => ({
    id: r.id,
    categoria: r.categoria,
    evento: r.evento,
    titulo: r.titulo,
    descricao: r.descricao,
    responsavel: r.responsavelNome ?? null,
    responsavelId: r.responsavelId ?? null,
    afetado: r.afetadoNome ?? null,
    afetadoId: r.afetadoId ?? null,
    canalId: r.canalId ?? null,
    motivo: r.motivo ?? null,
    data: new Date(r.em ?? Date.now()).toISOString(),
  }));
  const conteudo = JSON.stringify(
    { servidor: guildId, exportadoEm: new Date().toISOString(), total: linhas.length, registros: linhas },
    null,
    2,
  );
  return { nome: `logs-kurova-${guildId}-${Date.now()}.json`, conteudo, total: linhas.length };
}

module.exports = { POR_PAGINA, filtrar, paginar, formatarLinha, exportarHistorico };
