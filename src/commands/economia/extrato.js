// /extrato: extrato de transferências neste servidor (efêmero — informação
// financeira não aparece em canal público). Painel financeiro premium
// em Components V2, no padrão Banco/Transferência — SEM acento roxo
// (containers sem cor, padrão do Discord).
//  - Cartão 1: cabeçalho EXTRATO + resumo (enviado, recebido,
//    transações, saldo atual) + filtros interativos de tipo e período.
//  - Cartão 2: histórico com UM cartão (Section) por transação — valor
//    em destaque, entrada/saída, outro usuário, data e hora, status —
//    cada um com botão Detalhes; rodapé com a página e paginação.
// A tela de detalhes (containerDetalhes) mostra o ID em bloco de
// código + botão Copiar ID (o Discord não deixa o bot escrever na
// área de transferência do usuário) e botão Voltar ao extrato.
// Os builders são exportados para o handler dos botões
// (yunapayInteractions.js).
// REGRA CRÍTICA: Section SEMPRE precisa de accessory (miniatura ou
// botão) — o cabeçalho só usa Section quando há avatar da Kurova; sem
// avatar, usa TextDisplay direto (o toJSON do Section quebra sem
// accessory). Cada Section de transação sempre tem o botão Detalhes.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { nomeMoeda } = require('../../database/config');
const store = require('../../systems/yunapay/store');
const { paginaRanking } = require('../../utils/ranking');
const { emojiText, emojiOption } = require('../../utils/emojis');
const { diaRecife } = require('../../systems/economia/juros');

// 5 por página: cada transação é uma Section com botão Detalhes, e o
// contêiner do histórico tem no máximo 10 componentes (5 Sections +
// separador + rodapé + paginação).
const POR_PAGINA_EXTRATO = 5;

const PERIODOS = {
  hoje: { rotulo: 'Hoje', ms: 'hoje' },
  '7dias': { rotulo: 'Últimos 7 dias', ms: 7 * 24 * 60 * 60 * 1000 },
  '30dias': { rotulo: 'Últimos 30 dias', ms: 30 * 24 * 60 * 60 * 1000 },
  tudo: { rotulo: 'Tudo', ms: null },
};
const TIPOS = {
  todas: 'Todas',
  enviadas: 'Enviadas',
  recebidas: 'Recebidas',
};

// Início do dia de hoje em Recife (UTC-3 o ano todo, sem horário de
// verão): meia-noite em Recife = 03:00 UTC.
function inicioDoDiaRecife(agora = Date.now()) {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(agora));
  const y = partes.find((p) => p.type === 'year').value;
  const m = partes.find((p) => p.type === 'month').value;
  const d = partes.find((p) => p.type === 'day').value;
  return Date.UTC(Number(y), Number(m) - 1, Number(d), 3, 0, 0);
}

function periodoMs(periodo, agora = Date.now()) {
  const def = PERIODOS[periodo] ?? PERIODOS.tudo;
  if (def.ms === 'hoje') return agora - inicioDoDiaRecife(agora);
  return def.ms;
}

function filtrarExtrato(guildId, userId, { tipo = 'todas', periodo = 'tudo', agora = Date.now() } = {}) {
  return store.listarTransacoes(guildId, userId, { tipo, periodoMs: periodoMs(periodo, agora), agora });
}

// Um "cartão": ícone + valor em destaque + legenda pequena (mesmo
// padrão do /serverinfo V2 e do /sacar).
function cartao(icone, valor, rotulo) {
  return `${icone} **${valor}** ${rotulo}`;
}

// Célula da coluna esquerda: igual ao cartão, com preenchimento para a
// segunda coluna começar sempre no mesmo ponto. O preenchimento é
// calculado pelo comprimento VISÍVEL (sem o markup do emoji), não pelo
// tamanho da string.
function celulaEsq(icone, valor, rotulo) {
  const raw = cartao(icone, valor, rotulo);
  const vis = 2 + 1 + String(valor).length + 1 + rotulo.length;
  return raw + ' '.repeat(Math.max(2, 24 - vis));
}

