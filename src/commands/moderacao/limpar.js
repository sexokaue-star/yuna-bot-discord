const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js'); const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('limpar')
    .setDescription('Apaga mensagens do canal (só moderação)')
    .addIntegerOption((o) => o.setName('quantidade').setDescription('1 a 100 mensagens').setRequired(true).setMinValue(1).setMaxValue(100))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),
  async execute(interaction) {
    const qtd = interaction.options.getInteger('quantidade');
    await interaction.deferReply({ ephemeral: true });
    const apagadas = await interaction.channel.bulkDelete(qtd, true);
    await interaction.editReply(`${emojiText('vassoura')} Apaguei **${apagadas.size}** mensagens.`);
  },
};
