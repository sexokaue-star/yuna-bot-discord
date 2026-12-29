import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { buildConfigHub } from "../../components/configPanel.js";
import { guildService } from "../../modules/shared.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { requireAdmin } from "../../utils/permissions.js";

export const configCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder()
    .setName("config")
    .setDescription("Configura os módulos da Kurova neste servidor."),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) {
      throw new UserError("Use este comando dentro de um servidor.");
    }
    requireAdmin(interaction.member as never);
    const service = guildService();
    await service.registerGuild(interaction.guild.id, interaction.guild.name);
    const toggles = await service.getToggles(interaction.guild.id);
    await interaction.reply({
      components: [buildConfigHub(toggles)],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};
