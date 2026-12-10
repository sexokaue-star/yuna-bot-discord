const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { containerAjuda } = require('../../utils/ajudaComponents');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder().setName('ajuda').setDescription('❓ Central de ajuda com todos os comandos'),
  async execute(interaction) {
    try {
      await interaction.reply({
        components: [containerAjuda(interaction.client, null, interaction.user, interaction.guildId)],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (err) {
      console.error('[ajuda] Não consegui abrir a central de ajuda:', err.message);
      // Erro visível: a interação não usa defer, então responde (ou usa
      // followUp se já tiver respondido) com texto simples, sem V2.
      try {
        const payload = {
          content: `${emojiText('status_off')} Não consegui abrir a central de ajuda, tenta de novo.`,
          flags: MessageFlags.Ephemeral,
        };
        if (interaction.replied || interaction.deferred) await interaction.followUp(payload);
        else await interaction.reply(payload);
      } catch {}
    }
  },
};
