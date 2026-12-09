// Evento: slash commands, botões, modais e menus.
const {
  ActionRowBuilder,
  ContainerBuilder,
  EmbedBuilder,
  Events,
  MediaGalleryBuilder,
  MediaGalleryItemBuilder,
  MessageFlags,
  ModalBuilder,
  TextDisplayBuilder,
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
const { containerCarregando, montarContainerUserinfo } = require('../utils/userinfoComponents');
const { getPerfil } = require('../database/userinfo');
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
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId('mensagem')
                .setLabel('Mensagem (use {user} para mencionar)')
                .setStyle(TextInputStyle.Paragraph)
                .setValue(getWelcomeMessage(interaction.guildId))
                .setRequired(true)
                .setMaxLength(500),
            ),
          );
          await interaction.showModal(modal);
          return;
        }
        if (acao === 'bv_ativar') {
          setWelcomeEnabled(interaction.guildId, true);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_desativar') {
          setWelcomeEnabled(interaction.guildId, false);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_testar') {
          const enviado = await enviarBoasVindas(interaction.guild, interaction.user, { forcar: true });
          await interaction.reply({
            content: enviado
              ? `${emojiText('check')} Mensagem de teste enviada no canal de boas-vindas!`
              : `${emojiText('status_off')} Não consegui enviar: o canal de boas-vindas não está configurado (ou não tenho permissão nele).`,
            ephemeral: true,
          });
          return;
        }
        if (acao === 'bv_voltar') {
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }

        // ---- /userinfo: botões V2 (Ver avatar / Atualizar) ----
        if (acao === 'btn_userinfo_avatar') {
          const userId = resto[0];
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          if (!user) {
            await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
            return;
          }
          const container = new ContainerBuilder();
          container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`# ${emojiText('quadro')} Avatar de ${user.username}`),
          );
          container.addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(
              new MediaGalleryItemBuilder().setURL(user.displayAvatarURL({ size: 1024 })),
            ),
          );
          await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2, ephemeral: true });
          return;
        }

        if (acao === 'btn_userinfo_atualizar') {
          const userId = resto[0];
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          if (!user) {
            await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
            return;
          }
          await interaction.update({
            components: [containerCarregando(user.username)],
            flags: MessageFlags.IsComponentsV2,
          });
          const container = await montarContainerUserinfo(
            interaction.client,
            interaction.guild,
            userId,
            interaction.user,
          );
          if (!container) {
            await interaction.editReply({ content: 'Não achei esse usuário.', components: [] });
            return;
          }
          await interaction.editReply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
          });
          return;
        }
        return;
      }

      // ---- Modais do painel de boas-vindas ----
      if (interaction.isModalSubmit()) {
        if (interaction.customId === 'modal_bv_mensagem') {
          const mensagem = interaction.fields.getTextInputValue('mensagem');
          setWelcomeMessage(interaction.guildId, mensagem);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        return;
      }

      // ---- Menus (selects) do painel de boas-vindas ----
      if (interaction.isStringSelectMenu()) {
        const [acao, ...resto] = interaction.customId.split(':');
        if (acao === 'bv_escolher_canal') {
          const canalId = interaction.values[0];
          setWelcomeChannelId(interaction.guildId, canalId);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_escolher_formato') {
          setWelcomeFormato(interaction.guildId, interaction.values[0]);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'bv_escolher_apagar') {
          setWelcomeApagarEm(interaction.guildId, interaction.values[0]);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        // Não retorna aqui: outros menus (como o do /userinfo) caem
        // nos handlers abaixo. Antes havia um `return` solto que
        // engolia todos os menus e o Discord mostrava "A interação falhou".
      }

      // ---- /userinfo: menu "Mais informações" ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_userinfo_mais:')) {
        const userId = interaction.customId.split(':')[1];
        const escolha = interaction.values[0];
        const user = await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
          return;
        }
        await user.fetch().catch(() => {});
        const member = interaction.guild.members.cache.get(userId)
          ?? await interaction.guild.members.fetch(userId).catch(() => null);
        const perfil = getPerfil(userId);

        if (escolha === 'avatar') {
          const embed = new EmbedBuilder()
            .setTitle(`Avatar de ${user.username}`)
            .setImage(user.displayAvatarURL({ size: 1024 }))
            .setColor(0x5865f2);
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (escolha === 'tag') {
          const nomeServidor = member?.nickname ?? member?.user?.username ?? user.username;
          await interaction.reply({ content: `**Tag de servidor de ${user.username}:** ${nomeServidor}`, ephemeral: true });
          return;
        }
        if (escolha === 'cores') {
          const corPerfil = user.accentColor ? `#${user.accentColor.toString(16).padStart(6, '0')}` : '—';
          const corCargo = member?.displayHexColor && member.displayHexColor !== '#000000' ? member.displayHexColor : '—';
          await interaction.reply({ content: `**Cores do perfil de ${user.username}:**\n• Cor do perfil: \`${corPerfil}\`\n• Cor do cargo: \`${corCargo}\``, ephemeral: true });
          return;
        }
        if (escolha === 'nomes') {
          const anteriores = (perfil.nomes ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((n) => `• **${n.nome}** — <t:${Math.floor(new Date(n.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhum nome anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Nomes anteriores de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'icones') {
          const anteriores = (perfil.avatares ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((a, i) => `• [Avatar ${i + 1}](<${a.url}>) — <t:${Math.floor(new Date(a.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhum avatar anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Ícones antigos de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'banners') {
          const anteriores = (perfil.banners ?? []).slice(0, -1);
          const texto = anteriores.length
            ? anteriores.map((b, i) => `• [Banner ${i + 1}](<${b.url}>) — <t:${Math.floor(new Date(b.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhum banner anterior. Ela começa a registrar a partir de agora.';
          await interaction.reply({ content: `**Banners antigos de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'mensagens') {
          const ultimas = (perfil.mensagens ?? []).slice().reverse();
          const texto = ultimas.length
            ? ultimas.map((m) => `• ${m.conteudo ? `"${m.conteudo}"` : '(sem texto)'} — <#${m.canalId}> <t:${Math.floor(new Date(m.em).getTime() / 1000)}:R>`).join('\n')
            : 'A Yuna ainda não viu nenhuma mensagem dessa pessoa.';
          await interaction.reply({ content: `**Últimas mensagens de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'call') {
          const call = perfil.ultimaCall;
          const texto = call
            ? `• **#${call.canalNome}** — entrou <t:${Math.floor(new Date(call.entrouEm ?? call.saiuEm).getTime() / 1000)}:R>${call.saiuEm ? `, saiu <t:${Math.floor(new Date(call.saiuEm).getTime() / 1000)}:R>` : ' (ainda na call)'}`
            : 'A Yuna ainda não viu nenhuma call dessa pessoa.';
          await interaction.reply({ content: `**Última call de ${user.username}:**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'servidores') {
          const nomes = [];
          for (const guild of interaction.client.guilds.cache.values()) {
            const m = await guild.members.fetch(userId).catch(() => null);
            if (m) nomes.push(guild.name);
          }
          const texto = nomes.length
            ? nomes.map((n) => `• **${n}**`).join('\n')
            : 'Nenhum servidor em comum com a Yuna além deste.';
          await interaction.reply({ content: `**Servidores de ${user.username} com a Yuna (${nomes.length}):**\n${texto}`, ephemeral: true });
          return;
        }
        if (escolha === 'historico') {
          const hist = (perfil.historico ?? []).slice().reverse();
          const texto = hist.length
            ? hist.map((h) => `• **${h.por}** — <t:${Math.floor(new Date(h.em).getTime() / 1000)}:R>`).join('\n')
            : 'Nenhuma visualização registrada ainda.';
          await interaction.reply({ content: `**Histórico de visualizações de ${user.username}:**\n${texto}`, ephemeral: true });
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
        await interaction.update({
          components: [containerCarregando(user.username)],
          flags: MessageFlags.IsComponentsV2,
        });
        const container = await montarContainerUserinfo(
          interaction.client,
          interaction.guild,
          userId,
          interaction.user,
        );
        if (!container) {
          await interaction.editReply({ content: 'Não achei esse usuário.', components: [] });
          return;
        }
        await interaction.editReply({
          components: [container],
          flags: MessageFlags.IsComponentsV2,
        });
        return;
      }
    } catch (err) {
      console.error('❌ Erro na interação:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Ocorreu um erro ao executar essa interação.', ephemeral: true }).catch(() => {});
      }
    }
  },
};
