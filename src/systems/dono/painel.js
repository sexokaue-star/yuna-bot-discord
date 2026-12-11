// Painel do dono (/dono) — Components V2 sem accent, padrão visual
// atual: título com traço, detalhe em `-#`, emojis monocromáticos.
// Só o dono abre e navega: todo customId carrega o ID do dono e o
// handler (events/donoInteractions.js) confere de novo em cada clique.
// O estado da tela de Moedas (destino/ação) viaja no customId, sem
// sessão no servidor.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  UserSelectMenuBuilder,
} = require('discord.js');
const { formatar } = require('../../database/economy');
const { emojiOption, emojiText } = require('../../utils/emojis');
const store = require('./store');
const { ACOES, DESTINOS, previaAjuste } = require('./moedas');

const SECOES = {
  moedas: { nome: 'Moedas', emoji: 'moeda', descricao: 'Adicionar ou remover moedas de um usuário' },
  estatisticas: { nome: 'Estatísticas', emoji: 'grafico', descricao: 'Servidores, usuários, uptime e ping' },
  opcoes: { nome: 'Opções do bot', emoji: 'engrenagem', descricao: 'Manutenção, status e emojis' },
  pedidos: { nome: 'Pedidos pro Xodó', emoji: 'lampada', descricao: 'Anotar alterações para o Xodó fazer depois' },
};
const ORDEM_SECOES = Object.keys(SECOES);

function cid(base, donoId, ...extra) {
  return [base, donoId, ...extra].join(':');
}

function menuPrincipal(vistaAtual, donoId) {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(cid('menu_dono', donoId))
      .setPlaceholder('Ir para uma seção…')
      .addOptions(
        ORDEM_SECOES.map((id) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(SECOES[id].nome)
            .setValue(id)
            .setDescription(SECOES[id].descricao)
            .setDefault(id === vistaAtual)
            .setEmoji(emojiOption(SECOES[id].emoji)),
        ),
      ),
  );
}

function botoesNav(donoId, { voltar = true } = {}) {
  const botoes = [];
  if (voltar) {
    botoes.push(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_voltar', donoId))
        .setLabel('Voltar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('seta_esq')),
    );
  }
  botoes.push(
    new ButtonBuilder()
      .setCustomId(cid('btn_dono_atualizar', donoId))
      .setLabel('Atualizar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('atualizar')),
    new ButtonBuilder()
      .setCustomId(cid('btn_dono_fechar', donoId))
      .setLabel('Fechar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('cadeado')),
  );
  return new ActionRowBuilder().addComponents(...botoes);
}

function novoContainer(titulo, subtitulo) {
  const c = new ContainerBuilder();
  c.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`## ${titulo}\n-# ${subtitulo}`),
  );
  c.addSeparatorComponents(new SeparatorBuilder());
  return c;
}

function texto(c, conteudo) {
  c.addTextDisplayComponents(new TextDisplayBuilder().setContent(conteudo));
  return c;
}

function tituloSecao(id) {
  return `${emojiText(SECOES[id].emoji)} Painel do dono - ${SECOES[id].nome}`;
}

// ---------- Hub ----------
function containerHub(donoId) {
  const manutencao = store.manutencaoLigada();
  const pedidos = store.listarPedidos().length;
  const c = novoContainer(
    `${emojiText('coroa')} Painel do dono`,
    'Só você vê este painel. Tudo aqui vale para a Kurova inteira, em todos os servidores.',
  );
  texto(c, [
    `${emojiText('moeda')} **Moedas**`,
    '-# Adicionar ou remover moedas da carteira ou do banco de um usuário',
    `${emojiText('grafico')} **Estatísticas**`,
    '-# Servidores, usuários alcançados, uptime, ping e memória',
    `${emojiText('engrenagem')} **Opções do bot** ${emojiText(manutencao ? 'status_on' : 'status_off')}`,
    `-# Manutenção ${manutencao ? 'ligada' : 'desligada'} • Status ${store.getStatusPersonalizado() ? 'personalizado' : 'automático'}`,
    `${emojiText('lampada')} **Pedidos pro Xodó**`,
    `-# ${pedidos} pedido(s) anotado(s) para o Xodó ler depois`,
  ].join('\n'));
  c.addSeparatorComponents(new SeparatorBuilder());
  c.addActionRowComponents(menuPrincipal(null, donoId));
  c.addActionRowComponents(botoesNav(donoId, { voltar: false }));
  return c;
}

// ---------- Moedas ----------
function containerMoedas(donoId, { destino = 'carteira', acao = 'adicionar' } = {}) {
  const c = novoContainer(
    tituloSecao('moedas'),
    'Escolha a ação, onde mexer e o usuário. Depois você confirma vendo o antes e o depois.',
  );
  texto(c, [
    `**Ação:** ${ACOES[acao]} moedas`,
    `**Onde:** ${DESTINOS[destino]}`,
    '-# O ajuste entra no extrato do usuário neste servidor. Remover nunca deixa o saldo negativo.',
  ].join('\n'));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, destino, 'adicionar', 'acao'))
        .setLabel('Adicionar')
        .setStyle(acao === 'adicionar' ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setEmoji(emojiOption('mais')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, destino, 'remover', 'acao'))
        .setLabel('Remover')
        .setStyle(acao === 'remover' ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setEmoji(emojiOption('apagar')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, 'carteira', acao, 'destino'))
        .setLabel('Carteira')
        .setStyle(destino === 'carteira' ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setEmoji(emojiOption('moeda')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, 'banco', acao, 'destino'))
        .setLabel('Banco')
        .setStyle(destino === 'banco' ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setEmoji(emojiOption('banco')),
    ),
  );
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new UserSelectMenuBuilder()
        .setCustomId(cid('menu_dono_alvo', donoId, destino, acao))
        .setPlaceholder('Escolher o usuário…'),
    ),
  );
  c.addActionRowComponents(menuPrincipal('moedas', donoId));
  c.addActionRowComponents(botoesNav(donoId));
  return c;
}

