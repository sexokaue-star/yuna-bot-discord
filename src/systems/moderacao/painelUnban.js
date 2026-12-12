// Painéis Components V2 do /unban — mesmo padrão do /autorole e do
// /warn: container padrão do Discord, SEM accent, título
// "## emoji Nome - Kurova", pontinhos •/◦, detalhes em -#.
//
// A confirmação guarda os dados (alvo, motivo) num mapa em memória
// com token de uso único e validade de 5 minutos: o motivo não cabe
// no customId (máx. 100) e o token consumido no primeiro clique
// torna o clique duplo inofensivo.
//
// customIds (executor sempre por último, depois do último ':'):
//   btn_unban_confirmar:<token>:<executorId>
//   btn_unban_cancelar:<token>:<executorId>
//   btn_unban_fechar:<executorId>
const crypto = require('node:crypto');
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { textoSeguro } = require('./painelWarn');
const { emojiText, emojiOption } = require('../../utils/emojis');

const VALIDADE_MS = 5 * 60 * 1000;

// token -> { guildId, alvoId, tag, motivo, executorId, expiraEm }
const pendentes = new Map();

function limparExpirados(agora = Date.now()) {
  for (const [token, p] of pendentes) {
    if (p.expiraEm <= agora) pendentes.delete(token);
  }
}

// Registra uma confirmação pendente e devolve o token dela.
function registrarUnbanPendente(dados, agora = Date.now()) {
  limparExpirados(agora);
  const token = crypto.randomBytes(8).toString('hex');
  pendentes.set(token, { ...dados, expiraEm: agora + VALIDADE_MS });
  return token;
}

// Consome o token (uso único): devolve os dados ou null quando o
// token não existe, já foi usado ou expirou.
function consumirUnbanPendente(token, agora = Date.now()) {
  const dados = pendentes.get(token) ?? null;
  if (!dados) return null;
  pendentes.delete(token);
  if (dados.expiraEm <= agora) return null;
  return dados;
}

function cabecalho(container, avatarUrl) {
  const texto = `## ${emojiText('martelo')} Desbanimento - Kurova`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(texto))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(texto));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
}

function botao(customId, label, estilo, emoji) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(estilo)
    .setEmoji(emojiOption(emoji));
}

// Confirmação: quem é o banido, motivo do banimento (quando houver)
// e motivo do desbanimento informado no comando.
function containerUnbanConfirmar(guild, { executorId, token, alvoId, tag, motivoBan, motivo }, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Confirmar desbanimento**',
    `  ◦ **Usuário:** \`${tag ?? alvoId}\` (\`${alvoId}\`)`,
    `  ◦ **Motivo do banimento:** ${motivoBan ? textoSeguro(motivoBan) : '`Não informado`'}`,
    `  ◦ **Motivo do desbanimento:** ${textoSeguro(motivo)}`,
    '-# Confirme para desbanir. Esta confirmação expira em 5 minutos.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(`btn_unban_confirmar:${token}:${executorId}`, 'Confirmar', ButtonStyle.Success, 'status_on'),
      botao(`btn_unban_cancelar:${token}:${executorId}`, 'Cancelar', ButtonStyle.Secondary, 'status_off'),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

// Resultado (desbanido, cancelado ou já não estava banido).
function containerUnbanResultado(guild, { executorId, titulo, linhas, detalhe }, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${titulo}**`,
    ...linhas,
    `-# ${detalhe}`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(`btn_unban_fechar:${executorId}`, 'Fechar', ButtonStyle.Secondary, 'status_off'),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function containerUnbanFechado(guild, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Painel fechado**',
    '  ◦ Use o **/unban** novamente quando precisar.',
  ].join('\n')));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

module.exports = {
  VALIDADE_MS,
  registrarUnbanPendente,
  consumirUnbanPendente,
  containerUnbanConfirmar,
  containerUnbanResultado,
  containerUnbanFechado,
};
