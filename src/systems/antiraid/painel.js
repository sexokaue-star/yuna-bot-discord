// Painel Components V2 do /antiraid — mesmo padrão do /autorole
// e do /cblock: container padrão do Discord, SEM accent,
// pontinhos •/◦, marcações e rodapé em -#. Dados em
// data/config.json, chave antiraid por guildId (backup GitHub já
// existente via database/config.js). Desligado por padrão;
// 0 numa regra = regra desligada.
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
const { getAntiraid } = require('../../database/config');
const { OPCOES_ANTIRAID } = require('./regras');
const { emojiText, emojiOption } = require('../../utils/emojis');

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function opcaoMenu(label, value, descricao, emoji, padrao = false) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label)
    .setValue(value)
    .setDescription(descricao)
    .setDefault(padrao);
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('escudo')} Anti-raid - Kurova`;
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
}

// Como cada regra aparece no painel e nos sub-selects.
const VISTAS_ANTIRAID = {
  idade: {
    titulo: 'Idade mínima da conta',
    campo: 'idadeMinDias',
    emoji: 'calendario',
    instrucao: 'Contas mais novas que o mínimo são **expulsas ao entrar**. Selecione no **menu abaixo**.',
    placeholder: 'Selecione a idade mínima da conta.',
    formatar: (v) => (v === 0 ? '`Desligada`' : `\`${v} dia(s)\``),
    rotulo: (v) => (v === 0 ? 'Desligada' : `${v} dia(s)`),
    descricaoOpcao: (v) => (v === 0
      ? 'Não expulsa por idade da conta.'
      : `Expulsa contas com menos de ${v} dia(s).`),
  },
  entradas: {
    titulo: 'Entradas por minuto',
    campo: 'maxEntradasMin',
    emoji: 'usuario',
    instrucao: 'Acima do limite numa janela de **60 segundos**, quem exceder é **expulso**. Selecione no **menu abaixo**.',
    placeholder: 'Selecione o limite de entradas por minuto.',
    formatar: (v) => (v === 0 ? '`Desligada`' : `\`${v} por minuto\``),
    rotulo: (v) => (v === 0 ? 'Desligada' : `${v} por minuto`),
    descricaoOpcao: (v) => (v === 0
      ? 'Não limita entradas por minuto.'
      : `Expulsa quem entrar acima de ${v} entradas em 1 minuto.`),
  },
  mencoes: {
    titulo: 'Menções em massa',
    campo: 'mencoesMax',
    emoji: 'mencao',
    instrucao: 'Mensagem acima do limite (usuários + cargos; @everyone/@here conta como estouro) é **apagada** e o autor recebe **timeout**. Selecione no **menu abaixo**.',
    placeholder: 'Selecione o limite de menções por mensagem.',
    formatar: (v) => (v === 0 ? '`Desligada`' : `\`${v} por mensagem\``),
    rotulo: (v) => (v === 0 ? 'Desligada' : `${v} por mensagem`),
    descricaoOpcao: (v) => (v === 0
      ? 'Não pune menções em massa.'
      : `Apaga e dá timeout acima de ${v} menções numa mensagem.`),
  },
  timeout: {
    titulo: 'Tempo de timeout',
    campo: 'timeoutMin',
    emoji: 'relogio',
    instrucao: 'Tempo do timeout aplicado pela regra de **menções em massa**. Selecione no **menu abaixo**.',
    placeholder: 'Selecione o tempo de timeout.',
    formatar: (v) => `\`${v} minuto(s)\``,
    rotulo: (v) => `${v} minuto(s)`,
    descricaoOpcao: (v) => `Timeout de ${v} minuto(s) por menções em massa.`,
  },
};

function textoPainel(guild) {
  const cfg = getAntiraid(guild.id);
  return [
    '• **Bem-vindo(a) ao sistema anti-raid da Kurova!**',
    '  ◦ Com o sistema ativado, contas novas, entradas em massa e menções em massa são punidas automaticamente. Utilize o **menu abaixo** para configurar.',
    '',
    '• **Informações sobre o sistema:**',
    `  ◦ **Status:** \`${cfg.enabled ? 'Ativado' : 'Desativado'}\``,
    `  ◦ **Idade mínima da conta:** ${VISTAS_ANTIRAID.idade.formatar(cfg.idadeMinDias)}`,
    `  ◦ **Entradas por minuto:** ${VISTAS_ANTIRAID.entradas.formatar(cfg.maxEntradasMin)}`,
    `  ◦ **Menções em massa:** ${VISTAS_ANTIRAID.mencoes.formatar(cfg.mencoesMax)}`,
    `  ◦ **Tempo de timeout:** ${VISTAS_ANTIRAID.timeout.formatar(cfg.timeoutMin)}`,
    '-# Bots, dono do servidor e administradores nunca são punidos. A Kurova precisa das permissões Expulsar Membros e Moderar Membros, com o cargo dela acima dos membros punidos.',
  ].join('\n');
}

function containerAntiraid(guild, userId, avatarUrl = null) {
  const cfg = getAntiraid(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoPainel(guild)));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_antiraid', userId))
        .setPlaceholder('Selecione a opção desejada para configurar.')
        .addOptions(
          cfg.enabled
            ? opcaoMenu('Desativar', 'desativar', 'Desative o sistema anti-raid.', 'ponto_vermelho')
            : opcaoMenu('Ativar', 'ativar', 'Ative o sistema anti-raid.', 'ponto_verde'),
          opcaoMenu('Idade mínima da conta', 'idade', 'Expulsa contas mais novas que o mínimo ao entrar.', 'calendario'),
          opcaoMenu('Entradas por minuto', 'entradas', 'Expulsa quem exceder o limite de entradas em 1 minuto.', 'usuario'),
          opcaoMenu('Menções em massa', 'mencoes', 'Apaga a mensagem e dá timeout por menções em massa.', 'mencao'),
          opcaoMenu('Tempo de timeout', 'timeout', 'Tempo do timeout por menções em massa.', 'relogio'),
        ),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function botaoVoltar(userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid('btn_antiraid_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

function containerAntiraidVista(guild, userId, vista, avatarUrl = null) {
  const info = VISTAS_ANTIRAID[vista];
  if (!info) return containerAntiraid(guild, userId, avatarUrl);
  const cfg = getAntiraid(guild.id);
  const atual = cfg[info.campo];
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    `• **${info.titulo}**`,
    `  ◦ **Atual:** ${info.formatar(atual)}`,
    `  ◦ ${info.instrucao}`,
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid(`menu_antiraid_${vista}`, userId))
        .setPlaceholder(info.placeholder)
        .addOptions(OPCOES_ANTIRAID[info.campo].map((valor) => opcaoMenu(
          info.rotulo(valor),
          String(valor),
          info.descricaoOpcao(valor),
          valor === 0 ? 'ponto_vermelho' : info.emoji,
          valor === atual,
        ))),
    ),
  );
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

module.exports = {
  VISTAS_ANTIRAID,
  containerAntiraid,
  containerAntiraidVista,
  textoPainel,
};
