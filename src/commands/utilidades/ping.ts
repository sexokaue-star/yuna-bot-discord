import { MessageFlags, SlashCommandBuilder } from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { pingContainer } from '../../services/central.js';

async function run(ctx: CommandContext, client: KurovaClient) {
  await ctx.reply({
    components: [pingContainer({
      avatarUrl: client.user?.displayAvatarURL() || 'https://cdn.discordapp.com/embed/avatars/0.png',
      pingMs: client.ws.ping,
    })],
    ephemeral: true,
  });
}

const ping: Command = {
  data: new SlashCommandBuilder().setName('ping').setDescription('Mostra a latência da Kurova.'),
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
