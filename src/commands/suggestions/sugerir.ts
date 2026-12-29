import { MessageFlags, PermissionFlagsBits, SlashCommandBuilder, type TextChannel } from "discord.js";
import { buildSuggestionMessage } from "../../components/suggestionPanel.js";
import { guildService, suggestionService } from "../../modules/shared.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";

export const sugerirCommand: Command = {
  module: "suggestions",
  data: new SlashCommandBuilder().setName("sugerir").setDescription("Envia uma sugestão para votação.")
    .addStringOption((o) => o.setName("texto").setDescription("Sua sugestão.").setRequired(true).setMaxLength(1000)),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) {
      throw new UserError("Use este comando dentro de um servidor.");
    }
    const guild = interaction.guild;
    await guildService().registerGuild(guild.id, guild.name);
    const service = suggestionService();
    const config = await service.getConfig(guild.id);
    if (!config.channelId) {
      throw new UserError("Nenhum canal de sugestões definido. Um administrador define em /config, Sugestões.");
    }
    const channel = guild.channels.cache.get(config.channelId)
      ?? (await guild.channels.fetch(config.channelId).catch(() => null));
    if (!channel?.isTextBased() || channel.isDMBased()) {
      throw new UserError("O canal de sugestões configurado não existe mais. Um administrador redefine em /config.");
    }
    const me = guild.members.me ?? (await guild.members.fetchMe());
    if (!channel.permissionsFor(me)?.has(PermissionFlagsBits.SendMessages)) {
      throw new UserError("Não tenho permissão de enviar mensagens no canal de sugestões.");
    }
    const content = interaction.options.getString("texto", true);
    const suggestion = await service.create(guild.id, interaction.user.id, content, channel.id);
    const message = await (channel as TextChannel).send({
      components: [buildSuggestionMessage(suggestion, { up: 0, down: 0 })],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
    await service.setMessageId(suggestion.id, message.id);
    await interaction.reply({
      content: `Sugestão enviada para <#${channel.id}>.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};
