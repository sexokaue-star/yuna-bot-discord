const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('sugerir').setDescription('💡 Envie uma sugestão para a Yuna'),
  async execute(interaction) {
    await interaction.reply({
      content: 'Clique no botão abaixo pra enviar sua sugestão:',
      components: [interaction.client.botoesExemplo()],
    });
  },
};
