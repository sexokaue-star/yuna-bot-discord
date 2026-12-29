import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { centralContainer } from '../../services/central.js';
import { descriptionLocalizations, t } from '../../locales/index.js';

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId) : null;
  await ctx.reply({
    components: [centralContainer({
      userId: ctx.userId,
      avatarUrl: client.user?.displayAvatarURL() || 'https://cdn.discordapp.com/embed/avatars/0.png',
      cfg,
    })],
    ephemeral: true,
  });
}

const ajuda: Command = {
  data: new SlashCommandBuilder().setName('ajuda')
    .setDescription(t('pt-BR', 'slash.ajuda.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.ajuda.description')),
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
export default ajuda;
