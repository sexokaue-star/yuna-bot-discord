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
const {
  getWelcomeChannelId,
  getWelcomeMessage,
  setWelcomeChannelId,
  setWelcomeEnabled,
  setWelcomeMessage,
  setWelcomeFormato,
  setWelcomeApagarEm,
  isWelcomeEnabled,
} = require('../database/config');
const {
  containerBoasVindas,
  containerConfigBoasVindas,
  containerEscolherCanal,
  containerEscolherFormato,
  containerEscolherApagar,
  enviarBoasVindas,
  montarMensagemBoasVindas,
} = require('../utils/boasVindasComponents'); const { emojiText } = require('../utils/emojis');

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
          .setTitle(`${emojiText('lampada')} Nova sugestão`)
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
        return;
      }

      // ---- Painel de boas-vindas: select menu ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_config_boasvindas') {
        const escolha = interaction.values[0];
        if (escolha === 'canal') {
          await interaction.update({
            components: [containerEscolherCanal()],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        if (escolha === 'mensagem') {
          const modal = new ModalBuilder()
            .setCustomId('modal_mensagem_boasvindas')
            .setTitle('Mensagem de boas-vindas');
          const input = new TextInputBuilder()
            .setCustomId('texto_boasvindas')
            .setLabel('Mensagem de boas-vindas')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(1000)
            .setValue(getWelcomeMessage(interaction.guildId));
          modal.addComponents(new ActionRowBuilder().addComponents(input));
          await interaction.showModal(modal);
          return;
        }
        if (escolha === 'formato') {
          await interaction.update({
            components: [containerEscolherFormato(interaction.guild)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        if (escolha === 'apagar') {
          await interaction.update({
            components: [containerEscolherApagar(interaction.guild)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        if (escolha === 'toggle') {
          setWelcomeEnabled(interaction.guildId, !isWelcomeEnabled(interaction.guildId));
          await interaction.update({
            components: [containerConfigBoasVindas(interaction.guild)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        if (escolha === 'testar') {
          const canalId = getWelcomeChannelId(interaction.guildId);
          const canal = canalId ? interaction.guild.channels.cache.get(canalId) : null;
          if (!canal?.isTextBased()) {
            await interaction.reply({
              content: `${emojiText('status_off')} Escolhe o canal primeiro no menu.`,
              ephemeral: true,
            });
            return;
          }
          const fakeMember = {
            id: interaction.user.id,
            user: interaction.user,
            guild: interaction.guild,
          };
          await enviarBoasVindas(canal, fakeMember);
          await interaction.update({
            components: [containerConfigBoasVindas(interaction.guild)],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
      }

      // ---- Painel de boas-vindas: escolher formato ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'select_formato_boasvindas') {
        setWelcomeFormato(interaction.guildId, interaction.values[0]);
        await interaction.update({
          components: [containerConfigBoasVindas(interaction.guild)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Painel de boas-vindas: escolher quando apagar ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'select_apagar_boasvindas') {
        setWelcomeApagarEm(interaction.guildId, Number(interaction.values[0]));
        await interaction.update({
          components: [containerConfigBoasVindas(interaction.guild)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Painel de boas-vindas: escolher canal ----
      if (interaction.isChannelSelectMenu() && interaction.customId === 'select_canal_boasvindas') {
        setWelcomeChannelId(interaction.guildId, interaction.values[0]);
        await interaction.update({
          components: [containerConfigBoasVindas(interaction.guild)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Painel de boas-vindas: botão voltar ----
      if (interaction.isButton() && interaction.customId === 'voltar_config_boasvindas') {
        await interaction.update({
          components: [containerConfigBoasVindas(interaction.guild)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }

      // ---- Modal: salvar mensagem de boas-vindas ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_mensagem_boasvindas') {
        const texto = interaction.fields.getTextInputValue('texto_boasvindas');
        setWelcomeMessage(interaction.guildId, texto);
        await interaction.update({
          components: [containerConfigBoasVindas(interaction.guild)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
    } catch (err) {
      console.error('Erro na interação:', err.code ?? '', err.message, err.errors ? JSON.stringify(err.errors) : '');
      const msg = { content: `${emojiText('status_off')} Deu erro aqui, tenta de novo.`, ephemeral: true };
      if (interaction.replied || interaction.deferred) await interaction.followUp(msg);
      else await interaction.reply(msg);
    }
  },
};
