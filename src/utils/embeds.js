// Componentes reutilizáveis: botões e menus de exemplo.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} = require('discord.js');

function botoesExemplo() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('abrir_sugestao').setLabel('💡 Sugerir').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('site').setLabel('Site').setStyle(ButtonStyle.Link).setURL('https://discord.com'),
  );
}

function menuCargosExemplo() {
  return new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId('menu_cargos')
      .setPlaceholder('Escolha um cargo')
      .addOptions(
        new StringSelectMenuOptionBuilder().setLabel('Anúncios').setValue('Anúncios').setEmoji('📢'),
        new StringSelectMenuOptionBuilder().setLabel('Eventos').setValue('Eventos').setEmoji('🎉'),
        new StringSelectMenuOptionBuilder().setLabel('Jogos').setValue('Jogos').setEmoji('🎮'),
      ),
  );
}

module.exports = { botoesExemplo, menuCargosExemplo };
