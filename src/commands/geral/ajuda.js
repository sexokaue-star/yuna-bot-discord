const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('Lista todos os comandos do bot'),
  async execute(interaction) {
    const cmds = [...interaction.client.commands.values()]
      .map((c) => `**/${c.data.name}** — ${c.data.description}`)
      .join('\n');
    const embed = new EmbedBuilder()
      .setTitle('🤖 Comandos do bot')
      .setDescription(cmds)
      .setColor(0x8b5cf6)
      .setFooter({ text: 'Feito com discord.js v14' });
    await interaction.reply({ embeds: [embed] });
  },
};
