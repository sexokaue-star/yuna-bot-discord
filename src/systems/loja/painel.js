// Painéis V2 da Loja e do Inventário (Components V2, efêmeros).
// Os botões viajam com o customId (btn_loja_*/btn_inv_*); quem
// responde é src/events/lojaInteractions.js.
// REGRA: Section SEMPRE com accessory — aqui só usamos TextDisplays
// e ActionRows, que não têm esse problema. Container com no máximo
// 10 componentes.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SeparatorBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { listarTemas } = require('./temas');
const { getLojaUser } = require('./store');
const { PRECO_BANNER } = require('./banner');

const ROXO = 0x8b5cf6;

// Uma linha por tema: nome, preço (ou GRÁTIS), descrição e estado
// (Equipado / Possui / preço). O botão de cada tema vai na ActionRow.
function linhaTema(tema, dados) {
  const equipado = dados.equippedTheme === tema.id;
  const possui = tema.id === 'padrao' || dados.owned.includes(tema.id);
  const estado = equipado
    ? `${emojiText('status_on')} **Equipado**`
    : possui
      ? `${emojiText('caixa')} Possui — pode equipar`
      : tema.preco === 0
        ? 'Grátis'
        : `**${formatar(tema.preco)} moedas**`;
  return `**${tema.nome}** — ${tema.descricao}\n-# ${estado}`;
}

function botaoTema(tema, dados) {
  const equipado = dados.equippedTheme === tema.id;
  const possui = tema.id === 'padrao' || dados.owned.includes(tema.id);
  const botao = new ButtonBuilder()
    .setCustomId(`btn_loja_equipar:${tema.id}`)
    .setLabel(tema.nome)
    .setEmoji(emojiOption('quadro'));
  if (equipado) {
    return botao.setStyle(ButtonStyle.Success).setDisabled(true);
  }
  if (possui) {
    return botao.setStyle(ButtonStyle.Secondary);
  }
  return botao
    .setCustomId(`btn_loja_comprar:${tema.id}`)
    .setStyle(ButtonStyle.Primary);
}

