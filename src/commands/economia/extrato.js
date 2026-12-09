// /extrato: extrato do Yuna Pay neste servidor (efêmero — informação
// financeira não aparece em canal público). Mostra transferências
// enviadas e recebidas, com valores, datas e IDs, 10 por página, com
// filtros por período e por tipo. Os builders são exportados para o
// handler dos botões de paginação (yunapayInteractions.js).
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
const { formatar } = require('../../database/economy');
const store = require('../../systems/yunapay/store');
const { paginaRanking, POR_PAGINA } = require('../../utils/ranking');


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

function containerExtrato(client, guildId, user, { tipo = 'todas', periodo = 'tudo', pagina = 1 } = {}) {
  const entradas = filtrarExtrato(guildId, user.id, { tipo, periodo });
  const { itens, pagina: paginaFinal, totalPaginas, total } = paginaRanking(entradas, pagina, POR_PAGINA);
  const enviado = entradas.filter((t) => t.remetenteId === user.id).reduce((s, t) => s + t.valor, 0);
  const recebido = entradas.filter((t) => t.destinatarioId === user.id).reduce((s, t) => s + t.valor, 0);

  const container = new ContainerBuilder();
  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent('# 💸 Extrato — Yuna Pay'),
        new TextDisplayBuilder().setContent(`${TIPOS[tipo] ?? 'Todas'} • ${PERIODOS[periodo]?.rotulo ?? 'Tudo'} • ${total} ${total === 1 ? 'transferência' : 'transferências'}`),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(client.user.displayAvatarURL({ size: 128 }))),
  );
  container.addSeparatorComponents(new SeparatorBuilder());

  if (itens.length === 0) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent('Nenhuma transferência nesse período. Use /transferir pra começar!'),
    );
  } else {
    const linhas = itens.map((t) => {
      const enviou = t.remetenteId === user.id;
      const seta = enviou ? '↑' : '↓';
      const outro = enviou ? t.destinatarioId : t.remetenteId;
      const papel = enviou ? 'para' : 'de';
      const data = `<t:${Math.floor(t.data / 1000)}:d>`;
      const taxaTxt = t.taxa > 0 ? ` (taxa ${formatar(t.taxa)})` : '';
      return `${seta} **${formatar(t.valor)} moedas** — ${papel} <@${outro}> — ${data}${taxaTxt}\n-# ID: ${t.id}${t.descricao ? ` • ${t.descricao}` : ''}`;
    });
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(linhas.join('\n')));
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Página ${paginaFinal} de ${totalPaginas} • Enviado: ${formatar(enviado)} • Recebido: ${formatar(recebido)}`),
  );
  return { container, pagina: paginaFinal, totalPaginas, total };
}

function botoesExtrato(pagina, totalPaginas, tipo, periodo) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`btn_yp_pag:${pagina - 1}:${tipo}:${periodo}`)
      .setLabel('Anterior')
      .setEmoji('◀️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina <= 1),
    new ButtonBuilder()
      .setCustomId(`btn_yp_atualizar:${pagina}:${tipo}:${periodo}`)
      .setLabel('Atualizar')
      .setEmoji('🔄')
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`btn_yp_pag:${pagina + 1}:${tipo}:${periodo}`)
      .setLabel('Próximo')
      .setEmoji('▶️')
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(pagina >= totalPaginas),
  );
  return row;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('extrato')
    .setDescription('💸 Veja seu extrato do Yuna Pay')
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
      await interaction.reply({ content: 'O extrato só funciona dentro de um servidor.', ephemeral: true });
      return;
    }
    const tipo = interaction.options.getString('tipo') ?? 'todas';
    const periodo = interaction.options.getString('periodo') ?? 'tudo';
    const { container, pagina, totalPaginas, total } = containerExtrato(
      interaction.client, interaction.guild.id, interaction.user, { tipo, periodo, pagina: 1 },
    );
    const components = [container];
    if (total > 0) components.push(botoesExtrato(pagina, totalPaginas, tipo, periodo));
    await interaction.reply({ components, flags: MessageFlags.IsComponentsV2, ephemeral: true });
  },
  containerExtrato,
  botoesExtrato,
  filtrarExtrato,
  periodoMs,
  inicioDoDiaRecife,
};
