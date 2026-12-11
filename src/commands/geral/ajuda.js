const { MessageFlags, SlashCommandBuilder } = require('discord.js');
const { COMANDOS_ESPERADOS, payloadAjuda, containerComandoNaoEncontrado } = require('../../utils/ajudaComponents');
const { emojiText } = require('../../utils/emojis');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ajuda')
    .setDescription('Veja todos os comandos e como usar cada um')
    .addStringOption((opt) =>
      opt
        .setName('comando')
        .setDescription('Nome do comando para ver o detalhe (ex.: daily)')
        .setRequired(false)
        .setAutocomplete(true),
    ),
  async execute(interaction) {
    // Defer ANTES de montar/enviar: o hub leva o banner anexado
    // (upload de arquivo) e a resposta inicial da interação tem
    // prazo curto no Discord — sem defer, o /ajuda falhava ao abrir
    // ("não dá pra abrir", relato de 2026-12-11). Com o defer, o
    // prazo vira o do token da interação.
    await interaction.deferReply();
    try {
      const pedido = interaction.options?.getString?.('comando') ?? null;
      const vista = pedido
        ? pedido.trim().toLowerCase().replace(/^\//, '')
        : null;
      if (vista && !COMANDOS_ESPERADOS.includes(vista)) {
        await interaction.editReply({
          components: [containerComandoNaoEncontrado(interaction.client, vista, interaction.user, interaction.guildId)],
          files: [],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
      try {
        await interaction.editReply(
          payloadAjuda(interaction.client, vista, interaction.user, interaction.guildId),
        );
      } catch (err) {
        // Reserva: se o envio com o banner/anexo falhar, abre o
        // mesmo painel sem a media gallery — ajuda sem banner é
        // melhor que ajuda que não abre.
        console.error('[ajuda] Falha com banner, tentando sem:', err.message);
        await interaction.editReply(
          payloadAjuda(interaction.client, vista, interaction.user, interaction.guildId, { banner: false }),
        );
      }
    } catch (err) {
      console.error('[ajuda] Não consegui abrir a central de ajuda:', err.message);
      try {
        await interaction.editReply({
          content: `${emojiText('status_off')} Não consegui abrir a central de ajuda, tenta de novo.`,
          components: [],
          files: [],
        });
      } catch {}
    }
  },
};
