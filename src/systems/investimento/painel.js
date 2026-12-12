// Painel Components V2 do /investir (bolsa fictícia da Kurova).
// Container padrão do Discord, SEM accent, pontinhos •/◦ e -#.
// Botões com o executor no customId (btn_inv_*:<executor>) — só
// quem abriu o /investir compra/vende aqui; quem responde é
// src/events/investirInteractions.js. Atenção: btn_inv_* também é
// o prefixo do inventário da /loja, por isso os nomes daqui são
// exclusivos (comprar/vender/atualizar) e o handler usa lista
// fechada, nunca o prefixo sozinho.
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
const { getCarteira } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { precoEm, variacao24h, sparkline } = require('./mercado');
const { COMPRA_MINIMA, posicao } = require('./store');

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

// Moedas inteiras com separador de milhar: 1234 -> "1.234".
function fmtMoedas(valor) {
  return Math.round(Number(valor) || 0).toLocaleString('pt-BR');
}

// Preço com 2 casas: 123.4 -> "123,40".
function fmtPreco(valor) {
  return (Number(valor) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  });
}

// Cotas com 4 casas: 1.23456 -> "1,2346".
function fmtCotas(valor) {
  return (Number(valor) || 0).toLocaleString('pt-BR', {
    minimumFractionDigits: 4, maximumFractionDigits: 4,
  });
}

// Percentual com sinal e 1 casa: 3.24 -> "+3,2%".
function fmtPct(valor) {
  const v = Number(valor) || 0;
  const sinal = v > 0 ? '+' : v < 0 ? '-' : '';
  return `${sinal}${Math.abs(v).toLocaleString('pt-BR', {
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  })}%`;
}

function textoPainel(userId, { guildId = null, agora = Date.now() } = {}) {
  const nome = nomeMoeda(guildId);
  const preco = precoEm(agora);
  const variacao = variacao24h(agora);
  const seta = variacao > 0 ? '▲' : variacao < 0 ? '▼' : '•';
  const pos = posicao(userId, agora);
  const carteira = getCarteira(userId).moedas;

  const linhas = [
    '• **Cotas da Kurova**',
    `  ◦ **Preço atual:** \`${fmtPreco(preco)} ${nome}\``,
    `  ◦ **Variação (24h):** \`${seta} ${fmtPct(variacao)}\``,
    `  ◦ **Últimas 24h:** \`${sparkline(agora)}\``,
    '',
    '• **Sua posição**',
  ];
  if (pos.cotas > 0) {
    const sinalLucro = pos.lucro >= 0 ? '+' : '-';
    linhas.push(
      `  ◦ **Cotas:** \`${fmtCotas(pos.cotas)}\``,
      `  ◦ **Preço médio:** \`${fmtPreco(pos.precoMedio)} ${nome}\``,
      `  ◦ **Valor atual:** \`${fmtMoedas(pos.valorAtual)} ${nome}\``,
      `  ◦ **Lucro/prejuízo:** \`${sinalLucro}${fmtMoedas(Math.abs(pos.lucro))} ${nome} (${fmtPct(pos.lucroPct)})\``,
    );
  } else {
    linhas.push('  ◦ Você ainda não tem cotas. Compre com os botões abaixo para começar.');
  }
  linhas.push(
    `  ◦ **Carteira:** \`${fmtMoedas(carteira)} ${nome}\``,
    `-# O preço muda a cada hora. Compra mínima de ${COMPRA_MINIMA} ${nome}, sem taxa. O preço pode cair: nunca invista o que não pode perder.`,
  );
  return linhas.join('\n');
}

function botao(userId, base, label, style = ButtonStyle.Secondary, emoji = null) {
  const b = new ButtonBuilder()
    .setCustomId(cid(base, userId))
    .setLabel(label)
    .setStyle(style);
  if (emoji) b.setEmoji(emojiOption(emoji));
  return b;
}

function containerInvestir(userId, { guildId = null, avatarUrl = null, agora = Date.now() } = {}) {
  const container = new ContainerBuilder();
  const titulo = `## ${emojiText('grafico')} Bolsa da Kurova`;
  if (avatarUrl) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatarUrl)),
    );
  } else {
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(titulo));
  }
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(textoPainel(userId, { guildId, agora })),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(userId, 'btn_inv_comprar_100', 'Comprar 100'),
      botao(userId, 'btn_inv_comprar_500', 'Comprar 500'),
      botao(userId, 'btn_inv_comprar_1000', 'Comprar 1.000'),
      botao(userId, 'btn_inv_comprar_valor', 'Comprar valor…', ButtonStyle.Secondary, 'mais'),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(userId, 'btn_inv_vender_100', 'Vender 100'),
      botao(userId, 'btn_inv_vender_500', 'Vender 500'),
      botao(userId, 'btn_inv_vender_tudo', 'Vender tudo'),
      botao(userId, 'btn_inv_vender_valor', 'Vender valor…', ButtonStyle.Secondary, 'mais'),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      botao(userId, 'btn_inv_atualizar', 'Atualizar', ButtonStyle.Secondary, 'atualizar'),
    ),
  );
  return container;
}

module.exports = {
  containerInvestir,
  textoPainel,
  fmtMoedas,
  fmtPreco,
  fmtCotas,
  fmtPct,
};