// Cabeçalho EXTRATO: título + subtítulo, com a miniatura da Kurova
// quando há avatar; sem avatar, TextDisplay direto (Section sem
// accessory quebra o toJSON).
function adicionarCabecalho(container, client, subtitulo) {
  const avatar = client?.user?.displayAvatarURL?.({ size: 128 }) ?? null;
  const textos = [
    new TextDisplayBuilder().setContent(`# ${emojiText('dinheiro')} EXTRATO`),
    new TextDisplayBuilder().setContent(subtitulo),
  ];
  if (avatar) {
    container.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(...textos)
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
    );
  } else {
    container.addTextDisplayComponents(...textos);
  }
}

// Filtro de tipo: o ativo fica em destaque (Primary); trocar o filtro
// volta para a página 1.
function botoesFiltroTipo(tipo, periodo, executorId) {
  const botao = (valor, rotulo, emoji) => new ButtonBuilder()
    .setCustomId(`btn_yp_ftipo:${valor}:${periodo}:${executorId}`)
    .setLabel(rotulo)
    .setEmoji(emojiOption(emoji))
    .setStyle(valor === tipo ? ButtonStyle.Primary : ButtonStyle.Secondary);
  return new ActionRowBuilder().addComponents(
    botao('todas', 'Todas', 'lista'),
    botao('enviadas', 'Enviadas', 'seta_dir'),
    botao('recebidas', 'Recebidas', 'seta_esq'),
  );
}

// Filtro de período: o ativo fica em destaque (Primary); trocar o
// filtro volta para a página 1.
function botoesFiltroPeriodo(tipo, periodo, executorId) {
  const botao = (valor, rotulo, emoji) => new ButtonBuilder()
    .setCustomId(`btn_yp_fperiodo:${tipo}:${valor}:${executorId}`)
    .setLabel(rotulo)
    .setEmoji(emojiOption(emoji))
    .setStyle(valor === periodo ? ButtonStyle.Primary : ButtonStyle.Secondary);
  return new ActionRowBuilder().addComponents(
    botao('hoje', 'Hoje', 'calendario'),
    botao('7dias', '7 dias', 'calendario'),
    botao('30dias', '30 dias', 'calendario'),
    botao('tudo', 'Tudo', 'lista'),
  );
}

// Um cartão de transação: valor em destaque com sinal de entrada
// (verde, +) ou saída (vermelho, -), outro usuário, data e hora,
// status e extras (taxa, descrição). O botão Detalhes é o accessory
// da Section — e é ele que garante que a Section sempre tem accessory.
function secaoTransacao(t, userId, { tipo, periodo, pagina, executorId, nomeMoeda: nome = 'moedas' }) {
  const enviou = t.remetenteId === userId;
  const outro = enviou ? t.destinatarioId : t.remetenteId;
  const sinal = enviou ? '-' : '+';
  const icone = enviou ? emojiText('ponto_vermelho') : emojiText('ponto_verde');
  const verbo = enviou ? 'Enviado para' : 'Recebido de';
  const data = `<t:${Math.floor(t.data / 1000)}:f>`;
  const extras = [];
  if (t.taxa > 0) extras.push(`taxa ${formatar(t.taxa)} ${nome}`);
  if (t.descricao) extras.push(String(t.descricao).slice(0, 80));
  const linha2 = `-# ${data} • Concluída${extras.length ? ` • ${extras.join(' • ')}` : ''}`;
  return new SectionBuilder()
    .addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`${icone} **${sinal}${formatar(t.valor)} ${nome}** — ${verbo} <@${outro}>`),
      new TextDisplayBuilder().setContent(linha2),
    )
    .setButtonAccessory(
      new ButtonBuilder()
        .setCustomId(`btn_yp_detalhe:${t.id}:${tipo}:${periodo}:${pagina}:${executorId}`)
        .setLabel('Detalhes')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('id')),
    );
}

