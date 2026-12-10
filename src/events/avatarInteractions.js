// Evento: botões do /avatar (navegação entre avatar, banner e informações).
// Arquivo separado do interactionCreate.js: o discord.js chama TODOS os
// listeners de InteractionCreate, então este só trata os customIds dele
// (avatar:<view>:<targetId>:<executorId>) e ignora o resto.
const { Events, MessageFlags } = require('discord.js');
const { rejeitarSeOutro } = require('../utils/interacao');
const { VIEWS_VALIDAS, containerAvatarPainel, resolverDadosAvatar } = require('../systems/avatar/painel');
const { emojiText } = require('../utils/emojis');

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      if (!interaction.isButton()) return;
      const [acao, view, targetId, executorId] = interaction.customId.split(':');
      if (acao !== 'avatar' || !VIEWS_VALIDAS.has(view) || !targetId || !executorId) return;
      if (await rejeitarSeOutro(interaction, executorId, 'Só quem usou o /avatar pode trocar a visualização.')) return;
      const dados = await resolverDadosAvatar(interaction.client, interaction.guild, targetId, view);
      if (!dados) {
        await interaction.reply({ content: `${emojiText('status_off')} Não achei esse usuário.`, flags: MessageFlags.Ephemeral });
        return;
      }
      await interaction.update({
        components: [containerAvatarPainel({ ...dados, view, executorId })],
        flags: MessageFlags.IsComponentsV2,
      });
    } catch (err) {
      // Interação expirada (10062): tenta avisar; se não der, silencia.
      if (err?.code === 10062) {
        await interaction.reply({ content: 'Essa interação expirou — use /avatar de novo.', flags: MessageFlags.Ephemeral }).catch(() => {});
        return;
      }
      console.error('❌ Erro na interação (avatar):', err);
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: `${emojiText('status_off')} Ocorreu um erro ao executar essa interação.`, flags: MessageFlags.Ephemeral }).catch(() => {});
      }
    }
  },
};
