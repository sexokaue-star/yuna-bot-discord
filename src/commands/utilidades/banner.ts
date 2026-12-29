import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, ContainerBuilder, MediaGalleryBuilder,
  MediaGalleryItemBuilder, MessageFlags, SeparatorBuilder, SlashCommandBuilder,
  TextDisplayBuilder, type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig } from '../../database/index.js';
import { descriptionLocalizations, t } from '../../locales/index.js';

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|>#\-])/g, '\\$1');
}

export function bannerContainer(user: User, lang?: string | null): ContainerBuilder {
  const name = escapeMarkdown(user.displayName || user.username);
  const container = new ContainerBuilder()
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(
      `# ${t(lang, 'banner.title', { name })}`));
  const animated = !!user.banner?.startsWith('a_');
  const url = user.bannerURL({ size: 4096, extension: animated ? 'gif' : 'png' });
  if (!url) {
    return container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
      t(lang, 'banner.none')));
  }
  return container
    .addSeparatorComponents(new SeparatorBuilder())
    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(
      new MediaGalleryItemBuilder().setURL(url)))
    .addActionRowComponents(new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setLabel(t(lang, 'banner.open')).setStyle(ButtonStyle.Link).setURL(url)));
}

async function run(ctx: CommandContext, client: KurovaClient) {
  let target: User | null = ctx.targetUser ?? null;
  if (!target && ctx.args?.[0]) {
    const id = ctx.args[0].replace(/[<@!>]/g, '');
    if (/^\d{17,20}$/.test(id)) target = await client.users.fetch(id).catch(() => null);
  }
  const id = target?.id ?? ctx.userId;
  // force: true carrega o banner (não vem no cache/partials).
  const user = await client.users.fetch(id, { force: true }).catch(() => null);
  if (!user) return;
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId) : null;
  await ctx.reply({ components: [bannerContainer(user, cfg?.language)], ephemeral: false });
}

const banner: Command = {
  data: new SlashCommandBuilder().setName('banner')
    .setDescription(t('pt-BR', 'slash.banner.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.banner.description'))
    .addUserOption((o) => o.setName('membro')
      .setDescription(t('pt-BR', 'slash.banner.member'))
      .setDescriptionLocalizations(descriptionLocalizations('slash.banner.member'))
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
export default banner;
