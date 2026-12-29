// Tickets etapa 2: abertura (modal + canal privado) e Assumir.
// Fechamento/transcrição é a etapa 3. Handlers persistentes por customId.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ContainerBuilder,
  MessageFlags, ModalBuilder, PermissionFlagsBits, SeparatorBuilder,
  TextDisplayBuilder, TextInputBuilder, TextInputStyle,
  type ButtonInteraction, type ModalSubmitInteraction, type StringSelectMenuInteraction,
} from 'discord.js';
import {
  claimTicket, createTicket, deleteTicket, getGuildConfig, getOpenTicket,
  getTicketByChannel, setTicketChannel,
} from '../database/index.js';
import { t } from '../locales/index.js';
import { missingTicketPermissions } from '../services/tickets.js';
import type { ComponentHandler, KurovaClient } from '../structures/client.js';

type AnyInteraction = StringSelectMenuInteraction | ModalSubmitInteraction | ButtonInteraction;

export function ticketWelcomeContainer(lang: string, opts: {
  authorId: string; typeName: string; subject: string; description: string; claimedBy?: string | null;
}): ContainerBuilder {
  const lines = [
    `# ${t(lang, 'tickets.welcome', { user: `<@${opts.authorId}>` })}`,
    `**${opts.typeName}** — ${opts.subject}`,
    opts.description,
    t(lang, 'tickets.transcriptWarning'),
  ];
  if (opts.claimedBy) lines.push(t(lang, 'tickets.claimed', { user: `<@${opts.claimedBy}>` }));
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('ticket:claim').setLabel(t(lang, 'tickets.claim')).setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('ticket:close').setLabel(t(lang, 'tickets.close')).setStyle(ButtonStyle.Danger),
  );
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(row);
}

const tickets: ComponentHandler = {
  prefix: 'ticket:',
  async execute(interaction: AnyInteraction, _client: KurovaClient) {
    if (!interaction.guildId || !interaction.guild) return;
    const cfg = await getGuildConfig(interaction.guildId);
    const lang = cfg.language;

    if (interaction.isStringSelectMenu() && interaction.customId === 'ticket:open') {
      if (cfg.modules['tickets'] === false) {
        await interaction.reply({ content: t(lang, 'tickets.disabled'), flags: MessageFlags.Ephemeral }); return;
      }
      const idx = Number(interaction.values[0]);
      const type = cfg.ticketTypes[idx] ?? cfg.ticketTypes[0];
      const open = await getOpenTicket(interaction.guildId, interaction.user.id);
      if (open?.channelId) {
        await interaction.reply({ content: t(lang, 'tickets.alreadyOpen', { channel: `<#${open.channelId}>` }), flags: MessageFlags.Ephemeral }); return;
      }
      const modal = new ModalBuilder()
        .setCustomId(`ticket:modal:${idx}`)
        .setTitle(t(lang, 'tickets.modal.title', { type: type.name }).slice(0, 45))
        .addComponents(
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('subject').setLabel(t(lang, 'tickets.modal.subject'))
              .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100)),
          new ActionRowBuilder<TextInputBuilder>().addComponents(
            new TextInputBuilder().setCustomId('description').setLabel(t(lang, 'tickets.modal.description'))
              .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1000)),
        );
      await interaction.showModal(modal);
      return;
    }

    if (interaction.isModalSubmit() && interaction.customId.startsWith('ticket:modal:')) {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      if (cfg.modules['tickets'] === false) { await interaction.editReply(t(lang, 'tickets.disabled')); return; }
      if (!cfg.ticketCategoryId || !cfg.ticketStaffRoleId) { await interaction.editReply(t(lang, 'tickets.notConfigured')); return; }
      if (missingTicketPermissions(interaction.guild).length) { await interaction.editReply(t(lang, 'tickets.missingPerms')); return; }
      const idx = Number(interaction.customId.split(':')[2]);
      const type = cfg.ticketTypes[idx] ?? cfg.ticketTypes[0];
      const subject = interaction.fields.getTextInputValue('subject').trim().slice(0, 100);
      const description = interaction.fields.getTextInputValue('description').trim().slice(0, 1000);
      const ticket = await createTicket(interaction.guildId, interaction.user.id, type.name, subject, description);
      if (!ticket) {
        const open = await getOpenTicket(interaction.guildId, interaction.user.id);
        await interaction.editReply(t(lang, 'tickets.alreadyOpen', { channel: open?.channelId ? `<#${open.channelId}>` : '' }));
        return;
      }
      try {
        const slug = interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 20) || 'membro';
        const channel = await interaction.guild.channels.create({
          name: `ticket-${slug}`,
          type: ChannelType.GuildText,
          parent: cfg.ticketCategoryId,
          topic: `${type.name} — ${subject}`.slice(0, 1024),
          permissionOverwrites: [
            { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            { id: cfg.ticketStaffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages] },
            { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
          ],
        });
        await setTicketChannel(ticket.id, channel.id);
        await channel.send({
          components: [ticketWelcomeContainer(lang, { authorId: interaction.user.id, typeName: type.name, subject, description })],
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });
        await interaction.editReply(t(lang, 'tickets.created', { channel: `<#${channel.id}>` }));
      } catch (err) {
        await deleteTicket(ticket.id).catch(() => undefined);
        throw err;
      }
      return;
    }

    if (interaction.isButton() && interaction.customId === 'ticket:claim') {
      const member = interaction.member as any;
      const isStaff = cfg.ticketStaffRoleId && member?.roles?.cache?.has?.(cfg.ticketStaffRoleId);
      const isAdmin = member?.permissions?.has?.(PermissionFlagsBits.ManageGuild);
      if (!isStaff && !isAdmin) {
        await interaction.reply({ content: t(lang, 'tickets.staffOnly'), flags: MessageFlags.Ephemeral }); return;
      }
      const ticket = await getTicketByChannel(interaction.channelId);
      if (!ticket) { await interaction.reply({ content: t(lang, 'error.generic'), flags: MessageFlags.Ephemeral }); return; }
      const ok = await claimTicket(ticket.id, interaction.user.id);
      if (!ok) { await interaction.reply({ content: t(lang, 'tickets.claimedAlready'), flags: MessageFlags.Ephemeral }); return; }
      await interaction.deferUpdate();
      await interaction.editReply({
        components: [ticketWelcomeContainer(lang, {
          authorId: ticket.authorId, typeName: ticket.typeName, subject: ticket.subject,
          description: ticket.description ?? '', claimedBy: interaction.user.id,
        })],
        flags: MessageFlags.IsComponentsV2,
        allowedMentions: { parse: [] },
      } as never).catch(async () => {
        await interaction.followUp({ content: t(lang, 'tickets.claimed', { user: `<@${interaction.user.id}>` }), allowedMentions: { parse: [] } });
      });
      return;
    }

    if (interaction.isButton() && interaction.customId === 'ticket:close') {
      await interaction.reply({ content: t(lang, 'tickets.closeSoon'), flags: MessageFlags.Ephemeral });
    }
  },
};
export default tickets;