function containerExtrato(client, guildId, user, { tipo = 'todas', periodo = 'tudo', pagina = 1 } = {}) {
  const entradas = filtrarExtrato(guildId, user.id, { tipo, periodo });
  const { itens, pagina: paginaFinal, totalPaginas, total } = paginaRanking(entradas, pagina, POR_PAGINA_EXTRATO);
  const enviado = entradas.filter((t) => t.remetenteId === user.id).reduce((s, t) => s + t.valor, 0);
  const recebido = entradas.filter((t) => t.destinatarioId === user.id).reduce((s, t) => s + t.valor, 0);
  const carteira = getCarteira(user.id);
  const saldoAtual = carteira.moedas + carteira.banco;
  const jurosHoje = carteira.jurosDia === diaRecife() ? (Number(carteira.jurosUltimo) || 0) : 0;
  const jurosTotal = Number(carteira.jurosTotal) || 0;
  const executorId = user.id;
  const nome = nomeMoeda(guildId);

  // ---- Cartão 1: cabeçalho + resumo + filtros ----
  // Sem acento: transferências não usam roxo (nem outra cor de destaque).
  const container = new ContainerBuilder();
  adicionarCabecalho(
    container,
    client,
    `Extrato financeiro\n-# ${TIPOS[tipo] ?? 'Todas'} • ${PERIODOS[periodo]?.rotulo ?? 'Tudo'}`,
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(
      `## ${emojiText('grafico')} Resumo\n`
      + `${celulaEsq(emojiText('dinheiro'), `${formatar(enviado)} ${nome}`, 'Enviado')}${cartao(emojiText('moeda'), `${formatar(recebido)} ${nome}`, 'Recebido')}\n`
      + `${celulaEsq(emojiText('lista'), String(total), 'Transações')}${cartao(emojiText('maleta'), `${formatar(saldoAtual)} ${nome}`, 'Saldo total')}\n`
      + `-# Juros do banco: +${formatar(jurosHoje)} hoje • ${formatar(jurosTotal)} no total (1% ao dia, teto 500).`,
    ),
  );
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(botoesFiltroTipo(tipo, periodo, executorId));
  container.addActionRowComponents(botoesFiltroPeriodo(tipo, periodo, executorId));

  // ---- Cartão 2: histórico + rodapé + paginação ----
  const containerLista = new ContainerBuilder();
  if (itens.length === 0) {
    containerLista.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(`## ${emojiText('lista')} Histórico\nNenhuma transferência nesse período. Use o /transferir para começar.`),
    );
  } else {
    for (const t of itens) {
      containerLista.addSectionComponents(
        secaoTransacao(t, user.id, { tipo, periodo, pagina: paginaFinal, executorId, nomeMoeda: nome }),
      );
    }
  }
  containerLista.addSeparatorComponents(new SeparatorBuilder());
  containerLista.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Página ${paginaFinal} de ${totalPaginas} • ${total} ${total === 1 ? 'transferência' : 'transferências'}`),
  );
  if (total > 0) {
    containerLista.addActionRowComponents(botoesExtrato(paginaFinal, totalPaginas, tipo, periodo, executorId));
  }

  return {
    components: [container, containerLista],
    container,
    containerLista,
    pagina: paginaFinal,
    totalPaginas,
    total,
  };
}

// Tela de detalhes de uma transação: valor em destaque, de/para,
// data e hora, status, taxa e descrição (só quando existem) e o ID
// em bloco de código — fácil de copiar no celular. Botões: Copiar ID
// (responde em efêmero com o ID em bloco de código, no padrão do
// /serverinfo) e Voltar ao extrato (mesmo filtro e página).
function containerDetalhes(client, guildId, user, tx, { tipo = 'todas', periodo = 'tudo', pagina = 1 } = {}) {
  const enviou = tx.remetenteId === user.id;
  const outro = enviou ? tx.destinatarioId : tx.remetenteId;
  const sinal = enviou ? '-' : '+';
  const icone = enviou ? emojiText('ponto_vermelho') : emojiText('ponto_verde');
  const verbo = enviou ? 'Enviado para' : 'Recebido de';
  const nome = nomeMoeda(guildId);
  // Sem acento: transferências não usam roxo (nem outra cor de destaque).
  const container = new ContainerBuilder();
  adicionarCabecalho(container, client, 'Detalhes da transferência');
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`## ${icone} ${sinal}${formatar(tx.valor)} ${nome}`),
    new TextDisplayBuilder().setContent(`${verbo} <@${outro}>`),
  );
  const linhas = [
    `**Data:** <t:${Math.floor(tx.data / 1000)}:f>`,
    '**Status:** Concluída',
  ];
  if (tx.taxa > 0) linhas.push(`**Taxa:** ${formatar(tx.taxa)} ${nome}`);
  if (tx.descricao) linhas.push(`**Descrição:** ${tx.descricao}`);
  linhas.push(`**ID:** \`${tx.id}\``);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`btn_yp_copiarid:${tx.id}`)
        .setLabel('Copiar ID')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('id')),
      new ButtonBuilder()
        .setCustomId(`btn_yp_voltar:${tipo}:${periodo}:${pagina}:${user.id}`)
        .setLabel('Voltar ao extrato')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    ),
  );
  return container;
}

