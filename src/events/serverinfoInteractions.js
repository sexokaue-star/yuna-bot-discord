// Evento: botões do /serverinfo (navegação entre visão geral, membros,
// canais, cargos e segurança + Copiar ID).
// Arquivo separado do interactionCreate.js: o discord.js chama TODOS os
// listeners de InteractionCreate, então este só trata os customIds dele
// (serverinfo:<view>:<guildId>:<executorId> e
// serverinfo:copiar:<guildId>:<executorId>) e ignora o resto.
// O Discord não deixa o bot escrever na área de transferência: o botão
// Copiar ID responde efêmero com o ID em bloco de código (fácil de
// segurar e copiar no celular). O ID já é público no painel, então o
// botão funciona para quem clicar, não só para o executor.
const { Events, MessageFlags } = require('discord.js');
const { VIEWS_VALIDAS, containerServerinfoPainel, resolverDadosServerinfo } = require('../systems/serverinfo/painel');
const { emojiText } = require('../utils/emojis');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      if (!interaction.isButton()) return;
      const [acao, segundo, guildId, executorId] = interaction.customId.split(':');
      if (acao !== 'serverinfo' || !guildId || !executorId) return;

      // ---- Copiar ID: efêmero com o ID em bloco de código ----
      if (segundo === 'copiar') {
        const idAlvo = interaction.guild?.id ?? guildId;
        await interaction.reply({
          content: `${emojiText('id')} **ID do servidor:**\n\`\`\`\n${idAlvo}\n\`\`\``,
          ephemeral: true,
        });
        return;
      }

      // ---- Navegação entre views: só o executor navega ----
      const view = segundo;
      if (!VIEWS_VALIDAS.has(view)) return;
      if (interaction.user.id !== executorId) {
        await interaction.reply({ content: 'Só quem usou o /serverinfo pode trocar a visualização.', ephemeral: true });
        return;
      }
      if (!interaction.guild) {
        await interaction.reply({ content: `${emojiText('status_off')} Este painel só existe dentro de um servidor.`, ephemeral: true });
        return;
      }
      const dados = await resolverDadosServerinfo(interaction.client, interaction.guild);
      await interaction.update({
        components: [containerServerinfoPainel({ ...dados, view, executorId })],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (err) {
      // Interação expirada (10062): tenta avisar; se não der, silencia.
      if (err?.code === 10062) {
        await interaction.reply({ content: 'Essa interação expirou — use /serverinfo de novo.', ephemeral: true }).catch(() => {});
        return;
      }
      console.error('❌ Erro na interação (serverinfo):', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, ephemeral: true }).catch(() => {});
      }
    }
  },
};
