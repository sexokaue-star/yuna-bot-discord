// Helpers compartilhados dos handlers de interação (botões, menus,
// modais). Antes cada arquivo repetia o mesmo `if (interaction.user.id
// !== dono) { reply efêmero; return; }`, o mesmo `Number(resto[i]) || 1`
// de paginação e o mesmo catch que só respondia se a interação ainda
// não tivesse sido respondida/deferida (depois do defer, o erro era
// engolido em silêncio) — agora é um só lugar.
const { ContainerBuilder, MessageFlags, TextDisplayBuilder } = require('discord.js');
const { emojiText } = require('./emojis');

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

// Botão/menu de painel de servidor clicado na DM: avisa em efêmero em
// vez de retornar em silêncio (o Discord mostrava "interação falhou").
// Devolve true se rejeitou (o handler deve dar return).
async function rejeitarSemGuild(interaction, mensagem = 'Este painel só funciona dentro de um servidor.') {
  if (interaction.guild) return false;
  await interaction.reply({
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
  }).catch(() => {});
  return true;
}

// Página que viaja no customId (btn_*_pag:2, ...): número ou 1.
function paginaDe(resto, indice = 0) {
  return Number(resto[indice]) || 1;
}

// Container V2 de texto único — para editar uma mensagem V2 sem o
// campo legado `content` (o Discord proíbe: erro 50035). `acento`
// opcional é a cor da barra lateral (ex.: cor dos painéis).
function containerTextoV2(texto, acento = null) {
  const container = new ContainerBuilder();
  if (acento != null) container.setAccentColor(acento);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
  return container;
}

// Erro visível no catch de um handler: responde em efêmero mesmo
// quando a interação já foi deferida/respondida (followUp), em vez de
// deixar o usuário esperando sem resposta. Nunca lança.
async function responderErroInteracao(interaction, mensagem = 'Ocorreu um erro ao executar essa interação.') {
  const payload = {
    content: `${emojiText('status_off')} ${mensagem}`,
    flags: MessageFlags.Ephemeral,
  };
  try {
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply(payload);
    } else {
      await interaction.followUp(payload);
    }
  } catch {
    // Interação expirada ou sem permissão: não há como avisar.
  }
}

module.exports = {
  rejeitarSe,
  rejeitarSeOutro,
  rejeitarSemGuild,
  paginaDe,
  containerTextoV2,
  responderErroInteracao,
};
