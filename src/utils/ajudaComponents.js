// Componentes V2 do /ajuda: container com os comandos por categoria
// e um select menu para trocar de categoria.
const {
  ActionRowBuilder,
  ContainerBuilder,
  SectionBuilder,
  SeparatorBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');

const CATEGORIAS = {
  geral: {
    label: 'Geral',
    emoji: '📋',
    descricao: 'Comandos do dia a dia',
    comandos: ['ajuda', 'avatar', 'enquete', 'ping', 'servidor', 'sugerir', 'userinfo'],
  },
  moderacao: {
    label: 'Moderação',
    emoji: '🛡️',
    descricao: 'Ferramentas para a staff',
    comandos: ['ban', 'configurar', 'kick', 'limpar'],
  },
  economia: {
    label: 'Economia',
    emoji: '💰',
    descricao: 'Moedas, daily e apostas',
    comandos: ['apostar', 'daily', 'saldo', 'top', 'trabalhar', 'transferir'],
  },
  niveis: {
    label: 'Níveis',
    emoji: '⭐',
    descricao: 'XP, rank e leaderboard',
    comandos: ['leaderboard', 'rank'],
  },
};

function menuCategorias(selecionada) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('menu_ajuda')
    .setPlaceholder('Escolha uma categoria')
    .addOptions(
      Object.entries(CATEGORIAS).map(([valor, cat]) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(cat.label)
          .setValue(valor)
          .setDescription(cat.descricao)
          .setEmoji(cat.emoji)
          .setDefault(valor === selecionada),
      ),
    );
  return new ActionRowBuilder().addComponents(menu);
}

function textoComandos(client, categoria) {
  return CATEGORIAS[categoria].comandos
    .map((nome) => {
      const cmd = client.commands.get(nome);
      return cmd ? `**/${cmd.data.name}** — ${cmd.data.description}` : null;
    })
    .filter(Boolean)
    .join('\n');
}

function containerAjuda(client, categoria = null, usuario = null) {
  const avatar = client.user.displayAvatarURL({ size: 128 });
  // Sem cor de destaque: container limpo, no estilo dos bots famosos.
  const container = new ContainerBuilder();

  container.addSectionComponents(
    new SectionBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent('# 🤖 Ajuda da Yuna'),
        new TextDisplayBuilder().setContent(
          categoria
            ? `**${CATEGORIAS[categoria].emoji} ${CATEGORIAS[categoria].label}** — ${CATEGORIAS[categoria].descricao}`
            : 'Escolhe uma categoria no menu abaixo pra ver os comandos.',
        ),
      )
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar)),
  );

  container.addSeparatorComponents(new SeparatorBuilder());

  if (categoria) {
    container.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(textoComandos(client, categoria)),
    );
  } else {
    const resumo = Object.entries(CATEGORIAS)
      .map(
        ([, cat]) => `${cat.emoji} **${cat.label}** — ${cat.comandos.length} comandos`,
      )
      .join('\n');
    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(resumo));
  }

  container.addSeparatorComponents(new SeparatorBuilder());
  container.addActionRowComponents(menuCategorias(categoria));
  const hora = new Date().toLocaleTimeString('pt-BR', {
    timeZone: 'America/Recife',
    hour: '2-digit',
    minute: '2-digit',
  });
  const quem = usuario ? ` • por ${usuario.displayName ?? usuario.username}` : '';
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`-# Feito com discord.js v14 • ${hora}${quem} 💜`),
  );

  return container;
}

module.exports = { CATEGORIAS, containerAjuda, menuCategorias };
