import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { pingContainer } from '../../services/central.js';
import { getGuildConfig } from '../../database/index.js';
import { descriptionLocalizations, t } from '../../locales/index.js';

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId) : null;
  await ctx.reply({
    components: [pingContainer({
      avatarUrl: client.user?.displayAvatarURL() || 'https://cdn.discordapp.com/embed/avatars/0.png',
      pingMs: client.ws.ping,
      cfg,
    })],
    ephemeral: true,
  });
}

const ping: Command = {
  data: new SlashCommandBuilder().setName('ping')
    .setDescription(t('pt-BR', 'slash.ping.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.ping.description')),
  run,
  execute: async (interaction, client) => {
    await run({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      reply: async ({ components }) => {
        await interaction.reply({
          components: components as never,
          flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
        });
      },
    }, client);
  },
};
export default ping;
