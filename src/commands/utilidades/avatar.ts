import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MediaGalleryItemBuilder, MessageFlags, SeparatorBuilder, SlashCommandBuilder, TextDisplayBuilder,
  type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { descriptionLocalizations, t } from '../../locales/index.js';

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|>#\-])/g, '\\$1');
}

export function avatarContainer(opts: { user: User; lang?: string | null; guildAvatarUrl?: string | null }): ContainerBuilder {
  const url = opts.guildAvatarUrl || opts.user.displayAvatarURL({ size: 1024 });
  const name = escapeMarkdown(opts.user.displayName || opts.user.username);
  return new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `# ${t(opts.lang, 'avatar.title', { name })}\n${t(opts.lang, 'avatar.subtitle')}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(url)))
    .addSeparatorComponents(new SeparatorBuilder())
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel(t(opts.lang, 'avatar.open')).setStyle(ButtonStyle.Link).setURL(url)));
}

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId) : null;
  let user: User | null = ctx.targetUser ?? null;
  if (!user && ctx.args?.[0]) {
    const id = ctx.args[0].replace(/[<@!>]/g, '');
    if (/^\d{17,20}$/.test(id)) user = await client.users.fetch(id).catch(() => null);
  }
  if (!user) user = await client.users.fetch(ctx.userId).catch(() => null);
  if (!user) return;
  let guildAvatarUrl: string | null = null;
  if (ctx.guildId) {
    const guild = client.guilds.cache.get(ctx.guildId);
    const member = guild ? await guild.members.fetch(user.id).catch(() => null) : null;
    guildAvatarUrl = member?.displayAvatarURL({ size: 1024 }) || null;
  }
  await ctx.reply({ components: [avatarContainer({ user, lang: cfg?.language, guildAvatarUrl })], ephemeral: false });
}

const avatar: Command = {
  data: new SlashCommandBuilder().setName('avatar')
    .setDescription(t('pt-BR', 'slash.avatar.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.avatar.description'))
    .addUserOption((o) => o.setName('membro')
      .setDescription(t('pt-BR', 'slash.avatar.member'))
      .setDescriptionLocalizations(descriptionLocalizations('slash.avatar.member'))
      .setRequired(false)),
  run,
  execute: async (interaction, client) => {
    await run({
      userId: interaction.user.id,
      guildId: interaction.guildId,
      targetUser: interaction.options.getUser('membro') ?? interaction.user,
      reply: async ({ components }) => {
        await interaction.reply({
          components: components as never,
          flags: MessageFlags.IsComponentsV2,
          allowedMentions: { parse: [] },
        });
      },
    }, client);
  },
};
export default avatar;
