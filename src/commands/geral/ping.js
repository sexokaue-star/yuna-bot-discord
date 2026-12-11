const { ContainerBuilder, MessageFlags, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('🏓 Veja a latência da Kurova'),
  async execute(interaction) {
    const container = new ContainerBuilder()
      .setAccentColor(getCorPainel(interaction.guildId))
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emojiText('raquete')} Pong!\n`
          + `**Latência:** ${interaction.client.ws.ping} ms`,
        ),
      );
    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
