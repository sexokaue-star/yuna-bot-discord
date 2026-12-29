// Menu de abertura de tickets. Etapa 1: responde avisando a próxima etapa
// (modal + canal privado chegam na etapa 2). Persistente: sem coletor,
// funciona após reiniciar porque o customId é fixo.
import { MessageFlags, type StringSelectMenuInteraction } from 'discord.js';
import { getGuildConfig } from '../database/index.js';
import { t } from '../locales/index.js';
import type { ComponentHandler, KurovaClient } from '../structures/client.js';

const tickets: ComponentHandler = {
  prefix: 'ticket:',
  async execute(interaction: StringSelectMenuInteraction, _client: KurovaClient) {
    if (!interaction.isStringSelectMenu() || interaction.customId !== 'ticket:open') return;
    const cfg = interaction.guildId
      ? await getGuildConfig(interaction.guildId).catch(() => null) : null;
    const key = cfg && cfg.modules['tickets'] === false ? 'tickets.disabled' : 'tickets.soon';
    await interaction.reply({ content: t(cfg?.language, key), flags: MessageFlags.Ephemeral });
  },
};
export default tickets;
