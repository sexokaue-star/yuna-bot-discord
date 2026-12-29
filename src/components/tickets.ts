// Tickets etapa 2: abertura (modal + canal privado) e Assumir.
// Fechamento/transcrição é a etapa 3. Handlers persistentes por customId.
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, ContainerBuilder,
  MessageFlags, ModalBuilder, PermissionFlagsBits, SeparatorBuilder,
  TextDisplayBuilder, TextInputBuilder, TextInputStyle,
  type ButtonInteraction, type ModalSubmitInteraction, type StringSelectMenuInteraction,
} from 'discord.js';
import {
  claimTicket, closeTicket, createTicket, deleteTicket, getGuildConfig, getOpenTicket,
  getTicketByChannel, setTicketChannel, type GuildConfig,
} from '../database/index.js';
import { t } from '../locales/index.js';
import {
  applyTicketVars, buildTranscript, missingTicketPermissions, sanitizeMentions,
  ticketWelcomeContainer, ticketWelcomeMessage, ticketWelcomeSnapshot,
} from '../services/tickets.js';
export { ticketWelcomeContainer } from '../services/tickets.js';
import type { ComponentHandler, KurovaClient } from '../structures/client.js';

type AnyInteraction = StringSelectMenuInteraction | ModalSubmitInteraction | ButtonInteraction;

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
      const ticket = await createTicket(interaction.guildId, interaction.user.id, type.name, subject, description, ticketWelcomeSnapshot(cfg));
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
          topic: sanitizeMentions(`${type.name} — ${subject}`).slice(0, 1024),
          permissionOverwrites: [
            { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
            { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] },
            { id: cfg.ticketStaffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageMessages] },
            { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] },
          ],
        });
        await setTicketChannel(ticket.id, channel.id);
        await channel.send(ticketWelcomeMessage(cfg, { authorId: interaction.user.id, authorName: interaction.user.username, typeName: type.name, subject, description, guildName: interaction.guild.name }) as never);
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
      const claimedBy = ok ? interaction.user.id : ticket.claimedBy;
      await interaction.deferUpdate();
      const snapCfg = { ...cfg, ...(ticket.welcomeSnapshot || {}) } as GuildConfig;
      const authorUser = await interaction.client.users.fetch(ticket.authorId).catch(() => null);
      const claimerUser = claimedBy ? await interaction.client.users.fetch(claimedBy).catch(() => null) : null;
      // Edita sempre (inclusive clique repetido): botão vira cinza desativado "Assumido"
      // e tickets abertos antes do visual novo são atualizados pro container atual.
      await interaction.editReply(ticketWelcomeMessage(snapCfg, {
          authorId: ticket.authorId, authorName: authorUser?.username, typeName: ticket.typeName, subject: ticket.subject,
          description: ticket.description ?? '', claimedBy, claimedByName: claimerUser?.username, guildName: interaction.guild.name,
        }) as never).catch(async () => {
        if (ok) await interaction.followUp({ content: t(lang, 'tickets.claimed', { user: `<@${interaction.user.id}>` }), allowedMentions: { parse: [] } });
      });
      if (!ok) await interaction.followUp({ content: t(lang, 'tickets.claimedAlready'), flags: MessageFlags.Ephemeral });
      return;
    }

    if (interaction.isButton() && (interaction.customId === 'ticket:close' || interaction.customId === 'ticket:close:confirm' || interaction.customId === 'ticket:close:cancel')) {
      const ticket = await getTicketByChannel(interaction.channelId);
      if (!ticket) { await interaction.reply({ content: t(lang, 'error.generic'), flags: MessageFlags.Ephemeral }); return; }
      const member = interaction.member as any;
      const isStaff = cfg.ticketStaffRoleId && member?.roles?.cache?.has?.(cfg.ticketStaffRoleId);
      const isAdmin = member?.permissions?.has?.(PermissionFlagsBits.ManageGuild);
      if (interaction.user.id !== ticket.authorId && !isStaff && !isAdmin) {
        await interaction.reply({ content: t(lang, 'tickets.closeOnlyAuthorStaff'), flags: MessageFlags.Ephemeral }); return;
      }
      if (interaction.customId === 'ticket:close:cancel') {
        await interaction.update({ content: t(lang, 'tickets.closeCancelled'), components: [] }); return;
      }
      if (interaction.customId === 'ticket:close') {
        const snap = { ...cfg, ...(ticket.welcomeSnapshot || {}) } as GuildConfig;
        const confirmText = applyTicketVars(snap.ticketCloseConfirmText ?? t(lang, 'tickets.defaultCloseConfirm'), {
          usuario: interaction.user.id === ticket.authorId ? interaction.user.username : ticket.authorId, tipo: ticket.typeName,
          assunto: ticket.subject, descricao: ticket.description ?? '',
          atendente: ticket.claimedBy || '—', servidor: interaction.guild.name,
        });
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId('ticket:close:confirm').setLabel(t(lang, 'tickets.closeConfirmButton')).setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('ticket:close:cancel').setLabel(t(lang, 'tickets.closeCancel')).setStyle(ButtonStyle.Secondary),
        );
        await interaction.reply({ content: confirmText.slice(0, 1900), components: [row], flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
        return;
      }
      // Confirmado: fecha no banco (só o primeiro clique), transcreve, loga, DM e apaga o canal.
      await interaction.deferUpdate();
      const won = await closeTicket(ticket.id, interaction.user.id);
      if (!won) return;
      const channel: any = interaction.channel;
      const msgs: any[] = [];
      try {
        let before: string | undefined;
        for (let page = 0; page < 10; page++) {
          const batch = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
          if (!batch.size) break;
          msgs.push(...batch.values());
          before = batch.last()?.id;
          if (batch.size < 100) break;
        }
      } catch { /* transcrição parcial */ }
      msgs.reverse();
      const transcript = buildTranscript(
        t(lang, 'tickets.transcriptHeader', { servidor: interaction.guild.name }),
        msgs.map((m: any) => ({
          authorTag: m.author?.tag || m.author?.username || m.author?.id || '?',
          createdAt: m.createdAt, content: m.content || '',
          attachments: [...(m.attachments?.values?.() ?? [])].map((a: any) => a.url),
        })));
      const logChannel: any = cfg.ticketLogChannelId ? interaction.guild.channels.cache.get(cfg.ticketLogChannelId) : null;
      if (logChannel?.isTextBased?.() && !logChannel.isDMBased?.()) {
        const logContainer = new ContainerBuilder()
          .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `# ${applyTicketVars(t(lang, 'tickets.closedLogTitle'), { usuario: '', tipo: sanitizeMentions(ticket.typeName), assunto: '', descricao: '', atendente: '', servidor: '' })}\n` +
            t(lang, 'tickets.closedLogBody', {
              usuario: ticket.authorId, assunto: sanitizeMentions(ticket.subject),
              fechadoPor: `<@${interaction.user.id}>`,
            })));
        await logChannel.send({ components: [logContainer], files: [transcript], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => undefined);
      }
      const author = await interaction.client.users.fetch(ticket.authorId).catch(() => null);
      await author?.send({
        content: applyTicketVars(t(lang, 'tickets.closedDm'), {
          usuario: interaction.user.id === ticket.authorId ? interaction.user.username : ticket.authorId, tipo: ticket.typeName,
          assunto: sanitizeMentions(ticket.subject), descricao: '', atendente: '',
          servidor: sanitizeMentions(interaction.guild.name),
        }).slice(0, 1900),
        allowedMentions: { parse: [] },
      }).catch(() => undefined);
      await channel.delete().catch(() => undefined);
    }
  },
};
export default tickets;
