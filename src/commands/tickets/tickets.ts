import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder, type TextChannel } from "discord.js";
import { buildTicketPanel } from "../../components/ticketPanel.js";
import { ticketService } from "../../modules/shared.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";
import { requireAdmin } from "../../utils/permissions.js";

export const painelTicketCommand: Command = {
  module: "tickets",
  data: new SlashCommandBuilder().setName("painel-ticket")
    .setDescription("Publica o painel de abertura de tickets neste canal.")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) throw new UserError("Use este comando dentro de um servidor.");
    requireAdmin(interaction.member as never);
    const channel = interaction.channel;
    if (!channel?.isTextBased() || channel.isDMBased()) throw new UserError("Use em um canal de texto do servidor.");
    const me = interaction.guild.members.me ?? (await interaction.guild.members.fetchMe());
    if (!channel.permissionsFor(me)?.has(PermissionFlagsBits.SendMessages)) {
      throw new UserError("Não tenho permissão de enviar mensagens neste canal.");
    }
    const service = ticketService();
    const config = await service.getConfig(interaction.guild.id);
    await (channel as TextChannel).send({
      components: [buildTicketPanel(config.panelMessage)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    await service.setConfig(interaction.guild.id, { panelChannelId: channel.id });
    await interaction.reply({ content: "Painel de tickets publicado.", flags: MessageFlags.Ephemeral });
  },
};
