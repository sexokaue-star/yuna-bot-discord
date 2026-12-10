// Helpers compartilhados dos handlers de interação (botões, menus,
// modais). Antes cada arquivo repetia o mesmo `if (interaction.user.id
// !== dono) { reply efêmero; return; }` e o mesmo `Number(resto[i]) || 1`
// de paginação — agora é um só lugar, sem mudar nenhuma mensagem nem
// nenhum comportamento.
const { MessageFlags } = require('discord.js');

// Responde efêmero "não é seu" quando `condicao` for verdadeira.
// Devolve true se rejeitou (o handler deve dar return), false se pode
// continuar. Não engole erro do reply: quem chamava com .catch()
// continua com .catch() no local.
async function rejeitarSe(interaction, condicao, mensagem) {
  if (!condicao) return false;
  await interaction.reply({ content: mensagem, flags: MessageFlags.Ephemeral });
  return true;
}

// Igual ao rejeitarSe, para o caso comum "só o executor navega".
// ownerId nulo/ausente = sem restrição (painéis antigos sem executor
// no customId continuam funcionando como antes).
async function rejeitarSeOutro(interaction, ownerId, mensagem) {
  if (!ownerId) return false;
  return rejeitarSe(interaction, interaction.user.id !== ownerId, mensagem);
}

// Página que viaja no customId (btn_*_pag:2, ...): número ou 1.
function paginaDe(resto, indice = 0) {
  return Number(resto[indice]) || 1;
}

module.exports = { rejeitarSe, rejeitarSeOutro, paginaDe };
