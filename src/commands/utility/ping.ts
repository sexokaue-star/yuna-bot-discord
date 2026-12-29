import { SlashCommandBuilder } from "discord.js";
import type { Command } from "../../structures/types.js";

export const pingCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder().setName("ping").setDescription("Mostra a latência da Kurova."),
  async execute(interaction) {
    const sent = await interaction.reply({ content: "Calculando...", fetchReply: true });
    const latency = sent.createdTimestamp - interaction.createdTimestamp;
    await interaction.editReply(
      `Pong. Latência: ${latency}ms. WebSocket: ${interaction.client.ws.ping}ms.`,
    );
  },
};
