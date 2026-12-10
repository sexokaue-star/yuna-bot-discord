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
const { getVisualUsuario } = require('../systems/loja/store');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      // ---- Slash commands ----
      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        // Cooldown anti-spam: 3s por comando por usuário
        const { emCooldown } = require('../utils/cooldowns');
        const espera = emCooldown(interaction.user.id, interaction.commandName);
        if (espera > 0) {
          await interaction.reply({ content: `-# ${emojiText('relogio')} Calma! Espera **${espera}s** para usar o comando de novo.`, ephemeral: true });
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
            await interaction.reply({ content: `${emojiText('alarme')} Você já tem um lembrete definido! Te aviso aqui neste canal quando o daily estiver disponível.`, ephemeral: true });
            return;
          }
          const info = getDailyInfo(userId);
          const remindAt = (info.ultimo || Date.now()) + DAILY_COOLDOWN_MS;
          setLembrete(userId, remindAt, interaction.channelId);
          await interaction.reply({ content: `${emojiText('alarme')} Lembrete definido! Te aviso aqui neste canal quando seu daily estiver disponível.`, ephemeral: true });
          return;
        }

        // ---- /ajuda: botões Voltar / Atualizar / Fechar ----
        if (acao === 'btn_ajuda_voltar') {
          await interaction.update({ components: [containerAjuda(interaction.client, null, interaction.user)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        if (acao === 'btn_ajuda_atualizar') {
          const vista = resto[0] === 'menu' ? null : resto[0];
          if (vista && !CATEGORIAS[vista]) {
            await interaction.update({ components: [containerAjuda(interaction.client, null, interaction.user)], flags: MessageFlags.IsComponentsV2 });
            return;
          }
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
            // O ranking é de quem está vendo: fundo e Yuna seguem o
            // tema de quem clicou (sem usuário, o visual clássico).
            const visual = getVisualUsuario(interaction.user?.id);
            const { buffer, pagina: paginaFinal, totalPaginas, total } = await montarLeaderboardImagem(interaction.client, interaction.guild, pagina, visual);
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

        // ---- /userinfo: botões (Ver avatar / Atualizar) ----
        // Botão antigo (mensagens antigas ainda têm ele) — usa o mesmo embed do Avatar
        if (acao === 'btn_userinfo_avatar') {
          const userId = resto[0];
          const user = await interaction.client.users.fetch(userId).catch(() => null);
          if (!user) {
            await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
            return;
          }
          const { embed, components } = embedAvatar(user);
          await interaction.reply({ embeds: [embed], components, ephemeral: true });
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
            embeds: [embedCarregando(user.username)],
            components: [],
          });
          const res = await montarEmbedUserinfo(
            interaction.client,
            interaction.guild,
            userId,
            interaction.user,
          );
          if (!res) {
            await interaction.editReply({ content: 'Não achei esse usuário.', embeds: [], components: [] });
            return;
          }
          await interaction.editReply({
            content: res.aviso ?? undefined,
            embeds: [res.embed],
            components: res.components,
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
          await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
          return;
        }
        return;
      }

      // ---- /ajuda: trocar de categoria ----
      // O menu antigo não tinha handler e não fazia nada; o customId
      // foi mantido, então painéis antigos voltam a funcionar.
      if (interaction.isStringSelectMenu() && interaction.customId === 'menu_ajuda') {
        const valor = interaction.values[0];
        if (!CATEGORIAS[valor]) return;
        await interaction.update({ components: [containerAjuda(interaction.client, valor, interaction.user)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- Boas-vindas: menu principal do painel ----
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
          const canalId = getWelcomeChannelId(interaction.guildId);
          const canal = canalId ? await interaction.guild.channels.fetch(canalId).catch(() => null) : null;
          if (!canal || !canal.isTextBased()) {
            await interaction.reply({ content: `${emojiText('status_off')} Não consegui enviar: o canal de boas-vindas não está configurado (ou não tenho permissão nele).`, ephemeral: true });
            return;
          }
          const enviado = await enviarBoasVindas(canal, interaction.member).catch(() => null);
          await interaction.reply({
            content: enviado
              ? `${emojiText('status_on')} Mensagem de teste enviada no canal de boas-vindas!`
              : `${emojiText('status_off')} Não consegui enviar: o canal de boas-vindas não está configurado (ou não tenho permissão nele).`,
            ephemeral: true,
          });
          return;
        }
        return;
      }

      // ---- Boas-vindas: escolher o formato ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'select_formato_boasvindas') {
        setWelcomeFormato(interaction.guildId, interaction.values[0]);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- Boas-vindas: escolher quando apagar ----
      if (interaction.isStringSelectMenu() && interaction.customId === 'select_apagar_boasvindas') {
        setWelcomeApagarEm(interaction.guildId, Number(interaction.values[0]));
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
      }

      // ---- Boas-vindas: escolher o canal (menu de canais) ----
      if (interaction.isChannelSelectMenu() && interaction.customId === 'select_canal_boasvindas') {
        setWelcomeChannelId(interaction.guildId, interaction.values[0]);
        await interaction.update({ components: [containerConfigBoasVindas(interaction.guild)], flags: MessageFlags.IsComponentsV2 });
        return;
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
          const { embed, components } = embedAvatar(user);
          await interaction.reply({ embeds: [embed], components, ephemeral: true });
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
        const resolvido = interaction.users?.get(userId) ?? null;
        const user = resolvido ?? await interaction.client.users.fetch(userId).catch(() => null);
        if (!user) {
          await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, ephemeral: true });
          return;
        }
        await interaction.update({
          embeds: [embedCarregando(user.username)],
          components: [],
        });
        const res = await montarEmbedUserinfo(
          interaction.client,
          interaction.guild,
          userId,
          interaction.user,
          resolvido,
          // O menu de membros resolve o membro junto (data de entrada).
          interaction.members?.get(userId) ?? undefined,
        );
        if (!res) {
          await interaction.editReply({ content: 'Não achei esse usuário.', embeds: [], components: [] });
          return;
        }
        await interaction.editReply({
          content: res.aviso ?? undefined,
          embeds: [res.embed],
          components: res.components,
        });
        return;
      }
    } catch (err) {
      // Interação expirada (10062): o usuário clicou tarde demais e
      // não há como responder — só ignora, sem erro no chat.
      if (err?.code === 10062) return;
      console.error('❌ Erro na interação:', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, ephemeral: true }).catch(() => {});
      }
    }
  },
};
