// /enquete em container Components V2 (antes era embed legado, sem
// limite de tamanho: pergunta longa estourava o título do embed e o
// comando caía no erro genérico). As reações continuam sendo os
// emojis personalizados num1/num2.
const {
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SlashCommandBuilder,
  TextDisplayBuilder,
  ThumbnailBuilder,
} = require('discord.js');
const { getCorPainel } = require('../../database/config');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('enquete')
    .setDescription('📊 Crie uma enquete com reações')
    .addStringOption((o) => o.setName('pergunta').setDescription('A pergunta da enquete').setRequired(true).setMaxLength(200))
    .addStringOption((o) => o.setName('opcao1').setDescription('Primeira opção').setRequired(true).setMaxLength(100))
    .addStringOption((o) => o.setName('opcao2').setDescription('Segunda opção').setRequired(true).setMaxLength(100)),
  async execute(interaction) {
    const pergunta = interaction.options.getString('pergunta');
    const op1 = interaction.options.getString('opcao1');
    const op2 = interaction.options.getString('opcao2');
    if (op1.trim().toLowerCase() === op2.trim().toLowerCase()) {
      await interaction.reply({
        content: `${emojiText('status_off')} As duas opções são iguais. Informe opções diferentes para a enquete.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const container = new ContainerBuilder()
      .setAccentColor(getCorPainel(interaction.guildId))
      .addSectionComponents(
        new SectionBuilder()
          .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# ${emojiText('grafico')} **Enquete** • ${interaction.user.username}`),
            new TextDisplayBuilder().setContent(`## ${pergunta}`),
          )
          .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL())),
      )
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(
        new TextDisplayBuilder().setContent(
          `${emojiText('num1')} **Opção 1:** ${op1}\n`
          + `${emojiText('num2')} **Opção 2:** ${op2}`,
        ),
        new TextDisplayBuilder().setContent('-# Reaja com o emoji da opção escolhida para votar.'),
      );
    const msg = await interaction.reply({
      components: [container],
      flags: MessageFlags.IsComponentsV2,
      fetchReply: true,
    });
    await msg.react(emojiText('num1'));
    await msg.react(emojiText('num2'));
  },
};
