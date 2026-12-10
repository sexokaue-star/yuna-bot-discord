const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('enquete')
    .setDescription('📊 Crie uma enquete com reações')
    .addStringOption((o) => o.setName('pergunta').setDescription('A pergunta da enquete').setRequired(true))
    .addStringOption((o) => o.setName('opcao1').setDescription('Primeira opção').setRequired(true))
    .addStringOption((o) => o.setName('opcao2').setDescription('Segunda opção').setRequired(true)),
  async execute(interaction) {
    const pergunta = interaction.options.getString('pergunta');
    const op1 = interaction.options.getString('opcao1');
    const op2 = interaction.options.getString('opcao2');
    const embed = new EmbedBuilder()
      .setAuthor({ name: interaction.user.username, iconURL: interaction.user.displayAvatarURL() })
      .setTitle(`${emojiText('grafico')} ${pergunta}`)
      .setDescription(`${emojiText('num1')} ${op1}\n${emojiText('num2')} ${op2}`)
      .setColor(getCorPainel(interaction.guildId));
    const msg = await interaction.reply({ embeds: [embed], fetchReply: true });
    await msg.react(emojiText('num1'));
    await msg.react(emojiText('num2'));
  },
};
