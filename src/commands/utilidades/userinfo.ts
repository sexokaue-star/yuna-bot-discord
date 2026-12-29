import {
  ContainerBuilder, MessageFlags, SectionBuilder, SeparatorBuilder,
  SlashCommandBuilder, TextDisplayBuilder, ThumbnailBuilder,
  type GuildMember, type User,
} from 'discord.js';
import type { Command, CommandContext, KurovaClient } from '../../structures/client.js';
import { getGuildConfig, getUserXp } from '../../database/index.js';
import { descriptionLocalizations, t } from '../../locales/index.js';
import { emoji } from '../../config/emojis.js';

function escapeMarkdown(text: string): string {
  return text.replace(/([\\`*_~|>#\-])/g, '\\$1');
}
const ts = (d: Date | null | undefined) => d ? `<t:${Math.floor(d.getTime() / 1000)}:D>` : '—';

export function loadingContainer(name: string, lang?: string | null): ContainerBuilder {
  return new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
    `${emoji('loading')} ${t(lang, 'userinfo.loading', { name: escapeMarkdown(name) })}`));
}

export function errorContainer(lang?: string | null): ContainerBuilder {
  return new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(
    t(lang, 'userinfo.error')));
}

export interface UserinfoData {
  user: User;
  member?: GuildMember | null;
  xp?: { xp: number; level: number } | null;
  lang?: string | null;
}

export function userinfoContainer({ user, member, xp, lang }: UserinfoData): ContainerBuilder {
  const name = escapeMarkdown(member?.displayName || user.displayName || user.username);
  const roles = member
    ? [...member.roles.cache.values()].filter((r) => r.id !== member.guild.id)
        .sort((a, b) => b.position - a.position).map((r) => escapeMarkdown(r.name))
    : [];
  const lines = [
    `**${t(lang, 'userinfo.username')}:** ${escapeMarkdown(user.username)}`,
    `**${t(lang, 'userinfo.id')}:** \`${user.id}\``,
    `**${t(lang, 'userinfo.bot')}:** ${t(lang, user.bot ? 'userinfo.yes' : 'userinfo.no')}`,
    `**${t(lang, 'userinfo.created')}:** ${ts(user.createdAt)}`,
  ];
  if (member) lines.push(`**${t(lang, 'userinfo.joined')}:** ${ts(member.joinedAt)}`);
  if (xp) lines.push(`**${t(lang, 'userinfo.level')}:** ${xp.level} · **${t(lang, 'userinfo.xp')}:** ${xp.xp}`);
  lines.push(`**${t(lang, 'userinfo.roles')}:** ${roles.length ? roles.join(' · ') : t(lang, 'userinfo.noRoles')}`);
  return new ContainerBuilder()
    .addSectionComponents(new SectionBuilder()
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`# ${name}`))
      .setThumbnailAccessory(new ThumbnailBuilder().setURL(
        member?.displayAvatarURL({ size: 256 }) || user.displayAvatarURL({ size: 256 }))))
    .addSeparatorComponents(new SeparatorBuilder())
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(lines.join('\n')));
}

async function run(ctx: CommandContext, client: KurovaClient) {
  const cfg = ctx.guildId ? await getGuildConfig(ctx.guildId).catch(() => null) : null;
  const lang = cfg?.language;
  const argId = ctx.args?.[0]?.replace(/[<@!>]/g, '');
  const targetId = ctx.targetUser?.id
    || (argId && /^\d{17,20}$/.test(argId) ? argId : ctx.userId);
  const knownName = ctx.targetUser?.displayName || ctx.targetUser?.username || targetId;
  // Carregamento primeiro, sem espera artificial: edita a mesma mensagem
  // assim que os dados chegam (slash: editReply; prefixo: edit).
  const handle = await ctx.reply({ components: [loadingContainer(knownName, lang)], ephemeral: false });
  try {
    const user = await client.users.fetch(targetId, { force: true });
    const guild = ctx.guildId ? client.guilds.cache.get(ctx.guildId) : undefined;
    const member = guild ? await guild.members.fetch(targetId).catch(() => null) : null;
    const xp = ctx.guildId ? await getUserXp(ctx.guildId, targetId).catch(() => null) : null;
    const payload = { components: [userinfoContainer({ user, member, xp, lang })], ephemeral: false };
    if (handle?.edit) await handle.edit(payload); else await ctx.reply(payload);
  } catch {
    const payload = { components: [errorContainer(lang)], ephemeral: false };
    if (handle?.edit) await handle.edit(payload).catch(() => undefined);
    else await ctx.reply(payload).catch(() => undefined);
  }
}

const userinfo: Command = {
  data: new SlashCommandBuilder().setName('userinfo')
    .setDescription(t('pt-BR', 'slash.userinfo.description'))
    .setDescriptionLocalizations(descriptionLocalizations('slash.userinfo.description'))
    .addUserOption((o) => o.setName('membro')
      .setDescription(t('pt-BR', 'slash.userinfo.member'))
      .setDescriptionLocalizations(descriptionLocalizations('slash.userinfo.member'))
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
        return { edit: async ({ components: next }) => {
          await interaction.editReply({
            components: next as never,
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
          });
        } };
      },
    }, client);
  },
};
export default userinfo;
