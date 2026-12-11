const { ContainerBuilder, MessageFlags, SlashCommandBuilder, TextDisplayBuilder } = require('discord.js');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('ping').setDescription('🏓 Veja a latência da Kurova'),
  async execute(interaction) {
    const container = new ContainerBuilder()
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `# ${emojiText('raquete')} Pong!\n`
          + `**Latência:** ${interaction.client.ws.ping} ms`,
        ),
      );
    await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
  },
};
