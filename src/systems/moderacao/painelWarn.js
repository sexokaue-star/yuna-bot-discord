// Painéis Components V2 do /warn — mesmo padrão do /autorole e do
// /antiraid: container padrão do Discord, SEM accent, título
// "## emoji Nome - Kurova", pontinhos •/◦, detalhes em -#, no
// máximo 10 componentes por container e customIds únicos com o
// executor embutido no fim (só quem abriu interage).
//
// customIds (executor sempre por último, depois do último ':'):
//   btn_warn_historico:<alvoId>:<executorId>
//   btn_warn_pagina:<alvoId>:<pagina>:<executorId>
//   btn_warn_remover:<alvoId>:<pagina>:<executorId>
//   menu_warn_remover:<alvoId>:<pagina>:<executorId>  (valor = id do warn)
//   btn_warn_voltar:<alvoId>:<pagina>:<executorId>
//   btn_warn_fechar:<executorId>
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { listarWarns } = require('./warnStore');
const { emojiText, emojiOption } = require('../../utils/emojis');

const WARNS_POR_PAGINA = 5;

function cabecalho(container, emoji, titulo, avatarUrl) {
  const texto = `## ${emojiText(emoji)} ${titulo} - Kurova`;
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

function rodape(container, guild) {
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
}

// Neutraliza menções vindas de texto livre (motivo) para a Kurova
// nunca pingar @everyone/@here nem usuários/cargos/canais ao repetir.
function textoSeguro(texto) {
  return String(texto ?? '')
    .replace(/@(everyone|here)/gi, '@\u200b$1')
    .replace(/<@([!&]?\d+)>/g, '<@\u200b$1>')
    .replace(/<#(\d+)>/g, '<#\u200b$1>');
}

function botao(customId, label, estilo, emoji, desativado = false) {
  return new ButtonBuilder()
    .setCustomId(customId)
    .setLabel(label)
    .setStyle(estilo)
    .setEmoji(emojiOption(emoji))
    .setDisabled(desativado);
}

function totalPaginas(total) {
  return Math.max(1, Math.ceil(total / WARNS_POR_PAGINA));
}

// Página válida (0-based) para o total atual; sem página pedida,
// abre na última (warns mais recentes).
function paginaValida(total, pagina) {
  const ultima = totalPaginas(total) - 1;
  if (!Number.isInteger(pagina)) return ultima;
  return Math.min(Math.max(pagina, 0), ultima);
}

// Resultado do /warn aplicar: total do usuário, moderador e quando,
// com atalho para o histórico.
function containerWarnAplicado(guild, { executorId, alvo, motivo, total, moderadorId, timestamp, dmEnviada }, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Advertência', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Advertência aplicada**',
    `  ◦ **Usuário:** <@${alvo.id}> (\`${alvo.tag ?? alvo.username ?? alvo.id}\`)`,
    `  ◦ **Motivo:** ${textoSeguro(motivo)}`,
    `  ◦ **Total de advertências:** \`${total}\``,
    `  ◦ **Mensagem direta:** \`${dmEnviada ? 'Enviada' : 'Não foi possível enviar'}\``,
    `-# Moderador: <@${moderadorId}> • <t:${Math.floor(timestamp / 1000)}:f>`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(`btn_warn_historico:${alvo.id}:${executorId}`, 'Ver histórico', ButtonStyle.Primary, 'lista'),
      botao(`btn_warn_fechar:${executorId}`, 'Fechar', ButtonStyle.Secondary, 'status_off'),
    ),
  );
  rodape(container, guild);
  return container;
}

// DM enviada ao usuário advertido (falha de DM não bloqueia o warn).
function containerWarnDm(guild, { motivo, total }) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Advertência', null);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Você recebeu uma advertência**',
    `  ◦ **Servidor:** ${textoSeguro(guild.name)}`,
    `  ◦ **Motivo:** ${textoSeguro(motivo)}`,
    `  ◦ **Total de advertências neste servidor:** \`${total}\``,
    '-# Em caso de dúvida, procure a moderação do servidor.',
  ].join('\n')));
  return container;
}

