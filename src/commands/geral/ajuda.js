const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { COMANDOS_ESPERADOS, payloadAjuda, containerComandoNaoEncontrado } = require('../../utils/ajudaComponents');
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
      // payloadAjuda anexa o banner no hub (media gallery) e limpa
      // o anexo nas outras vistas. Nome desconhecido cai no aviso
      // formal dentro do próprio containerAjuda/payloadAjuda.
      const vista = pedido
        ? pedido.trim().toLowerCase().replace(/^\//, '')
        : null;
      if (vista && !COMANDOS_ESPERADOS.includes(vista)) {
        await interaction.reply({
          components: [containerComandoNaoEncontrado(interaction.client, vista, interaction.user, interaction.guildId)],
          files: [],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
      await interaction.reply(
        payloadAjuda(interaction.client, vista, interaction.user, interaction.guildId),
      );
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
