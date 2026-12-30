import { ChannelType, GuildExplicitContentFilter, GuildNSFWLevel, GuildVerificationLevel } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { embed, peopleById, reply } from "@lib/discord";
import { discordTime, escapeMarkdown, formatNumber, titleCase, truncate } from "@lib/format";
import { listRoles, readMemberCounts } from "@lib/info";

const TEXT_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildForum];
const VOICE_TYPES = [ChannelType.GuildVoice, ChannelType.GuildStageVoice];
const THREAD_TYPES = [ChannelType.PublicThread, ChannelType.PrivateThread, ChannelType.AnnouncementThread];

const EXPLICIT_FILTER: Record<GuildExplicitContentFilter, string> = {
	[GuildExplicitContentFilter.Disabled]: "Desativado",
	[GuildExplicitContentFilter.MembersWithoutRoles]: "Membros sem cargos",
	[GuildExplicitContentFilter.AllMembers]: "Todos os membros",
};

const NSFW_LEVEL: Record<GuildNSFWLevel, string> = {
	[GuildNSFWLevel.Default]: "Padrão",
	[GuildNSFWLevel.Explicit]: "Explícito",
	[GuildNSFWLevel.Safe]: "Seguro",
	[GuildNSFWLevel.AgeRestricted]: "Restrito por idade",
};

const VERIFICATION: Record<GuildVerificationLevel, string> = {
	[GuildVerificationLevel.None]: "Nenhuma",
	[GuildVerificationLevel.Low]: "Baixa",
	[GuildVerificationLevel.Medium]: "Média",
	[GuildVerificationLevel.High]: "Alta",
	[GuildVerificationLevel.VeryHigh]: "Muito alta",
};

const FEATURE_NAMES: Record<string, string> = {
	ANIMATED_BANNER: "Banner animado",
	ANIMATED_ICON: "Ícone animado",
	APPLICATION_COMMAND_PERMISSIONS_V2: "Permissões de comandos de app v2",
	AUTO_MODERATION: "Moderação automática",
	BANNER: "Banner",
	COMMUNITY: "Comunidade",
	CREATOR_MONETIZABLE_PROVISIONAL: "Monetização de criador (provisória)",
	CREATOR_STORE_PAGE: "Página da loja do criador",
	DEVELOPER_SUPPORT_SERVER: "Servidor de suporte a desenvolvedores",
	DISCOVERABLE: "Descobrível",
	FEATURABLE: "Destacável",
	GUESTS_ENABLED: "Convidados ativados",
	GUILD_TAGS: "Etiquetas do servidor",
	INVITE_SPLASH: "Tela de convite",
	MEMBER_VERIFICATION_GATE_ENABLED: "Verificação de membros ativada",
	MORE_EMOJI: "Mais emojis",
	MORE_SOUNDBOARD: "Mais sons",
	MORE_STICKERS: "Mais adesivos",
	NEWS: "Notícias",
	PARTNERED: "Parceiro",
	PREVIEW_ENABLED: "Prévia ativada",
	RAID_ALERTS_DISABLED: "Alertas de raid desativados",
	ROLE_ICONS: "Ícones de cargo",
	ROLE_SUBSCRIPTIONS_AVAILABLE_FOR_PURCHASE: "Assinaturas de cargo à venda",
	ROLE_SUBSCRIPTIONS_ENABLED: "Assinaturas de cargo ativadas",
	SOUNDBOARD: "Quadro de sons",
	TICKETED_EVENTS_ENABLED: "Eventos com ingresso ativados",
	VANITY_URL: "URL personalizada",
	VERIFIED: "Verificado",
	VIP_REGIONS: "Regiões VIP",
	WELCOME_SCREEN_ENABLED: "Tela de boas-vindas ativada",
};

export default defineCommand({
	name: "serverinfo",
	description: "Displays information about this server.",
	category: "info",
	private: true,
	aliases: ["server", "guildinfo", "server-info", "info-servidor"],
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);

		await interaction.deferReply();
		const { total, people, bots } = await readMemberCounts(guild);

		const count = (types: ChannelType[]): number =>
			guild.channels.cache.filter((channel) => types.includes(channel.type)).size;

		const nameOf = await peopleById(interaction.client, [guild.ownerId]);
		const roles = listRoles(guild.roles.cache, guild.id);

		const builder = embed({
			category: "info",
			title: escapeMarkdown(guild.name),
			description: guild.description ?? undefined,
			fields: [
				{
					name: "Geral",
					value: [
						`📜 **Criado em** ${discordTime(guild.createdAt, "D")} (${discordTime(guild.createdAt, "R")})`,
						`💳 **ID** \`${guild.id}\``,
						`👑 **Dono** ${nameOf(guild.ownerId)}`,
						`🌍 **Idioma** ${localeName(guild.preferredLocale)}`,
						...(guild.vanityURLCode === null ? [] : [`💻 **URL personalizada** discord.gg/${guild.vanityURLCode}`]),
					].join("\n"),
				},
				{
					name: "Segurança",
					value: [
						`👀 **Filtro de conteúdo explícito** ${EXPLICIT_FILTER[guild.explicitContentFilter]}`,
						`🔞 **Nível NSFW** ${NSFW_LEVEL[guild.nsfwLevel]}`,
						`🔒 **Verificação** ${VERIFICATION[guild.verificationLevel]}`,
					].join("\n"),
					inline: true,
				},
				{
					name: `Membros (${formatNumber(total)})`,
					value: [`👥 **Pessoas** ${formatNumber(people)}`, `🤖 **Bots** ${formatNumber(bots)}`].join("\n"),
					inline: true,
				},
				{
					name: "Impulsos",
					value: [`📈 **Nível** ${guild.premiumTier}`, `💎 **Impulsos** ${guild.premiumSubscriptionCount ?? 0}`].join(
						"\n",
					),
					inline: true,
				},
				{
					name: `Canais (${guild.channels.cache.size})`,
					value: [
						`💬 **Texto** ${count(TEXT_TYPES)}`,
						`🔊 **Voz** ${count(VOICE_TYPES)}`,
						`🧵 **Tópicos** ${count(THREAD_TYPES)}`,
						`📑 **Categorias** ${count([ChannelType.GuildCategory])}`,
					].join("\n"),
					inline: true,
				},
				{
					name: `Emojis e adesivos (${guild.emojis.cache.size + guild.stickers.cache.size})`,
					value: [
						`📺 **Animados** ${guild.emojis.cache.filter((emoji) => emoji.animated).size}`,
						`🗿 **Estáticos** ${guild.emojis.cache.filter((emoji) => !emoji.animated).size}`,
						`🏷 **Adesivos** ${guild.stickers.cache.size}`,
					].join("\n"),
					inline: true,
				},
				{
					name: "Recursos",
					value: truncate(
						guild.features.map((feature) => `- ${FEATURE_NAMES[feature] ?? titleCase(feature)}`).join("\n") || "Nenhum",
						1_000,
					),
					inline: true,
				},
				{
					name: `Cargos (${roles.count})`,
					value: roles.text,
				},
			],
			...(guild.iconURL() !== null ? { thumbnail: guild.iconURL({ size: 1024 })! } : {}),
			...(guild.bannerURL() !== null ? { image: guild.bannerURL({ size: 1024 })! } : {}),
		});

		await reply(interaction, { embeds: [builder] });
	},
});

function localeName(locale: string): string {
	try {
		return new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(locale) ?? locale;
	} catch {
		return locale;
	}
}
