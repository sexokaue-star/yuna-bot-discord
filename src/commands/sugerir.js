const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('sugerir').setDescription('Abre um formulário de sugestão (modal)'),
  async execute(interaction) {
    await interaction.reply({
      content: 'Clique no botão abaixo pra enviar sua sugestão:',
      components: [interaction.client.botoesExemplo()],
    });
  },
};
