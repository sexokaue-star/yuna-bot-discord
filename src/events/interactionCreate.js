// Evento: slash commands, botões, modais e menus.
const {
  ActionRowBuilder,
  EmbedBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { containerAjuda } = require('../utils/ajudaComponents');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Slash commands ----
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        await command.execute(interaction);
        return;
      }

      // ---- Botão: abrir modal de sugestão ----
      if (interaction.isButton() && interaction.customId === 'abrir_sugestao') {
        const modal = new ModalBuilder().setCustomId('modal_sugestao').setTitle('Enviar sugestão');
        const input = new TextInputBuilder()
          .setCustomId('texto_sugestao')
          .setLabel('Sua sugestão')
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMaxLength(500);
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }

      // ---- Modal enviado ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_sugestao') {
        const texto = interaction.fields.getTextInputValue('texto_sugestao');
        const embed = new EmbedBuilder()
          .setTitle('💡 Nova sugestão')
          .setDescription(texto)
          .setColor(0x8b5cf6)
          .setAuthor({ name: interaction.user.tag, iconURL: interaction.user.displayAvatarURL() })
          .setTimestamp();
        await interaction.reply({ embeds: [embed] });
        return;
      }

      // ---- Menu de categorias do /ajuda (Components V2) ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_ajuda') {
        const categoria = interaction.values[0];
        await interaction.update({
          components: [containerAjuda(interaction.client, categoria, interaction.user)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Menu de cargos (select menu) ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_cargos') {
        const escolhido = interaction.values[0];
        await interaction.reply({
          content: `Você escolheu: **${escolhido}** (ligue isso a um cargo real no seu servidor)`,
          ephemeral: true,
        });
      }
    } catch (err) {
      console.error(err);
      const msg = { content: '❌ Deu erro aqui, tenta de novo.', ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    }
  },
};
