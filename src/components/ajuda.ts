import { MessageFlags, type ButtonInteraction, type StringSelectMenuInteraction } from 'discord.js';
import type { ComponentHandler } from '../structures/client.js';
import { getGuildConfig, getVipSubscription } from '../database/index.js';
import { centralContainer, type CentralCategory } from '../services/central.js';
import { t } from '../locales/index.js';

// Persistente: roteado pelo customId, sem coletor.
// customId = ajuda:<id de quem chamou>:<categoria|grupo> — só essa pessoa usa.
const ajudaMenu: ComponentHandler = {
  prefix: 'ajuda:',
  execute: async (interaction: ButtonInteraction | StringSelectMenuInteraction, client) => {
    const [, ownerId, action] = interaction.customId.split(':');
    const cfg = interaction.guildId ? await getGuildConfig(interaction.guildId) : null;
    if (interaction.user.id !== ownerId) {
      await interaction.reply({ content: t(cfg?.language, 'menu.notYours'), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
      return;
    }
    await interaction.deferUpdate().catch(() => undefined);
    const category: CentralCategory = action === 'grupo' || !action ? 'comandos' : (action as CentralCategory);
    const sub = interaction.guildId ? await getVipSubscription(interaction.guildId).catch(() => null) : null;
    const payload = {
      components: [centralContainer({
        userId: ownerId,
        avatarUrl: client.user?.displayAvatarURL() || 'https://cdn.discordapp.com/embed/avatars/0.png',
        category, cfg,
        vip: { configured: !!(process.env.MERCADO_PAGO_ACCESS_TOKEN && process.env.MERCADO_PAGO_WEBHOOK_SECRET), plan: sub?.plan, expiresAt: sub?.expiresAt },
      })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    } as never;
    try { await interaction.editReply(payload); }
    catch { await interaction.message?.edit(payload).catch(() => undefined); }
  },
};
export default ajudaMenu;
