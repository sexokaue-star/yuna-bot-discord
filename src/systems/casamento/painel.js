// Painéis Components V2 do casamento (/casar e /divorciar).
// Container padrão do Discord, SEM accent; pontinhos •/◦ e
// detalhes em -#, emojis monocromáticos existentes (coracao,
// moeda, status_on/off, cadeado_aberto). Só os envolvidos
// interagem: aceitar/recusar é do alvo do pedido (conferido no
// handler via store) e confirmar/cancelar o divórcio é de quem
// executou (executor no customId, padrão do /pet).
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
const { emojiText, emojiOption } = require('../../utils/emojis');
const { nomeMoeda } = require('../../database/config');
const { CUSTO_CASAMENTO, PEDIDO_EXPIRA_MS } = require('./store');

// Valor exato com milhar (1.000), sem abreviar como o formatar.
function inteiroFormatado(valor) {
  return valor.toLocaleString('pt-BR');
}

function timestampRelativo(ms) {
  return `<t:${Math.floor(ms / 1000)}:R>`;
}

function timestampData(ms) {
  return `<t:${Math.floor(ms / 1000)}:D>`;
}

function cabecalho(container, titulo, avatarUrl) {
  const texto = `## ${emojiText('coracao')} ${titulo}`;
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

// Container base: título, linhas •/◦ e rodapé -# opcional.
function containerBase({ titulo = 'Casamento - Kurova', linhas, rodape = null, avatarUrl = null }) {
  const container = new ContainerBuilder();
  cabecalho(container, titulo, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  if (rodape) {
    container.addSeparatorComponents(new SeparatorBuilder());
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${rodape}`));
  }
  return container;
}

// Aviso genérico (recusas do /casar e do /divorciar, erros).
function containerAviso({ titulo, linhas, rodape = null, avatarUrl = null }) {
  return containerBase({ titulo, linhas, rodape, avatarUrl });
}

// Pedido público com Aceitar/Recusar (só o alvo responde).
function containerPedido({ pedido, guildId = null, avatarUrl = null }) {
  const nome = nomeMoeda(guildId);
  const container = containerBase({
    avatarUrl,
    linhas: [
      `• **<@${pedido.deId}> pediu <@${pedido.paraId}> em casamento**`,
      `  ◦ **Custo:** ${inteiroFormatado(CUSTO_CASAMENTO)} ${nome} ${emojiText('moeda')} da carteira de quem pediu, só se aceitar`,
      '  ◦ **Bônus de casados:** +1 de reputação por dia um para o outro no /rep',
      `  ◦ **Expira** ${timestampRelativo(pedido.expiraEm)} — só <@${pedido.paraId}> pode responder`,
    ],
    rodape: `Um casamento por pessoa • O pedido vale por ${Math.round(PEDIDO_EXPIRA_MS / 60000)} minutos`,
  });
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_casamento_aceitar:${pedido.id}`)
        .setLabel('Aceitar')
        .setStyle(ButtonStyle.Success)
        .setEmoji(emojiOption('status_on')),
      new ButtonBuilder()
        .setCustomId(`btn_casamento_recusar:${pedido.id}`)
        .setLabel('Recusar')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('status_off')),
    ),
  );
  return container;
}

function containerCasados({ deId, paraId, custo, saldoDepois, desde, guildId = null, avatarUrl = null }) {
  const nome = nomeMoeda(guildId);
  return containerBase({
    avatarUrl,
    linhas: [
      `• **<@${deId}> e <@${paraId}> estão casados** ${emojiText('festa')}`,
      `  ◦ **Custo:** -${inteiroFormatado(custo)} ${nome} ${emojiText('moeda')} da carteira de <@${deId}>`,
      `  ◦ **Carteira de <@${deId}>:** ${inteiroFormatado(saldoDepois)} ${nome}`,
      `  ◦ **Casados desde** ${timestampData(desde)}`,
      '  ◦ **Bônus:** +1 de reputação por dia um para o outro no /rep',
    ],
    rodape: 'Para encerrar, qualquer um dos dois usa /divorciar',
  });
}

function containerRecusado({ deId, paraId, avatarUrl = null }) {
  return containerBase({
    avatarUrl,
    linhas: [
      `• **<@${paraId}> recusou o pedido de <@${deId}>**`,
      '  ◦ Nenhuma moeda foi debitada.',
    ],
    rodape: 'Sem ressentimentos — a vida segue',
  });
}

function containerExpirado({ deId, paraId, avatarUrl = null }) {
  return containerBase({
    avatarUrl,
    linhas: [
      `• **O pedido de <@${deId}> para <@${paraId}> expirou**`,
      '  ◦ Nenhuma moeda foi debitada.',
    ],
    rodape: 'Para tentar de novo, use /casar',
  });
}

// Confirmação do /divorciar (efêmera; só quem executou confirma).
function containerConfirmarDivorcio({ userId, conjugeId, desde, avatarUrl = null }) {
  const container = containerBase({
    titulo: 'Divórcio - Kurova',
    avatarUrl,
    linhas: [
      `• **Encerrar o casamento com <@${conjugeId}>?**`,
      `  ◦ Casados desde ${timestampData(desde)}`,
      '  ◦ Sem custo e sem volta: o bônus de reputação de casados acaba junto.',
      `  ◦ <@${conjugeId}> recebe um aviso por DM, se a DM estiver aberta.`,
    ],
    rodape: 'Só você pode confirmar ou cancelar',
  });
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_casamento_divorcio_confirmar:${userId}:${conjugeId}`)
        .setLabel('Confirmar divórcio')
        .setStyle(ButtonStyle.Danger)
        .setEmoji(emojiOption('cadeado_aberto')),
      new ButtonBuilder()
        .setCustomId(`btn_casamento_divorcio_cancelar:${userId}:${conjugeId}`)
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('status_off')),
    ),
  );
  return container;
}

function containerDivorciado({ userId, exConjugeId, avatarUrl = null }) {
  return containerBase({
    titulo: 'Divórcio - Kurova',
    avatarUrl,
    linhas: [
      `• **Casamento encerrado**`,
      `  ◦ <@${userId}> e <@${exConjugeId}> não estão mais casados.`,
      '  ◦ Nenhuma moeda foi debitada.',
    ],
    rodape: 'Para casar de novo, use /casar',
  });
}

function containerDivorcioCancelado({ conjugeId, avatarUrl = null }) {
  return containerBase({
    titulo: 'Divórcio - Kurova',
    avatarUrl,
    linhas: [
      `• **Divórcio cancelado**`,
      `  ◦ Você continua em casamento com <@${conjugeId}>.`,
    ],
    rodape: 'Nada mudou',
  });
}

// Aviso por DM para quem foi divorciado (falha de DM não bloqueia).
function containerDivorcioAviso({ userId, exConjugeId, avatarUrl = null }) {
  return containerBase({
    titulo: 'Divórcio - Kurova',
    avatarUrl,
    linhas: [
      '• **Seu casamento terminou**',
      `  ◦ <@${userId}> usou /divorciar e encerrou o casamento com você.`,
      '  ◦ Nenhuma moeda foi debitada de ninguém.',
    ],
    rodape: 'Para casar de novo, use /casar',
  });
}

module.exports = {
  inteiroFormatado,
  containerAviso,
  containerPedido,
  containerCasados,
  containerRecusado,
  containerExpirado,
  containerConfirmarDivorcio,
  containerDivorciado,
  containerDivorcioCancelado,
  containerDivorcioAviso,
};
