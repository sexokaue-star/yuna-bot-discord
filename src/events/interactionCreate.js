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
} = require('../utils/boasVindasComponents');
const { containerUserinfo } = require('../utils/userinfoComponents');
const { getPerfil, registrarVisualizacao } = require('../database/userinfo');
const { emojiText } = require('../utils/emojis');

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

      // ---- Botões do painel de boas-vindas ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        if (acao === 'bv_canal') {
          await interaction.update({ components: [containerEscolherCanal()], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_formato') {
          await interaction.update({ components: [containerEscolherFormato(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_apagar') {
          await interaction.update({ components: [containerEscolherApagar(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_mensagem') {
          const modal = new ModalBuilder()
            .setCustomId('modal_bv_mensagem')
            .setTitle('Mensagem de boas-vindas');
          const campo = new TextInputBuilder()
            .setCustomId('mensagem')
            .setLabel('Mensagem (use {usuario}, {servidor} e {membros})')
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(1500)
            .setValue(getWelcomeMessage(interaction.guildId));
          modal.addComponents(new ActionRowBuilder().addComponents(campo));
          await interaction.showModal(modal);
          return;
        }
        if (acao === 'bv_ligar') {
          setWelcomeEnabled(interaction.guildId, true);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_desligar') {
          setWelcomeEnabled(interaction.guildId, false);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_testar') {
          const canalId = getWelcomeChannelId(interaction.guildId);
          const canal = canalId ? interaction.guild.channels.cache.get(canalId) : null;
          if (!canal) {
            await interaction.reply({ content: `${emojiText('status_off')} Configure o canal de boas-vindas antes de testar.`, ephemeral: true });
            return;
          }
          const texto = montarMensagemBoasVindas(interaction.guildId, interaction.member, interaction.guild);
          const msg = await enviarBoasVindas(canal, interaction.member, texto);
          await interaction.reply({
            content: `${emojiText('check')} Teste enviado em ${canal} ${msg ? `(mensagem: ${msg.url})` : ''}`,
            ephemeral: true,
          });
          return;
        }
        if (acao === 'bv_voltar') {
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_fechar') {
          await interaction.update({ components: [], flags: MessageFlags.IsComponentsV2 });
          return;
        }
      }

      // ---- Menus do painel de boas-vindas ----
      if (interaction.isChannelSelectMenu() && interaction.customId === 'bv_canal_select') {
        const canalId = interaction.values[0];
        setWelcomeChannelId(interaction.guildId, canalId);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      if (interaction.isStringSelectMenu() && interaction.customId === 'bv_formato_select') {
        setWelcomeFormato(interaction.guildId, interaction.values[0]);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      if (interaction.isStringSelectMenu() && interaction.customId === 'bv_apagar_select') {
        setWelcomeApagarEm(interaction.guildId, Number(interaction.values[0]));
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- Modal da mensagem de boas-vindas ----
      if (interaction.isModalSubmit() && interaction.customId === 'modal_bv_mensagem') {
        const mensagem = interaction.fields.getTextInputValue('mensagem');
        setWelcomeMessage(interaction.guildId, mensagem);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /userinfo: menu "Mais informações" ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_userinfo_mais:')) {
        const userId = interaction.customId.split(':')[1];
        const user = await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
          return;
        }
        await user.fetch().catch(() => {});
        const member = interaction.guild.members.cache.get(userId)
          ?? await interaction.guild.members.fetch(userId).catch(() => null);
        const escolha = interaction.values[0];
        const perfil = getPerfil(userId);
        if (escolha === 'avatar') {
          const embed = new EmbedBuilder()
            .setTitle(`Avatar de ${user.username}`)
            .setImage(user.displayAvatarURL({ size: 1024 }))
            .setColor(0x8b5cf6);
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (escolha === 'tag') {
          const apelido = member?.nickname ? `\n**Apelido no servidor:** ${member.nickname}` : '';
          await interaction.reply({
            content: `**Nome no servidor:** ${member?.displayName ?? user.username}${apelido}\n**Nome de usuário:** ${user.username}`,
            ephemeral: true,
          });
          return;
        }
        if (escolha === 'cores') {
          const corPerfil = user.accentColor ? `#${user.accentColor.toString(16).padStart(6, '0')}` : '—';
          const corCargo = member?.displayHexColor && member.displayHexColor !== '#000000' ? member.displayHexColor : '—';
          await interaction.reply({
            content: `**Cor do perfil:** ${corPerfil}\n**Cor do cargo mais alto:** ${corCargo}`,
            ephemeral: true,
          });
          return;
        }
        if (escolha === 'nomes') {
          const anteriores = perfil.nomes.slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((n) => `• **${n.nome}** — <t:${Math.floor(new Date(n.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhum nome anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Nomes anteriores de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'icones') {
          const anteriores = perfil.avatares.slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((a, i) => `• [Avatar ${i + 1}](<${a.url}>) — <t:${Math.floor(new Date(a.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhum avatar anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Ícones antigos de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        return;
      }

      // ---- /userinfo: ver outro membro ----
      if (interaction.isUserSelectMenu() && interaction.customId === 'select_userinfo_membro') {
        const userId = interaction.values[0];
        const user = await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
          return;
        }
        await user.fetch().catch(() => {});
        const member = interaction.guild.members.cache.get(userId)
          ?? await interaction.guild.members.fetch(userId).catch(() => null);
        const perfil = registrarVisualizacao(user, member);
        await interaction.update({
          components: [containerUserinfo(user, member, interaction.user, perfil.views)],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
    } catch (err) {
      console.error('❌ Erro na interação:', err);
      try {
        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${emojiText('status_off')} Deu algo errado por aqui. Tenta de novo!`, ephemeral: true });
        }
      } catch {}
    }
  },
};