function botoesExtrato(pagina, totalPaginas, tipo, periodo, executorId = '') {
  const sufixo = executorId ? `:${executorId}` : '';
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_yp_pag:${pagina - 1}:${tipo}:${periodo}${sufixo}`)
      .setLabel('Anterior')
      .setEmoji(emojiOption('seta_esq'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_yp_atualizar:${pagina}:${tipo}:${periodo}${sufixo}`)
      .setLabel('Atualizar')
      .setEmoji(emojiOption('atualizar'))
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_yp_pag:${pagina + 1}:${tipo}:${periodo}${sufixo}`)
      .setLabel('Próximo')
      .setEmoji(emojiOption('seta_dir'))
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('extrato')
    .setDescription('Veja seu histórico de transferências')
    .addStringOption((o) =>
      o.setName('tipo').setDescription('Quais transferências mostrar').setRequired(false)
        .addChoices(
          { name: 'Todas', value: 'todas' },
          { name: 'Enviadas', value: 'enviadas' },
          { name: 'Recebidas', value: 'recebidas' },
        ),
    )
    .addStringOption((o) =>
      o.setName('periodo').setDescription('Período').setRequired(false)
        .addChoices(
          { name: 'Hoje', value: 'hoje' },
          { name: 'Últimos 7 dias', value: '7dias' },
          { name: 'Últimos 30 dias', value: '30dias' },
          { name: 'Tudo', value: 'tudo' },
        ),
    ),
  async execute(interaction) {
    if (!interaction.guild) {
      await interaction.reply({ content: `${emojiText('status_off')} O /extrato só funciona dentro de um servidor.`, flags: MessageFlags.Ephemeral });
      return;
    }
    const tipo = interaction.options.getString('tipo') ?? 'todas';
    const periodo = interaction.options.getString('periodo') ?? 'tudo';
    const { components } = containerExtrato(
      interaction.client, interaction.guild.id, interaction.user, { tipo, periodo, pagina: 1 },
    );
    await interaction.reply({ components, flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
  },
  POR_PAGINA_EXTRATO,
  containerExtrato,
  containerDetalhes,
  botoesExtrato,
  botoesFiltroTipo,
  botoesFiltroPeriodo,
  filtrarExtrato,
  periodoMs,
  inicioDoDiaRecife,
};
