import { MessageFlags, type Interaction } from 'discord.js';
import { findComponent } from '../handlers/loader.js';
import type { KurovaClient } from '../structures/client.js';
import { getGuildConfig } from '../database/index.js';
import { logger } from '../utils/logger.js';
import { t } from '../locales/index.js';


export async function dispatchInteraction(client: KurovaClient, interaction: Interaction): Promise<void> {
  try {
    if (interaction.isChatInputCommand()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd) { const c = interaction.guildId ? await getGuildConfig(interaction.guildId).catch(() => null) : null; await interaction.reply({ content: t(c?.language, 'command.gone'), flags: MessageFlags.Ephemeral }); return; }
      // Toggle por servidor (painel → Comandos) e módulo utilidades.
      if (interaction.guildId) {
        const cfg = await getGuildConfig(interaction.guildId);
        if (!cfg.modules['utilidades'] || cfg.commandToggles[interaction.commandName] === false) {
          await interaction.reply({ content: t(cfg.language, 'command.disabled'), flags: MessageFlags.Ephemeral });
          return;
        }
      }
      await cmd.execute(interaction, client);
      return;
    }
    if (interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) {
      const handler = findComponent(client.components, interaction.customId);
      if (!handler) return;
      await handler.execute(interaction as never, client);
    }
  } catch (err) {
    logger.error('Erro ao processar interação.', err);
    if (interaction.isRepliable()) {
      const c = interaction.guildId ? await getGuildConfig(interaction.guildId).catch(() => null) : null;
      const payload = { content: t(c?.language, 'error.generic'), flags: MessageFlags.Ephemeral } as const;
      if (interaction.replied || interaction.deferred) await interaction.followUp(payload).catch(() => undefined);
      else await interaction.reply(payload).catch(() => undefined);
    }
  }
}
