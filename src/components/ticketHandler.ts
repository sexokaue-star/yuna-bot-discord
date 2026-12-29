import {
  AttachmentBuilder, ChannelType, MessageFlags, PermissionFlagsBits,
  type Guild, type GuildMember, type TextChannel,
} from "discord.js";
import { guildService, logService, ticketService } from "../modules/shared.js";
import { formatTranscript, ticketChannelName, type TicketActor } from "../services/ticketService.js";
import type { ComponentHandler } from "../structures/types.js";
import { UserError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";
import { buildTicketWelcome } from "./ticketPanel.js";

function actorOf(member: GuildMember, staffRoleId: string | null): TicketActor {
  return {
    userId: member.id,
    isAdmin: member.permissions.has(PermissionFlagsBits.Administrator),
    hasStaffRole: Boolean(staffRoleId && member.roles.cache.has(staffRoleId)),
  };
}

async function openTicket(guild: Guild, member: GuildMember): Promise<string> {
  const service = ticketService();
  const config = await service.getConfig(guild.id);
  await service.assertCanOpen(guild.id, member.id);
  const me = guild.members.me ?? (await guild.members.fetchMe());
  if (!me.permissions.has(PermissionFlagsBits.ManageChannels)) {
    throw new UserError("Não tenho permissão de gerenciar canais para criar o ticket.");
  }
  const category = config.categoryId
    ? guild.channels.cache.get(config.categoryId) ?? (await guild.channels.fetch(config.categoryId).catch(() => null))
    : null;
  const channel = await guild.channels.create({
    name: ticketChannelName(member.user.username),
    type: ChannelType.GuildText,
    parent: category?.type === ChannelType.GuildCategory ? category.id : undefined,
    topic: `Ticket de ${member.user.tag}`,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: member.id,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
      },
      ...(config.staffRoleId ? [{
        id: config.staffRoleId,
        allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
      }] : []),
      {
        id: me.id,
        allow: [
          PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels,
        ],
      },
    ],
    reason: `Ticket aberto por ${member.user.tag}`,
  });
  try {
    await service.create(guild.id, member.id, channel.id);
  } catch (error) {
    await channel.delete("Falha ao registrar ticket").catch(() => undefined);
    throw error;
  }
  await channel.send({
    components: [buildTicketWelcome(member.id, config.staffRoleId)],
    flags: MessageFlags.IsComponentsV2,
    allowedMentions: { users: [member.id], roles: config.staffRoleId ? [config.staffRoleId] : [] },
  });
  return channel.id;
}

async function sendTranscript(guild: Guild, channel: TextChannel, closedById: string): Promise<void> {
  try {
    const ticket = await ticketService().findByChannel(channel.id);
    const logs = await logService().getConfig(guild.id);
    if (!ticket || !logs.channelId) return;
    const fetched = await channel.messages.fetch({ limit: 100 });
    const messages = [...fetched.values()].reverse().map((m) => ({
      authorTag: m.author.tag, authorId: m.author.id, createdAt: m.createdAt, content: m.content,
    }));
    const text = formatTranscript({ guildName: guild.name, ticket, closedById, messages });
    const target = guild.channels.cache.get(logs.channelId)
      ?? (await guild.channels.fetch(logs.channelId).catch(() => null));
    if (!target?.isTextBased() || target.isDMBased()) return;
    await (target as TextChannel).send({
      content: `Ticket de <@${ticket.userId}> fechado por <@${closedById}>. Transcript anexo (últimas 100 mensagens).`,
      files: [new AttachmentBuilder(Buffer.from(text, "utf8"), { name: `ticket-${ticket.id}.txt` })],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    logger.error(`Falha ao enviar transcript (${guild.id})`, error);
  }
}

/** Botões de ticket, roteados pelo prefixo "ticket". */
export const ticketComponentHandler: ComponentHandler = {
  prefix: "ticket",
  async execute(interaction, parts) {
    if (!interaction.isButton()) return;
    if (!interaction.inGuild() || !interaction.guild || !interaction.member) {
      throw new UserError("Use os tickets dentro de um servidor.");
    }
    const guild = interaction.guild;
    const member = interaction.member as GuildMember;
    const toggles = await guildService().getToggles(guild.id);
    if (!toggles.tickets) throw new UserError("O módulo de tickets está desligado neste servidor.");
    const service = ticketService();
    const config = await service.getConfig(guild.id);
    const action = parts[0];

    if (action === "abrir") {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const channelId = await openTicket(guild, member);
      await interaction.editReply(`Ticket criado: <#${channelId}>`);
      return;
    }
    if (action === "assumir") {
      const ticket = await service.claim(interaction.channelId, actorOf(member, config.staffRoleId));
      await interaction.reply({
        content: `<@${member.id}> assumiu o ticket de <@${ticket.userId}>.`,
        allowedMentions: { parse: [] },
      });
      return;
    }
    if (action === "fechar") {
      const channel = interaction.channel;
      if (!channel?.isTextBased() || channel.isDMBased()) throw new UserError("Canal inválido.");
      await service.close(interaction.channelId, actorOf(member, config.staffRoleId));
      await interaction.reply({ content: "Ticket fechado. Este canal será apagado.", flags: MessageFlags.Ephemeral });
      await sendTranscript(guild, channel as TextChannel, member.id);
      await channel.delete(`Ticket fechado por ${member.user.tag}`).catch(() => undefined);
    }
  },
};