// /loja: temas, preços, o que já possui/equipou e a carteira.
function containerLoja(userId) {
  const dados = getLojaUser(userId);
  const carteira = getCarteira(userId);
  const container = new ContainerBuilder().setAccentColor(ROXO);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Loja da Yuna`),
    new TextDisplayBuilder().setContent(
      `Temas para os seus cartões — paga com a carteira, fica pra sempre.\nSua carteira: **${formatar(carteira.moedas)} moedas**`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      listarTemas().map((t) => linhaTema(t, dados)).join('\n\n'),
    ),
  );
  const row = new ActionRowBuilder().addComponents(
    listarTemas().map((t) => botaoTema(t, dados)),
  );
  container.addActionRowComponents(row);
  return container;
}

// Confirmação de compra: preço, saldo antes/depois e os botões.
// `ts` é o carimbo de criação (a confirmação expira em 5 minutos).
function containerConfirmarCompra(userId, tema, ts) {
  const carteira = getCarteira(userId);
  const container = new ContainerBuilder().setAccentColor(ROXO);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('presente')} Confirmar compra`),
    new TextDisplayBuilder().setContent(
      `**${tema.nome}** — ${tema.descricao}\n`
      + `Preço: **${formatar(tema.preco)} moedas**\n`
      + `Sua carteira: **${formatar(carteira.moedas)} moedas** → **${formatar(carteira.moedas - tema.preco)} moedas**\n`
      + `-# Expira em 5 minutos. O saldo é conferido de novo na hora de confirmar.`,
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_loja_confirmar:${userId}:${tema.id}:${ts}`)
        .setLabel('Confirmar compra')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('btn_loja_cancelar')
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Confirmação do banner personalizado: dimensões, tamanho, preço e
// saldo antes/depois. `ts` é o carimbo de criação (expira em 5 min).
function containerConfirmarBanner(userId, info, ts) {
  const carteira = getCarteira(userId);
  const tamanho = info.bytes >= 1024 * 1024
    ? `${(info.bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.max(1, Math.round(info.bytes / 1024))} KB`;
  const container = new ContainerBuilder().setAccentColor(ROXO);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('quadro')} Confirmar banner`),
    new TextDisplayBuilder().setContent(
      `Imagem reconhecida: **${info.largura}×${info.altura}** (${tamanho})\n`
      + `Preço: **${formatar(PRECO_BANNER)} moedas**\n`
      + `Sua carteira: **${formatar(carteira.moedas)} moedas** → **${formatar(carteira.moedas - PRECO_BANNER)} moedas**\n`
      + `-# O banner vai para o topo do seu /perfil, no lugar do banner do tema. Expira em 5 minutos. O saldo e o cooldown são conferidos de novo na hora de confirmar.`
      + (info.aviso ? `\n-# ${info.aviso}` : ''),
    ),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_banner_confirmar:${userId}:${ts}`)
        .setLabel('Confirmar banner')
        .setEmoji(emojiOption('status_on'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('btn_banner_cancelar')
        .setLabel('Cancelar')
        .setEmoji(emojiOption('status_off'))
        .setStyle(ButtonStyle.Danger),
    ),
  );
  return container;
}

// Mensagem simples em container V2 (para editar mensagens V2 sem o
// campo `content`, que o Discord proíbe — erro 50035).
function containerTexto(texto) {
  return new ContainerBuilder().addTextDisplayComponents(
    new TextDisplayBuilder().setContent(texto),
  );
}

// /inventario: o que possui, o tema equipado, o toggle da Yuna e a bio.
// Botões: equipar cada tema possuído (até 5 por linha), desequipar,
// ligar/desligar a Yuna, definir bio e remover bio.
function containerInventario(userId) {
  const dados = getLojaUser(userId);
  const temas = listarTemas();
  const equipado = temas.find((t) => t.id === dados.equippedTheme) ?? temas[0];
  const possuidos = temas.filter((t) => t.id === 'padrao' || dados.owned.includes(t.id));
  const banner = dados.customBanner;
  const statusBanner = !banner
    ? 'nenhum (o /perfil usa o banner do tema)'
    : banner.ativo
      ? 'ativo no seu /perfil'
      : 'salvo, mas desativado (dá pra usar de novo de graça)';
  const container = new ContainerBuilder().setAccentColor(ROXO);
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('caixa')} Seu inventário`),
    new TextDisplayBuilder().setContent(
      `Tema equipado: **${equipado.nome}**\n`
      + `Yuna no fundo dos cartões: **${dados.mostrarYuna ? 'ligada' : 'desligada'}**\n`
      + `Bio: ${dados.bio ? `“${dados.bio}”` : 'nenhuma (o /perfil mostra a frase padrão)'}\n`
      + `Banner personalizado: **${statusBanner}**`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      possuidos.map((t) => `${t.id === dados.equippedTheme ? `${emojiText('status_on')} ` : ''}**${t.nome}**${t.id === dados.equippedTheme ? ' — equipado' : ''}`).join('\n'),
    ),
  );
  // Linha(s) de equipar: um botão por tema possuído (menos o equipado)
  // + Desequipar. No máximo 5 botões por linha.
  const botoesEquipar = possuidos
    .filter((t) => t.id !== dados.equippedTheme)
    .map((t) => new ButtonBuilder()
      .setCustomId(`btn_inv_equipar:${t.id}`)
      .setLabel(`Equipar ${t.nome}`)
      .setEmoji(emojiOption('quadro'))
      .setStyle(ButtonStyle.Secondary));
  botoesEquipar.push(
    new ButtonBuilder()
      .setCustomId('btn_inv_desequipar')
      .setLabel('Desequipar')
      .setEmoji(emojiOption('status_off'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(dados.equippedTheme === 'padrao'),
  );
  for (let i = 0; i < botoesEquipar.length; i += 5) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(botoesEquipar.slice(i, i + 5)),
    );
  }
  // Linha de ações: Yuna, bio.
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_inv_yuna')
        .setLabel(dados.mostrarYuna ? 'Tirar a Yuna do fundo' : 'Colocar a Yuna no fundo')
        .setEmoji(emojiOption('toggle'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_inv_bio')
        .setLabel('Definir bio')
        .setEmoji(emojiOption('msg'))
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId('btn_inv_bio_remover')
        .setLabel('Remover bio')
        .setEmoji(emojiOption('apagar'))
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!dados.bio),
    ),
  );
  // Linha do banner: definir (mostra como usar o /banner), remover
  // (grátis, volta ao tema) e usar o banner já salvo (grátis).
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_definir')
        .setLabel('Definir banner')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_remover')
        .setLabel('Remover banner')
        .setEmoji(emojiOption('apagar'))
        .setStyle(ButtonStyle.Danger)
        .setDisabled(!banner?.ativo),
      new ButtonBuilder()
        .setCustomId('btn_inv_banner_usar')
        .setLabel('Usar meu banner')
        .setEmoji(emojiOption('quadro'))
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(!banner || banner.ativo),
    ),
  );
  return container;
}

module.exports = { containerLoja, containerConfirmarCompra, containerConfirmarBanner, containerTexto, containerInventario };