function containerConfirmacao(donoId, { alvoId, destino, acao, valor, token, guildId }) {
  const previa = previaAjuste(alvoId, destino, acao, valor);
  const c = novoContainer(
    tituloSecao('moedas'),
    'Confira antes de aplicar. Nada foi mexido ainda.',
  );
  const linhas = [
    `**Usuário:** <@${alvoId}>`,
    `**Ação:** ${ACOES[acao]} ${formatar(valor)} moedas ${acao === 'remover' ? (destino === 'banco' ? 'do banco' : 'da carteira') : (destino === 'banco' ? 'no banco' : 'na carteira')}`,
    `**Saldo antes:** ${formatar(previa.antes)} moedas`,
    `**Saldo depois:** ${formatar(previa.depois)} moedas`,
  ];
  if (previa.clamp) {
    linhas.push(`-# ${emojiText('aviso')} O saldo é menor que o valor: serão removidas só ${formatar(previa.aplicado)} moedas, até zerar.`);
  }
  linhas.push(guildId
    ? '-# O ajuste entra no extrato do usuário neste servidor.'
    : '-# Sem servidor aqui, o ajuste não entra em extrato nenhum.');
  texto(c, linhas.join('\n'));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_confirmar', donoId, alvoId, destino, acao, valor, token))
        .setLabel('Confirmar')
        .setStyle(ButtonStyle.Success)
        .setEmoji(emojiOption('status_on')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, destino, acao))
        .setLabel('Cancelar')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('status_off')),
    ),
  );
  c.addActionRowComponents(menuPrincipal('moedas', donoId));
  return c;
}

function containerResultado(donoId, { alvoId, destino, acao, aplicado, antes, depois, clamp }) {
  const c = novoContainer(
    tituloSecao('moedas'),
    'Ajuste aplicado.',
  );
  const linhas = [
    `${emojiText('status_on')} **${formatar(aplicado)} moedas** ${acao === 'remover' ? 'removidas de' : 'adicionadas para'} <@${alvoId}> (${DESTINOS[destino].toLowerCase()})`,
    `**Saldo:** ${formatar(antes)} → ${formatar(depois)} moedas`,
  ];
  if (clamp) linhas.push('-# O valor pedido passava do saldo, então removeu só até zerar.');
  texto(c, linhas.join('\n'));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_moedas', donoId, destino, acao))
        .setLabel('Novo ajuste')
        .setStyle(ButtonStyle.Primary)
        .setEmoji(emojiOption('moeda')),
    ),
  );
  c.addActionRowComponents(menuPrincipal('moedas', donoId));
  c.addActionRowComponents(botoesNav(donoId));
  return c;
}

// ---------- Estatísticas ----------
function formatarUptime(ms) {
  const s = Math.floor((ms ?? 0) / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}min`;
  if (h > 0) return `${h}h ${m}min`;
  return `${m}min`;
}

function containerEstatisticas(client, donoId) {
  const guilds = [...(client?.guilds?.cache?.values?.() ?? [])];
  const membros = guilds.reduce((soma, g) => soma + (g.memberCount ?? 0), 0);
  const comandos = client?.commands?.size ?? 0;
  const ping = client?.ws?.ping;
  const memoriaMb = Math.round(process.memoryUsage().rss / 1024 / 1024);
  const c = novoContainer(
    tituloSecao('estatisticas'),
    'Números atuais da Kurova.',
  );
  texto(c, [
    `${emojiText('mundo')} **Servidores:** ${guilds.length}`,
    `${emojiText('usuario')} **Usuários alcançados:** ${formatar(membros)}`,
    `${emojiText('relogio')} **Uptime:** ${formatarUptime(client?.uptime)}`,
    `${emojiText('raquete')} **Ping:** ${Number.isFinite(ping) && ping >= 0 ? `${Math.round(ping)}ms` : 'medindo…'}`,
    `${emojiText('lista')} **Comandos registrados:** ${comandos}`,
    `-# ${Math.max(comandos - 1, 0)} públicos no /ajuda + este painel oculto`,
    `${emojiText('robo')} **Memória:** ${memoriaMb} MB`,
  ].join('\n'));
  c.addActionRowComponents(menuPrincipal('estatisticas', donoId));
  c.addActionRowComponents(botoesNav(donoId));
  return c;
}

