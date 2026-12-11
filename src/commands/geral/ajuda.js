const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { COMANDOS_ESPERADOS, containerAjuda, containerComandoNaoEncontrado } = require('../../utils/ajudaComponents');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ajuda')
    .setDescription('❓ Central de ajuda com todos os comandos')
    .addStringOption((opt) =>
      opt
        .setName('comando')
        .setDescription('Nome do comando para ver o detalhe (ex.: daily)')
        .setRequired(false)
        .setAutocomplete(true),
    ),
  async execute(interaction) {
    try {
      const pedido = interaction.options?.getString?.('comando') ?? null;
      let container;
      if (pedido) {
        const nome = pedido.trim().toLowerCase().replace(/^\//, '');
        container = COMANDOS_ESPERADOS.includes(nome)
          ? containerAjuda(interaction.client, nome, interaction.user, interaction.guildId)
          : containerComandoNaoEncontrado(interaction.client, nome, interaction.user, interaction.guildId);
      } else {
        container = containerAjuda(interaction.client, null, interaction.user, interaction.guildId);
      }
      await interaction.reply({
        components: [container],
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
