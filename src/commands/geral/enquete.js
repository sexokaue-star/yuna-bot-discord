const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('enquete')
    .setDescription('Cria uma enquete com reações')
    .addStringOption((o) => o.setName('pergunta').setDescription('A pergunta da enquete').setRequired(true))
    .addStringOption((o) => o.setName('opcao1').setDescription('Primeira opção').setRequired(true))
    .addStringOption((o) => o.setName('opcao2').setDescription('Segunda opção').setRequired(true)),
  async execute(interaction) {
    const pergunta = interaction.options.getString('pergunta');
    const op1 = interaction.options.getString('opcao1');
    const op2 = interaction.options.getString('opcao2');
    const embed = new EmbedBuilder()
      .setTitle(`📊 ${pergunta}`)
      .setDescription(`1️⃣ ${op1}\n2️⃣ ${op2}`)
      .setColor(0x8b5cf6)
      .setFooter({ text: `Enquete criada por ${interaction.user.tag}` });
    const msg = await interaction.reply({ embeds: [embed], fetchReply: true });
    await msg.react('1️⃣');
    await msg.react('2️⃣');
  },
};
