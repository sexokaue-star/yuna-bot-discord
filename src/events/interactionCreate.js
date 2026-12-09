// Evento: slash commands, botões, modais e menus.
const {
  ActionRowBuilder,
  AttachmentBuilder,
  Events,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} = require('discord.js');
const { CATEGORIAS, containerAjuda } = require('../utils/ajudaComponents');
const { montarLeaderboardImagem, botoesLeaderboard } = require('../utils/leaderboardCard');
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
const { embedAvatar, embedCarregando, montarEmbedUserinfo } = require('../utils/userinfoComponents');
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
        const { emCooldown } = require('../utils/cooldowns');
        const espera = emCooldown(interaction.user.id, interaction.commandName);
        if (espera > 0) {
          await interaction.reply({ content: `⏰ Calma! Espera **${espera}s** antes de usar \`/${interaction.commandName}\` de novo.`, ephemeral: true });
          return;
        }
        await command.execute(interaction);
        return;
      }

      // ---- Botões do painel de boas-vindas ----
      if (interaction.isButton()) {
        const [acao, ...resto] = interaction.customId.split(':');

        // ---- Boas-vindas: botão Voltar (volta para o painel) ----
        if (acao === 'voltar_config_boasvindas') {
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }

        // ---- /daily: botão "Definir lembrete" (avisa no canal quando liberar) ----
        if (acao === 'btn_daily_lembrete') {
          const userId = resto[0];
          if (interaction.user.id !== userId) {
            await interaction.reply({ content: 'Esse lembrete é de outra pessoa.', ephemeral: true });
            return;
          }
          const { DAILY_COOLDOWN_MS, getDailyInfo } = require('../database/economy');
          const { temLembrete, setLembrete } = require('../utils/lembretes');
          if (temLembrete(userId)) {
            await interaction.reply({ content: '⏰ Você já tem um lembrete definido! Te aviso aqui neste canal quando o daily liberar.', ephemeral: true });
            return;
          }
          setLembrete(userId, Date.now() + DAILY_COOLDOWN_MS, interaction.channelId);
          await interaction.reply({ content: '✅ Lembrete definido! Te aviso aqui neste canal quando o daily liberar.', ephemeral: true });
          return;
        }

        // ---- /leaderboard: paginação e atualização ----
        // A página viaja no customId (btn_lb_pag:2, btn_lb_atualizar:1);
        // montarLeaderboardImagem corrige a página para dentro dos
        // limites e gera uma NOVA imagem com os dados atuais. O
        // editReply com files substitui a imagem anterior.
        if (acao === 'btn_lb_pag' || acao === 'btn_lb_atualizar') {
          if (!interaction.guild) return;
          const pagina = Number(resto[0]) || 1;
          await interaction.deferUpdate().catch(() => {});
          try {
            const { buffer, pagina: paginaFinal, totalPaginas, total } = await montarLeaderboardImagem(interaction.client, interaction.guild, pagina);
            const anexo = new AttachmentBuilder(buffer, { name: `leaderboard-p${paginaFinal}.png` });
            const payload = { files: [anexo] };
            if (total > 0) payload.components = [botoesLeaderboard(paginaFinal, totalPaginas)];
            else payload.components = [];
            await interaction.editReply(payload);
          } catch (err) {
            console.error('[leaderboard] Não consegui atualizar o ranking:', err.message);
            await interaction.editReply({ content: 'Não consegui atualizar o ranking, tenta de novo.', components: [] }).catch(() => {});
          }
          return;
        }

        // ---- /userinfo: botão de avatar ----
        if (acao === 'btn_userinfo_avatar') {
          const userId = resto[0];
          const perfil = getPerfil(userId);
          const embed = embedAvatar(perfil, interaction.user);
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }

        // ---- /userinfo: botão Atualizar ----
        if (acao === 'btn_userinfo_atualizar') {
          const userId = resto[0];
          await interaction.deferUpdate().catch(() => {});
          const res = await montarEmbedUserinfo(interaction.client, interaction.guild, userId, interaction.user);
          await interaction.editReply({ embeds: [res.embed], components: res.components, flags: res.flags });
          return;
        }

        // ---- /ajuda: botões Voltar / Atualizar / Fechar ----
        if (acao === 'btn_ajuda_voltar') {
          const vista = resto[0] ?? 'inicio';
          await interaction.update({ components: [containerAjuda(interaction.client, vista, interaction.user)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'btn_ajuda_atualizar') {
          const vista = resto[0] ?? 'inicio';
          await interaction.update({ components: [containerAjuda(interaction.client, vista, interaction.user)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'btn_ajuda_fechar') {
          await interaction.deferUpdate().catch(() => {});
          await interaction.message.delete().catch(async () => {
            await interaction.editReply({ content: '-# Painel de ajuda fechado.', components: [] }).catch(() => {});
          });
          return;
        }
      }

      // ---- Modais do painel de boas-vindas ----
      if (interaction.isModalSubmit()) {
        if (interaction.customId === 'modal_bv_mensagem') {
          const mensagem = interaction.fields.getTextInputValue('mensagem');
          setWelcomeMessage(interaction.guildId, mensagem);
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        return;
      }

      /* ---- /ajuda: trocar de categoria ---- O menu antigo não tinha handler e não fazia nada; o customId foi mantido, então painéis antigos voltam a funcionar. */
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_ajuda') {
        const valor = interaction.values[0];
        if (!CATEGORIAS[valor]) return;
        await interaction.update({ components: [containerAjuda(interaction.client, valor, interaction.user)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      /* ---- Boas-vindas: menu principal do painel ---- */
      // O painel usa o customId 'menu_config_boasvindas' com os valores
      // canal, mensagem, formato, apagar, toggle e testar.
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_config_boasvindas') {
        const valor = interaction.values[0];
        if (valor === 'canal') {
          await interaction.update({ components: [containerEscolherCanal()], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (valor === 'mensagem') {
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
        if (valor === 'formato') {
          await interaction.update({ components: [containerEscolherFormato(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (valor === 'apagar') {
          await interaction.update({ components: [containerEscolherApagar(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (valor === 'toggle') {
          setWelcomeEnabled(interaction.guildId, !isWelcomeEnabled(interaction.guildId));
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (valor === 'testar') {
          await interaction.deferReply({ ephemeral: true });
          const canalId = getWelcomeChannelId(interaction.guildId);
          if (!canalId) {
            await interaction.editReply('Defina um canal de boas-vindas primeiro.');
            return;
          }
          const canal = await interaction.client.channels.fetch(canalId).catch(() => null);
          if (!canal) {
            await interaction.editReply('Não consegui encontrar o canal definido.');
            return;
          }
          await enviarBoasVindas(canal, interaction.member ?? interaction.user, interaction.guild);
          await interaction.editReply('✅ Mensagem de teste enviada no canal de boas-vindas.');
          return;
        }
      }

      if (interaction.isStringSelectMenu() && interaction.customId === 'select_formato_boasvindas') {
        setWelcomeFormato(interaction.guildId, interaction.values[0]);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      if (interaction.isStringSelectMenu() && interaction.customId === 'select_apagar_boasvindas') {
        setWelcomeApagarEm(interaction.guildId, Number(interaction.values[0]) || 0);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      if (interaction.isChannelSelectMenu() && interaction.customId === 'select_canal_boasvindas') {
        setWelcomeChannelId(interaction.guildId, interaction.values[0]);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- /userinfo: menu "Mais informações" ----
      if (interaction.isStringSelectMenu() && interaction.customId.startsWith('menu_userinfo_mais:')) {
        const userId = interaction.customId.split(':')[1];
        const valor = interaction.values[0];
        const perfil = getPerfil(userId);
        if (valor === 'avatar') {
          const embed = embedAvatar(perfil, interaction.user);
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'tag') {
          const embed = embedCarregando('Tag', perfil.tag ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'cores') {
          const embed = embedCarregando('Cores', perfil.cores ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'nomes') {
          const embed = embedCarregando('Nomes', perfil.nomes ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'icones') {
          const embed = embedCarregando('Ícones', perfil.icones ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'banners') {
          const embed = embedCarregando('Banners', perfil.banners ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'mensagens') {
          const embed = embedCarregando('Mensagens', perfil.mensagens ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'call') {
          const embed = embedCarregando('Call', perfil.call ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'servidores') {
          const embed = embedCarregando('Servidores', perfil.servidores ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
        if (valor === 'historico') {
          const embed = embedCarregando('Histórico', perfil.historico ?? [], 'vazio');
          await interaction.reply({ embeds: [embed], ephemeral: true });
          return;
        }
      }

      // ---- /userinfo: selecionar outro membro ----
      if (interaction.isUserSelectMenu() && interaction.customId === 'select_userinfo_membro') {
        const resolvido = interaction.users.resolved?.first?.() ?? interaction.users.first?.() ?? null;
        const userId = resolvido?.id ?? interaction.values[0];
        await interaction.deferUpdate().catch(() => {});
        const res = await montarEmbedUserinfo(interaction.client, interaction.guild, userId, interaction.user, resolvido);
        await interaction.editReply({ embeds: [res.embed], components: res.components, flags: res.flags });
        return;
      }
    } catch (err) {
      if (err.code === 10062) return;
      console.error('❌ Erro na interação:', err);
      try {
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp({ content: 'Ocorreu um erro ao processar essa interação.', ephemeral: true });
        } else {
          await interaction.reply({ content: 'Ocorreu um erro ao processar essa interação.', ephemeral: true });
        }
      } catch {}
    }
  },
};
