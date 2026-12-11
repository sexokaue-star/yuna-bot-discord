// /sugerir — painel V2 para enviar uma sugestão para a Kurova.
// O botão abre um modal (handler em src/events/interactionCreate.js:
// 'abrir_sugestao' abre o modal, 'modal_sugestao' confirma o envio).
// O botão "Site" antigo (link para discord.com) foi removido — não
// levava a lugar nenhum. Acento = cor dos painéis do servidor.
const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SlashCommandBuilder,
  TextDisplayBuilder,
} = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText, emojiOption } = require('../../utils/emojis');

function containerSugerir(guildId = null) {
  const container = new ContainerBuilder().setAccentColor(getCorPainel(guildId));
  container.addTextDisplayComponents(
    new TextDisplayBuilder().setContent(`# ${emojiText('lampada')} Envie uma sugestão`),
    new TextDisplayBuilder().setContent('Tem uma ideia para a Kurova? Conte para a equipe no botão abaixo.'),
  );
  container.addActionRowComponents(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('abrir_sugestao')
        .setLabel('Enviar sugestão')
        .setEmoji(emojiOption('lampada'))
        .setStyle(ButtonStyle.Primary),
    ),
  );
  return container;
}

module.exports = {
  data: new SlashCommandBuilder().setName('sugerir').setDescription('💡 Envie uma sugestão para a Kurova'),
  async execute(interaction) {
    await interaction.reply({
      components: [containerSugerir(interaction.guildId)],
      flags: MessageFlags.IsComponentsV2,
    });
  },
  containerSugerir,
};
