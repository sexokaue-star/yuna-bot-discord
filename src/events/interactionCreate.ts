import { Events, type Interaction } from 'discord.js';
import { dispatchInteraction } from '../handlers/interaction.js';
import type { BotEvent, KurovaClient } from '../structures/client.js';

const interactionCreate: BotEvent = {
  name: Events.InteractionCreate,
  execute: async (client: KurovaClient, interaction: Interaction) => {
    await dispatchInteraction(client, interaction);
  },
};
export default interactionCreate;
