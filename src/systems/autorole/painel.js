// Painel Components V2 do /autorole.
// Container padrão do Discord, SEM accent. Os dados continuam na
// mesma chave cargosAuto de data/config.json (por guildId): quem já
// configurou pelo /config não perde nada com a separação.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  RoleSelectMenuBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { getCargosAuto } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');

const MAX_CARGOS_AUTOROLE = 10;

function cid(base, userId) {
  return `${base}:${userId || '0'}`;
}

function opcaoMenu(label, value, descricao, emoji) {
  const opcao = new StringSelectMenuOptionBuilder()
    .setLabel(label)
    .setValue(value)
    .setDescription(descricao);
  if (emoji) opcao.setEmoji(emojiOption(emoji));
  return opcao;
}

function cabecalho(container, avatarUrl) {
  const titulo = `## ${emojiText('escudo')} Autorole - Kurova`;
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

function cargosTexto(roleIds) {
  return roleIds.length > 0
    ? roleIds.map((id) => `<@&${id}>`).join(' ')
    : '`Nada definido`';
}

function textoPainel(guild) {
  const cfg = getCargosAuto(guild.id);
  return [
    '• **Bem-vindo(a) ao sistema de cargos automáticos da Kurova!**',
    '  ◦ Quando um novo usuário entrar no servidor, ele receberá automaticamente os cargos configurados. Utilize o **menu abaixo** para configurar.',
    '',
    '• **Informações sobre o sistema:**',
    `  ◦ **Status:** \`${cfg.enabled ? 'Ativado' : 'Desativado'}\``,
    `  ◦ **Cargos que serão atribuídos:** ${cargosTexto(cfg.roleIds)}`,
    '-# A Kurova precisa da permissão Gerenciar Cargos e o cargo dela precisa estar acima dos cargos que ela vai atribuir.',
  ].join('\n');
}

function containerAutorole(guild, userId, avatarUrl = null) {
  const cfg = getCargosAuto(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(textoPainel(guild)));
  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(cid('menu_autorole', userId))
        .setPlaceholder('Selecione a opção desejada para configurar.')
        .addOptions(
          cfg.enabled
            ? opcaoMenu('Desativar', 'desativar', 'Desative o sistema de autorole.', 'ponto_vermelho')
            : opcaoMenu('Ativar', 'ativar', 'Ative o sistema de autorole.', 'ponto_verde'),
          opcaoMenu('Adicionar cargos', 'adicionar', 'Adicione à lista cargos que o usuário irá receber.', 'escudo'),
          opcaoMenu('Remover cargos', 'remover', 'Remova da lista cargos não desejados para o sistema.', 'apagar'),
        ),
    ),
  );
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function botaoVoltar(userId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(cid('btn_autorole_voltar', userId))
      .setLabel('Voltar')
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(emojiOption('seta_esq')),
  );
}

function containerAutoroleAdicionar(guild, userId, avatarUrl = null) {
  const cfg = getCargosAuto(guild.id);
  const vagas = Math.max(0, MAX_CARGOS_AUTOROLE - cfg.roleIds.length);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Adicionar cargos**',
    `  ◦ **Cargos atuais:** ${cargosTexto(cfg.roleIds)}`,
    vagas > 0
      ? `  ◦ Selecione até **${vagas}** cargo(s) no **menu abaixo**.`
      : `  ◦ O limite de **${MAX_CARGOS_AUTOROLE} cargos** já foi atingido. Remova um cargo para adicionar outro.`,
    '-# Cargos gerenciados por integrações, @everyone e cargos acima da Kurova não entram na lista.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (vagas > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new RoleSelectMenuBuilder()
          .setCustomId(cid('menu_autorole_adicionar', userId))
          .setPlaceholder('Selecione os cargos para adicionar.')
          .setMinValues(1)
          .setMaxValues(vagas),
      ),
    );
  }
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

function nomeCargo(guild, roleId) {
  const nome = guild.roles?.cache?.get?.(roleId)?.name;
  return String(nome || roleId).slice(0, 100);
}

function containerAutoroleRemover(guild, userId, avatarUrl = null) {
  const cfg = getCargosAuto(guild.id);
  const container = new ContainerBuilder();
  cabecalho(container, avatarUrl);
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent([
    '• **Remover cargos**',
    `  ◦ **Cargos atuais:** ${cargosTexto(cfg.roleIds)}`,
    cfg.roleIds.length > 0
      ? '  ◦ Selecione no **menu abaixo** os cargos que sairão da lista.'
      : '  ◦ Não há cargos configurados para remover.',
  ].join('\n')));
  container.addSeparatorComponents(new SeparatorBuilder());
  if (cfg.roleIds.length > 0) {
    container.addActionRowComponents(
      new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(cid('menu_autorole_remover', userId))
          .setPlaceholder('Selecione os cargos para remover.')
          .setMinValues(1)
          .setMaxValues(Math.min(MAX_CARGOS_AUTOROLE, cfg.roleIds.length))
          .addOptions(cfg.roleIds.map((roleId) =>
            opcaoMenu(nomeCargo(guild, roleId), roleId, 'Remover este cargo do autorole.', 'escudo'))),
      ),
    );
  }
  container.addActionRowComponents(botaoVoltar(userId));
  container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${guild.name}`));
  return container;
}

module.exports = {
  MAX_CARGOS_AUTOROLE,
  containerAutorole,
  containerAutoroleAdicionar,
  containerAutoroleRemover,
  textoPainel,
};
