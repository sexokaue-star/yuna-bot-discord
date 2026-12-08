const { PermissionFlagsBits, SlashCommandBuilder } = require('discord.js');
const { read, write } = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('configurar')
    .setDescription('Configurações do servidor (só admin)')
    .addSubcommand((s) =>
      s
        .setName('boas-vindas')
        .setDescription('Define o canal de boas-vindas')
        .addChannelOption((o) => o.setName('canal').setDescription('Canal onde o bot dá boas-vindas').setRequired(true)),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    if (interaction.options.getSubcommand() === 'boas-vindas') {
      const canal = interaction.options.getChannel('canal');
      const config = read('config.json');
      config[interaction.guildId] = { ...(config[interaction.guildId] ?? {}), welcomeChannelId: canal.id };
      write('config.json', config);
      await interaction.reply(`✅ Boas-vindas configuradas no canal ${canal}!`);
    }
  },
};
