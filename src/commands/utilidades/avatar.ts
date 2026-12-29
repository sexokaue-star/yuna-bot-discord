import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MediaGalleryItemBuilder, MessageFlags, SeparatorBuilder, SlashCommandBuilder,
  StringSelectMenuBuilder, StringSelectMenuOptionBuilder, TextDisplayBuilder,
  type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { descriptionLocalizations, t } from '../../locales/index.js';

export type AvatarView = 'global' | 'guild';
type Ext = 'png' | 'jpg' | 'webp' | 'gif';

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|>#\-])/g, '\\$1');
}

export interface AvatarOpts {
  user: User;
  lang?: string | null;
  requesterId: string;
  requesterName: string;
  guildId?: string | null;
  /** Hash do avatar próprio no servidor; null/undefined = não tem. */
  guildAvatarHash?: string | null;
  view?: AvatarView;
}

function globalUrl(user: User, ext: Ext): string {
  return user.displayAvatarURL({ size: 4096, extension: ext });
}
function guildUrl(opts: AvatarOpts, ext: Ext): string {
  return `https://cdn.discordapp.com/guilds/${opts.guildId}/users/${opts.user.id}/avatars/${opts.guildAvatarHash}.${ext}?size=4096`;
}
function isAnimated(opts: AvatarOpts, view: AvatarView): boolean {
  const hash = view === 'guild' ? opts.guildAvatarHash : (opts.user as { avatar?: string | null }).avatar;
  return !!hash?.startsWith('a_');
}

export function avatarContainer(opts: AvatarOpts): ContainerBuilder {
  const hasGuild = !!(opts.guildId && opts.guildAvatarHash);
  const view: AvatarView = hasGuild && opts.view !== 'global' ? 'guild' : 'global';
  const urlFor = (ext: Ext) => (view === 'guild' ? guildUrl(opts, ext) : globalUrl(opts.user, ext));
  const name = escapeMarkdown(opts.user.displayName || opts.user.username);
  const requester = escapeMarkdown(opts.requesterName);

  const container = new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `# ${t(opts.lang, 'avatar.title', { name })}`))
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(urlFor(isAnimated(opts, view) ? 'gif' : 'png'))));

  if (hasGuild) {
    container.addActionRowComponents(new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId(`avatar:${opts.requesterId}:${opts.user.id}:${opts.guildId}`)
        .setPlaceholder(t(opts.lang, 'avatar.menu.placeholder'))
        .addOptions(
          new StringSelectMenuOptionBuilder()
            .setLabel(t(opts.lang, 'avatar.menu.global')).setValue('global')
            .setDefault(view === 'global'),
          new StringSelectMenuOptionBuilder()
            .setLabel(t(opts.lang, 'avatar.menu.guild')).setValue('guild')
            .setDefault(view === 'guild'),
        )));
  }

  const formats: Ext[] = isAnimated(opts, view) ? ['png', 'jpg', 'webp', 'gif'] : ['png', 'jpg', 'webp'];
  container
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      formats.map((ext) => new ButtonBuilder()
        .setLabel(ext.toUpperCase()).setStyle(ButtonStyle.Link).setURL(urlFor(ext)))))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `-# ${t(opts.lang, 'avatar.requestedBy', { name: requester })}`));
  return container;
}

export async function buildAvatarOpts(
  client: KurovaClient, target: User, requesterId: string, requesterName: string,
  guildId: string | null, view?: AvatarView,
): Promise<AvatarOpts> {
  const cfg = guildId ? await getGuildConfig(guildId) : null;
  let guildAvatarHash: string | null = null;
  if (guildId) {
    const guild = client.guilds.cache.get(guildId);
    const member = guild ? await guild.members.fetch(target.id).catch(() => null) : null;
    guildAvatarHash = member?.avatar ?? null;
  }
  return { user: target, lang: cfg?.language, requesterId, requesterName, guildId, guildAvatarHash, view };
}

async function run(ctx: CommandContext, client: KurovaClient) {
  let user: User | null = ctx.targetUser ?? null;
  if (!user && ctx.args?.[0]) {
    const id = ctx.args[0].replace(/[<@!>]/g, '');
    if (/^\d{17,20}$/.test(id)) user = await client.users.fetch(id).catch(() => null);
  }
  if (!user) user = await client.users.fetch(ctx.userId).catch(() => null);
  if (!user) return;
  const requester = await client.users.fetch(ctx.userId).catch(() => null);
  const opts = await buildAvatarOpts(client, user, ctx.userId,
    requester?.displayName || requester?.username || ctx.userId, ctx.guildId);
  await ctx.reply({ components: [avatarContainer(opts)], ephemeral: false });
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
