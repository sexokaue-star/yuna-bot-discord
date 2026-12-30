import { ChannelType, GuildExplicitContentFilter, GuildNSFWLevel, GuildVerificationLevel } from "discord.js";
import { defineCommand, inGuild } from "@core/command";
import { KV_EMOJIS } from "@config/emojis";
import { embed, peopleById, replyAsBuilt } from "@lib/discord";
import { escapeMarkdown, formatNumber, titleCase, truncate } from "@lib/format";
import { dateLine, listRoles, readMemberCounts, userInfoLoading } from "@lib/info";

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
	aliases: ["server", "guildinfo", "server-info", "info-servidor"],
	guildOnly: true,

	async run(interaction) {
		const guild = inGuild(interaction);

		await replyAsBuilt(interaction, userInfoLoading());
		const { total, people, bots } = await readMemberCounts(guild);

		const count = (types: ChannelType[]): number =>
			guild.channels.cache.filter((channel) => types.includes(channel.type)).size;

		const nameOf = await peopleById(interaction.client, [guild.ownerId]);
		const roles = listRoles(guild.roles.cache, guild.id);
		const icon = guild.iconURL({ size: 1024 }) ?? undefined;
		const banner = guild.bannerURL({ size: 1024 }) ?? undefined;

		const builder = embed({
			colour: "#000000",
			author: { name: guild.name, ...(icon === undefined ? {} : { iconURL: icon }) },
			description: `-# ${escapeMarkdown(guild.name)}\n${KV_EMOJIS.coroa} **Dono:** <@${guild.ownerId}>`,
			fields: [
				{ name: `${KV_EMOJIS.servidor} Nome`, value: `\`${escapeMarkdown(guild.name)}\``, inline: true },
				{ name: `${KV_EMOJIS.info} ID`, value: `\`${guild.id}\``, inline: true },
				{ name: `${KV_EMOJIS.coroa} Dono`, value: nameOf(guild.ownerId), inline: true },
				{ name: `${KV_EMOJIS.calendario} Criado em`, value: dateLine(guild.createdAt) },
				...(guild.description === null || guild.description.trim() === ""
					? []
					: [{ name: `${KV_EMOJIS.livro} Descrição`, value: escapeMarkdown(guild.description) }]),
				{
					name: `${KV_EMOJIS.clan} Membros (${formatNumber(total)})`,
					value: `**Pessoas:** ${formatNumber(people)}\n**Bots:** ${formatNumber(bots)}`,
					inline: true,
				},
				{
					name: `${KV_EMOJIS.canal} Canais (${formatNumber(guild.channels.cache.size)})`,
					value: [
						`**Texto:** ${formatNumber(count(TEXT_TYPES))}`,
						`**Voz:** ${formatNumber(count(VOICE_TYPES))}`,
						`**Tópicos:** ${formatNumber(count(THREAD_TYPES))}`,
						`**Categorias:** ${formatNumber(count([ChannelType.GuildCategory]))}`,
					].join("\n"),
					inline: true,
				},
				{ name: `${KV_EMOJIS.cargo} Cargos`, value: formatNumber(roles.count), inline: true },
				{
					name: `${KV_EMOJIS.estrela} Emojis e adesivos (${formatNumber(guild.emojis.cache.size + guild.stickers.cache.size)})`,
					value: [
						`**Animados:** ${formatNumber(guild.emojis.cache.filter((emoji) => emoji.animated).size)}`,
						`**Estáticos:** ${formatNumber(guild.emojis.cache.filter((emoji) => !emoji.animated).size)}`,
						`**Adesivos:** ${formatNumber(guild.stickers.cache.size)}`,
					].join("\n"),
					inline: true,
				},
				{
					name: `${KV_EMOJIS.diamante} Impulsos`,
					value: `**Nível:** ${String(guild.premiumTier)}\n**Impulsos:** ${formatNumber(guild.premiumSubscriptionCount ?? 0)}`,
					inline: true,
				},
				{
					name: `${KV_EMOJIS.escudo} Segurança`,
					value: [
						`**Verificação:** ${VERIFICATION[guild.verificationLevel]}`,
						`**Filtro de conteúdo explícito:** ${EXPLICIT_FILTER[guild.explicitContentFilter]}`,
						`**Nível NSFW:** ${NSFW_LEVEL[guild.nsfwLevel]}`,
					].join("\n"),
					inline: true,
				},
				{ name: `${KV_EMOJIS.traducao} Idioma`, value: localeName(guild.preferredLocale), inline: true },
				...(guild.vanityURLCode === null
					? []
					: [
							{
								name: `${KV_EMOJIS.info} URL personalizada`,
								value: `discord.gg/${guild.vanityURLCode}`,
								inline: true,
							},
						]),
				{
					name: `${KV_EMOJIS.config} Recursos`,
					value: truncate(
						guild.features.map((feature) => `- ${FEATURE_NAMES[feature] ?? titleCase(feature)}`).join("\n") || "Nenhum",
						1_000,
					),
				},
				{ name: `${KV_EMOJIS.cargo} Cargos (${formatNumber(roles.count)})`, value: roles.text },
			],
			...(icon === undefined ? {} : { thumbnail: icon }),
			...(banner === undefined ? {} : { image: banner }),
			footer: `Comando executado por: ${interaction.user.username}`,
		});

		await replyAsBuilt(interaction, { embeds: [builder], components: [], allowedMentions: { parse: [] } });
	},
});

function localeName(locale: string): string {
	try {
		return new Intl.DisplayNames(["pt-BR"], { type: "language" }).of(locale) ?? locale;
	} catch {
		return locale;
	}
}
