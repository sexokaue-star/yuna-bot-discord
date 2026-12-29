import {
  ContainerBuilder, MessageFlags, SeparatorBuilder, SlashCommandBuilder, TextDisplayBuilder,
} from "discord.js";
import { guildService } from "../../modules/shared.js";
import { buildHelpText } from "../../services/helpCatalog.js";
import { formatServerInfo, formatUserInfo } from "../../services/utilityService.js";
import type { Command } from "../../structures/types.js";
import { UserError } from "../../utils/errors.js";

function container(title: string, body: string): ContainerBuilder {
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(body.slice(0, 3500)));
}

export const ajudaCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder().setName("ajuda").setDescription("Lista os comandos disponíveis."),
  async execute(interaction) {
    let toggles = null;
    if (interaction.inGuild() && interaction.guild) {
      await guildService().registerGuild(interaction.guild.id, interaction.guild.name);
      toggles = await guildService().getToggles(interaction.guild.id);
    }
    await interaction.reply({
      components: [container("Comandos", buildHelpText(toggles))],
      flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral,
    });
  },
};

export const userinfoCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder().setName("userinfo").setDescription("Mostra informações de um usuário.")
    .addUserOption((o) => o.setName("usuario").setDescription("Quem consultar (padrão: você).")),
  async execute(interaction) {
    const user = interaction.options.getUser("usuario") ?? interaction.user;
    let member = null;
    if (interaction.inGuild() && interaction.guild) {
      member = await interaction.guild.members.fetch(user.id).catch(() => null);
    }
    const roles = member
      ? member.roles.cache.filter((r) => r.id !== interaction.guild!.id)
      : null;
    const body = formatUserInfo({
      username: user.username,
      id: user.id,
      isBot: user.bot,
      createdAt: user.createdAt,
      joinedAt: member?.joinedAt ?? null,
      nickname: member?.nickname ?? null,
      highestRoleName: roles?.size ? member!.roles.highest.name : null,
      roleNames: roles ? [...roles.values()].sort((a, b) => b.position - a.position).map((r) => r.name) : [],
    });
    await interaction.reply({
      components: [container("Usuário", body)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};

export const serverinfoCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder().setName("serverinfo").setDescription("Mostra informações do servidor."),
  async execute(interaction) {
    if (!interaction.inGuild() || !interaction.guild) {
      throw new UserError("Use este comando dentro de um servidor.");
    }
    const guild = interaction.guild;
    const body = formatServerInfo({
      name: guild.name,
      id: guild.id,
      ownerId: guild.ownerId,
      createdAt: guild.createdAt,
      memberCount: guild.memberCount,
      channelCount: guild.channels.cache.size,
      roleCount: guild.roles.cache.size,
      boostLevel: guild.premiumTier,
      boostCount: guild.premiumSubscriptionCount,
    });
    await interaction.reply({
      components: [container("Servidor", body)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};

export const avatarCommand: Command = {
  module: "utility",
  data: new SlashCommandBuilder().setName("avatar").setDescription("Mostra o avatar de um usuário.")
    .addUserOption((o) => o.setName("usuario").setDescription("De quem ver o avatar (padrão: você).")),
  async execute(interaction) {
    const user = interaction.options.getUser("usuario") ?? interaction.user;
    const url = user.displayAvatarURL({ size: 1024 });
    await interaction.reply({
      components: [container(`Avatar de ${user.username}`, `[Abrir em tamanho grande](${url})`)],
      flags: MessageFlags.IsComponentsV2,
      allowedMentions: { parse: [] },
    });
  },
};

export const utilityCommands: Command[] = [ajudaCommand, userinfoCommand, serverinfoCommand, avatarCommand];
