const { EmbedBuilder, SlashCommandBuilder } = require('discord.js');
const { formatar, getCarteira } = require('../../database/economy');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('saldo')
    .setDescription('Mostra suas moedas (ou de outro usuário)')
    .addUserOption((o) => o.setName('usuario').setDescription('Usuário (padrão: você)')),
  async execute(interaction) {
    const user = interaction.options.getUser('usuario') ?? interaction.user;
    const c = getCarteira(user.id);
    const embed = new EmbedBuilder()
      .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
      .setTitle(`${emojiText('moeda')} Saldo de ${user.tag}`)
      .setThumbnail(user.displayAvatarURL())
      .setDescription(
        `**Carteira:** ${formatar(c.moedas)} moedas\n`
        + `**Banco:** ${formatar(c.banco)} moedas\n`
        + `**Total:** ${formatar(c.moedas + c.banco)} moedas`,
      )
      .setColor(0x8b5cf6);
    await interaction.reply({ embeds: [embed] });
  },
};
