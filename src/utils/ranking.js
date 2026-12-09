// Consultas do ranking de níveis + tratamento centralizado de erros.
// O XP continua no mesmo sistema (src/database/levels.js, levels.json
// global por usuário). Como o arquivo não guarda guildId, o ranking
// "do servidor" é a lista global filtrada pelos membros do servidor:
// ninguém de outro servidor aparece, e a posição é a posição dentro
// deste servidor. Os valores de XP/nivel/mensagens não mudam.
const { read } = require('../database/db');

const POR_PAGINA = 10;

function carregarPerfis() {
  return read('levels.json');
}

// Todos os perfis ordenados por XP total (maior primeiro).
function rankingGlobal(perfis = carregarPerfis()) {
  return Object.entries(perfis)
    .map(([userId, p]) => ({ userId, ...p }))
    .sort((a, b) => b.totalXp - a.totalXp);
}

// Ranking só com quem é membro deste servidor (idsMembros = array de IDs).
function rankingDoServidor(idsMembros, perfis = carregarPerfis()) {
  const membros = new Set(idsMembros);
  return rankingGlobal(perfis).filter((p) => membros.has(p.userId));
}

// Uma página do ranking, com a página corrigida para dentro dos limites.
function paginaRanking(entradas, pagina, porPagina = POR_PAGINA) {
  const total = entradas.length;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const atual = Math.min(Math.max(1, pagina || 1), totalPaginas);
  const inicio = (atual - 1) * porPagina;
  return {
    itens: entradas.slice(inicio, inicio + porPagina),
    pagina: atual,
    totalPaginas,
    total,
  };
}

// Posição (1 = primeiro) do usuário no ranking do servidor, ou null
// quando ele não tem XP ou não é membro deste servidor.
function posicaoDoUsuario(userId, idsMembros, perfis = carregarPerfis()) {
  const lista = rankingDoServidor(idsMembros, perfis);
  const idx = lista.findIndex((p) => p.userId === userId);
  return idx === -1 ? null : idx + 1;
}

// IDs dos membros do servidor SEM pedir a lista inteira ao gateway:
// guild.members.fetch() sem argumento usa RequestGuildMembers e pode
// travar ou estourar o tempo (foi o que quebrou o /leaderboard).
// Aqui usamos o cache (preenchido na conexão) e confirmamos por REST,
// um por um, só quem tem XP e não está no cache.
async function idsMembrosDoServidor(guild) {
  const ids = new Set(guild.members.cache.keys());
  const perfis = carregarPerfis();
  for (const userId of Object.keys(perfis)) {
    if (ids.has(userId)) continue;
    const membro = await guild.members.fetch(userId).catch(() => null);
    if (membro) ids.add(userId);
  }
  return [...ids];
}

function formatarNumero(n) {
  return Number(n ?? 0).toLocaleString('pt-BR');
}

// Erro centralizado: registra no log e responde algo legível ao usuário,
// respeitando se a interação já foi respondida ou adiada.
async function responderErro(interaction, err, contexto) {
  console.error(`[${contexto}]`, err?.message ?? err);
  const texto = 'Não consegui fazer isso agora, tenta de novo daqui a pouco.';
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply({ content: texto, components: [], embeds: [] });
    } else {
      await interaction.reply({ content: texto, ephemeral: true });
    }
  } catch {
    // A interação já expirou; não há como avisar o usuário.
  }
}

module.exports = {
  POR_PAGINA,
  carregarPerfis,
  rankingGlobal,
  rankingDoServidor,
  paginaRanking,
  posicaoDoUsuario,
  idsMembrosDoServidor,
  formatarNumero,
  responderErro,
};
