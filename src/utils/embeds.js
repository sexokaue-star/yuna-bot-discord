// Componentes reutilizáveis: botões e menus de exemplo.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} = require('discord.js'); const { emojiOption } = require('./emojis');

function botoesExemplo() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('abrir_sugestao').setLabel('Sugerir').setEmoji(emojiOption('lampada')).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('site').setLabel('Site').setStyle(ButtonStyle.Link).setURL('https://discord.com'),
  );
}

function menuCargosExemplo() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('menu_cargos')
      .setPlaceholder('Escolha um cargo')
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Anúncios').setValue('Anúncios').setEmoji(emojiOption('megafone')),
        new StringSelectMenuOptionBuilder().setLabel('Eventos').setValue('Eventos').setEmoji(emojiOption('festa')),
        new StringSelectMenuOptionBuilder().setLabel('Jogos').setValue('Jogos').setEmoji(emojiOption('controle')),
      ),
  );
}

module.exports = { botoesExemplo, menuCargosExemplo };