// ---------- Opções do bot ----------
function containerOpcoes(donoId) {
  const manutencao = store.manutencaoLigada();
  const status = store.getStatusPersonalizado();
  const c = novoContainer(
    tituloSecao('opcoes'),
    'Opções gerais da Kurova. Cada mudança salva na hora e sobrevive a restart.',
  );
  texto(c, [
    `${emojiText(manutencao ? 'status_on' : 'status_off')} **Modo manutenção:** ${manutencao ? 'Ligado' : 'Desligado'}`,
    '-# Ligado, os comandos dos outros usuários respondem um aviso de manutenção. Você continua usando tudo.',
    `${emojiText('msg')} **Status:** ${status ? `"${status}"` : 'automático (rotação)'}`,
    '-# Status personalizado fica fixo até você apagar o texto no modal.',
  ].join('\n'));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_manutencao', donoId))
        .setLabel(manutencao ? 'Desligar manutenção' : 'Ligar manutenção')
        .setStyle(manutencao ? ButtonStyle.Success : ButtonStyle.Danger)
        .setEmoji(emojiOption('toggle')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_status', donoId))
        .setLabel('Trocar status')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('msg')),
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_emojis', donoId))
        .setLabel('Recarregar emojis')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(emojiOption('atualizar')),
    ),
  );
  c.addActionRowComponents(menuPrincipal('opcoes', donoId));
  c.addActionRowComponents(botoesNav(donoId));
  return c;
}

// ---------- Pedidos pro Xodó ----------
function containerPedidos(donoId) {
  const pedidos = store.listarPedidos();
  const c = novoContainer(
    tituloSecao('pedidos'),
    'Anote aqui o que você quer que o Xodó mude na Kurova.',
  );
  const linhas = [
    '-# Isto não é um chat ao vivo: o pedido fica salvo e o Xodó lê quando você avisar no chat com ele. Não há resposta automática por aqui.',
  ];
  if (pedidos.length === 0) {
    linhas.push('Nenhum pedido anotado ainda.');
  } else {
    for (const p of pedidos.slice(0, 5)) {
      const quando = `<t:${Math.floor(p.data / 1000)}:R>`;
      const trecho = p.texto.length > 180 ? `${p.texto.slice(0, 180)}…` : p.texto;
      linhas.push(`${emojiText('lampada')} ${trecho}`, `-# ${quando}`);
    }
    if (pedidos.length > 5) linhas.push(`-# E mais ${pedidos.length - 5} pedido(s) antigos.`);
  }
  texto(c, linhas.join('\n'));
  c.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(cid('btn_dono_pedido_novo', donoId))
        .setLabel('Novo pedido')
        .setStyle(ButtonStyle.Primary)
        .setEmoji(emojiOption('mais')),
    ),
  );
  if (pedidos.length > 0) {
    c.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(cid('menu_dono_pedido_apagar', donoId))
          .setPlaceholder('Apagar um pedido…')
          .addOptions(
            pedidos.slice(0, 10).map((p) =>
              new StringSelectMenuOptionBuilder()
                .setLabel(p.texto.slice(0, 90) || 'Pedido')
                .setValue(p.id)
                .setDescription(new Date(p.data).toLocaleDateString('pt-BR'))
                .setEmoji(emojiOption('apagar')),
            ),
          ),
      ),
    );
  }
  c.addActionRowComponents(menuPrincipal('pedidos', donoId));
  c.addActionRowComponents(botoesNav(donoId));
  return c;
}

function containerSecao(client, secao, donoId, extras = {}) {
  switch (secao) {
    case 'moedas': return containerMoedas(donoId, extras);
    case 'estatisticas': return containerEstatisticas(client, donoId);
    case 'opcoes': return containerOpcoes(donoId);
    case 'pedidos': return containerPedidos(donoId);
    default: return containerHub(donoId);
  }
}

module.exports = {
  SECOES,
  ORDEM_SECOES,
  containerHub,
  containerMoedas,
  containerConfirmacao,
  containerResultado,
  containerEstatisticas,
  containerOpcoes,
  containerPedidos,
  containerSecao,
  formatarUptime,
};