// Histórico paginado (5 por página, #1 é a advertência mais antiga).
// `aviso` é uma linha opcional de confirmação (ex.: remoção feita).
function containerWarnHistorico(guild, { executorId, alvoId, pagina = null, aviso = null }, avatarUrl = null) {
  const warns = listarWarns(guild.id, alvoId);
  const total = warns.length;
  const paginas = totalPaginas(total);
  const atual = paginaValida(total, pagina);
  const inicio = atual * WARNS_POR_PAGINA;
  const daPagina = warns.slice(inicio, inicio + WARNS_POR_PAGINA);

  const linhas = [];
  if (aviso) linhas.push(`• **${textoSeguro(aviso)}**`, '');
  linhas.push(
    `• **Histórico de <@${alvoId}>**`,
    `  ◦ **Total:** \`${total}\` advertência(s) neste servidor`,
  );
  if (total === 0) {
    linhas.push('  ◦ Nenhuma advertência registrada para este usuário.');
  } else {
    linhas.push('');
    daPagina.forEach((warn, i) => {
      linhas.push(
        `• **#${inicio + i + 1}** — ${textoSeguro(warn.motivo)}`,
        `  ◦ Moderador: <@${warn.moderadorId}> • <t:${Math.floor(warn.timestamp / 1000)}:d>`,
      );
    });
    linhas.push(`-# Página ${atual + 1} de ${paginas}`);
  }

  const container = new ContainerBuilder();
  cabecalho(container, 'lista', 'Histórico de advertências', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  const botoes = [];
  if (paginas > 1) {
    botoes.push(
      botao(`btn_warn_pagina:${alvoId}:${atual - 1}:${executorId}`, 'Anterior', ButtonStyle.Secondary, 'seta_esq', atual === 0),
      botao(`btn_warn_pagina:${alvoId}:${atual + 1}:${executorId}`, 'Próxima', ButtonStyle.Secondary, 'seta_dir', atual >= paginas - 1),
    );
  }
  if (total > 0) {
    botoes.push(botao(`btn_warn_remover:${alvoId}:${atual}:${executorId}`, 'Remover warn', ButtonStyle.Danger, 'apagar'));
  }
  botoes.push(botao(`btn_warn_fechar:${executorId}`, 'Fechar', ButtonStyle.Secondary, 'status_off'));
  container.addActionRowComponents(new ActionRowBuilder().addComponents(...botoes));
  rodape(container, guild);
  return container;
}

// Seleção da advertência a remover: só as da página atual, para o
// número do menu bater com o número exibido no histórico.
function containerWarnRemover(guild, { executorId, alvoId, pagina = null }, avatarUrl = null) {
  const warns = listarWarns(guild.id, alvoId);
  const atual = paginaValida(warns.length, pagina);
  const inicio = atual * WARNS_POR_PAGINA;
  const daPagina = warns.slice(inicio, inicio + WARNS_POR_PAGINA);

  const container = new ContainerBuilder();
  cabecalho(container, 'apagar', 'Remover advertência', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **Remover advertência de <@${alvoId}>**`,
    daPagina.length > 0
      ? `  ◦ Selecione no **menu abaixo** a advertência que será removida (página ${atual + 1} do histórico).`
      : '  ◦ Não há advertências para remover.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (daPagina.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`menu_warn_remover:${alvoId}:${atual}:${executorId}`)
          .setPlaceholder('Selecione a advertência para remover.')
          .addOptions(daPagina.map((warn, i) => new StringSelectMenuOptionBuilder()
            .setLabel(`#${inicio + i + 1} — ${textoSeguro(warn.motivo)}`.slice(0, 100))
            .setValue(warn.id)
            .setDescription(`Moderador: ${warn.moderadorId} • ${new Date(warn.timestamp).toLocaleDateString('pt-BR')}`.slice(0, 100))
            .setEmoji(emojiOption('aviso')))),
      ),
    );
  }
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(`btn_warn_voltar:${alvoId}:${atual}:${executorId}`, 'Voltar', ButtonStyle.Secondary, 'seta_esq'),
      botao(`btn_warn_fechar:${executorId}`, 'Fechar', ButtonStyle.Secondary, 'status_off'),
    ),
  );
  rodape(container, guild);
  return container;
}

function containerWarnFechado(guild, avatarUrl = null) {
  const container = new ContainerBuilder();
  cabecalho(container, 'aviso', 'Advertência', avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Painel fechado**',
    '  ◦ Use o **/warn** novamente quando precisar.',
  ].join('\n')));
  rodape(container, guild);
  return container;
}

module.exports = {
  WARNS_POR_PAGINA,
  textoSeguro,
  totalPaginas,
  paginaValida,
  containerWarnAplicado,
  containerWarnDm,
  containerWarnHistorico,
  containerWarnRemover,
  containerWarnFechado,
};
