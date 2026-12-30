import { type EmbedBuilder, type Guild, PermissionFlagsBits, SnowflakeUtil } from "discord.js";
import { theme } from "@config/theme";
import { botName } from "@core/brand";
import { type TestifyClient } from "@core/client";
import { postToLogChannel } from "@lib/bot/logChannel.util";
import { embed } from "@lib/discord/embeds.util";
import { personText } from "@lib/discord/people.util";
import { discordMoment, discordTime, escapeMarkdown, formatNumber } from "@lib/format/format.util";

/** The embed `guildCreate` and `guildDelete` both post to the guild log. */
export async function buildGuildEmbed(
	client: TestifyClient,
	guild: Guild,
	kind: "joined" | "left",
): Promise<EmbedBuilder> {
	// Asked for as a user, since Discord answers nothing about a server's members once the bot has left it.
	const owner = await client.users.fetch(guild.ownerId).catch(() => null);
	const inviteUrl = kind === "joined" ? await createInvite(guild) : null;
	const total = client.guilds.cache.size;
	const bot = botName();

	const fields = [
		{
			name: "Servidor",
			value: `**${escapeMarkdown(guild.name)}**\n\`${guild.id}\`\n-# Criado ${discordTime(SnowflakeUtil.timestampFrom(guild.id), "R")}`,
			inline: true,
		},
		{
			name: "Dono",
			value: owner ? `${personText(owner)}\n\`${owner.id}\`` : `Desconhecido\n\`${guild.ownerId}\``,
			inline: true,
		},
		{ name: "Membros", value: formatNumber(guild.memberCount), inline: true },
		// discord.js empties a server's channel list as the bot leaves it.
		kind === "joined"
			? { name: "Canais", value: formatNumber(guild.channels.cache.size), inline: true }
			: { name: "Entrou", value: discordMoment(guild.joinedAt), inline: true },
		{ name: "Cargos", value: formatNumber(guild.roles.cache.size), inline: true },
		{
			name: "Boosts",
			value: `Nível ${String(guild.premiumTier)} · ${formatNumber(guild.premiumSubscriptionCount ?? 0)}`,
			inline: true,
		},
		{ name: "Idioma", value: guild.preferredLocale, inline: true },
	];

	if (inviteUrl !== null) fields.push({ name: "Convite", value: inviteUrl, inline: false });

	const icon = guild.iconURL();
	const banner = guild.bannerURL({ size: 1024 });

	return embed({
		colour: kind === "joined" ? theme.colours.success : theme.colours.error,
		title: kind === "joined" ? "📥 Entrou em um novo servidor" : "📤 Saiu de um servidor",
		description:
			kind === "joined"
				? `**${escapeMarkdown(guild.name)}** adicionou ${bot} ao servidor.`
				: `${bot} não está mais em **${escapeMarkdown(guild.name)}**.`,
		fields,
		...(icon !== null ? { thumbnail: icon } : {}),
		...(banner !== null ? { image: banner } : {}),
		footer: `Agora em ${formatNumber(total)} ${total === 1 ? "servidor" : "servidores"}`,
	});
}

async function createInvite(guild: Guild): Promise<string | null> {
	const me = guild.members.me;
	const channel =
		me === null
			? undefined
			: guild.channels.cache.find(
					(candidate) =>
						candidate.isTextBased() && candidate.permissionsFor(me).has(PermissionFlagsBits.CreateInstantInvite),
				);
	if (channel === undefined) return null;

	try {
		const invite = await guild.invites.create(channel.id, { maxAge: 0, maxUses: 0 });
		return invite.url;
	} catch {
		return null;
	}
}

export async function announceGuildChange(client: TestifyClient, guild: Guild, kind: "joined" | "left"): Promise<void> {
	const channelId = client.env.CHANNEL_GUILD_LOG;

	client.logger.info(
		{ guildId: guild.id, guildName: guild.name, members: guild.memberCount, servers: client.guilds.cache.size },
		kind === "joined" ? "[GUILD] Adicionada a um servidor." : "[GUILD] Removida de um servidor.",
	);

	if (channelId === undefined) return;
	await postToLogChannel(client, channelId, { embeds: [await buildGuildEmbed(client, guild, kind)] });
}
