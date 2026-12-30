import { ChannelType, type Guild } from "discord.js";
import { KV_EMOJIS } from "@config/emojis";
import { permissionNamesIn } from "@core/language";
import { customId } from "@core/button";
import { option, row, select } from "@lib/discord/components.util";
import { embed } from "@lib/discord/embeds.util";
import { escapeMarkdown, formatNumber, truncate } from "@lib/format/format.util";
import { dateLine } from "./userCards.util";

export type ServerInfoScreen =
	"info" | "roles" | "channels" | "roleMembers" | "emojis" | "stickers" | "boosters" | "permissions";

export interface ServerInfoContext {
	guild: Guild;
	ownerName: string;
	viewerId: string;
	viewerName: string;
	viewerAvatar: string;
}

const COLOUR = "#000000";

const OPTIONS: [ServerInfoScreen, string, string, string][] = [
	["roles", "Cargos", "Visualize os cargos do servidor.", KV_EMOJIS.cargo],
	["channels", "Canais e categorias", "Visualize os canais e categorias do servidor.", KV_EMOJIS.canal],
	["roleMembers", "Membros em cargos", "Visualize os 10 primeiros membros em cargos.", KV_EMOJIS.clan],
	["emojis", "Emojis", "Visualize os 1.000 primeiros emojis do servidor.", KV_EMOJIS.estrela],
	["stickers", "Stickers", "Visualize os 1.000 primeiros stickers do servidor.", KV_EMOJIS.camera],
	["boosters", "Impulsionadores", "Visualize os impulsionadores do servidor.", KV_EMOJIS.diamante],
	["permissions", "Permissões de @everyone", "Visualize as permissões de @everyone.", KV_EMOJIS.cadeado],
];

function menu(ctx: ServerInfoContext, current: ServerInfoScreen) {
	return row(
		select({
			id: customId("serverinfo", "pick", ctx.guild.id, ctx.viewerId),
			placeholder: "Mais informações.",
			options: OPTIONS.map(([value, label, description, emoji]) =>
				option({ label, value, description, emoji, selected: value === current }),
			),
		}),
	);
}

function shell(
	ctx: ServerInfoContext,
	screen: ServerInfoScreen,
	description: string,
	fields: { name: string; value: string; inline?: boolean }[] = [],
) {
	const { guild } = ctx;
	const icon = guild.iconURL({ size: 1024 }) ?? undefined;
	const banner = guild.bannerURL({ size: 1024 }) ?? undefined;
	return {
		content: "",
		embeds: [
			embed({
				colour: COLOUR,
				author: { name: guild.name, ...(icon === undefined ? {} : { iconURL: icon }) },
				description,
				fields,
				...(icon === undefined ? {} : { thumbnail: icon }),
				...(screen === "info" && banner !== undefined ? { image: banner } : {}),
				footer: `Comando executado por: ${ctx.viewerName}`,
				footerIcon: ctx.viewerAvatar,
			}),
		],
		components: [menu(ctx, screen)],
		allowedMentions: { parse: [] as never[] },
	};
}

const code = (value: string): string => `\`\`\`\n${value}\n\`\`\``;

export function serverInfoCard(ctx: ServerInfoContext) {
	const { guild } = ctx;
	return shell(ctx, "info", `${KV_EMOJIS.info} **ID:** \`${guild.id}\``, [
		{
			name: `${KV_EMOJIS.perfil} Posse`,
			value: code(`${ctx.ownerName}\n(${guild.ownerId})`),
			inline: true,
		},
		{ name: `${KV_EMOJIS.clan} Membros`, value: code(String(guild.memberCount)), inline: true },
		{
			name: `${KV_EMOJIS.diamante} Impulsos`,
			value: code(`${String(guild.premiumSubscriptionCount ?? 0)} (Nível ${String(guild.premiumTier)})`),
			inline: true,
		},
		{ name: `${KV_EMOJIS.calendario} Criado em`, value: dateLine(guild.createdAt) },
	]);
}

function list(values: string[], empty: string): string {
	return values.length === 0 ? empty : truncate(values.join("\n"), 3_800);
}

export function serverInfoScreenCard(ctx: ServerInfoContext, screen: ServerInfoScreen) {
	if (screen === "info") return serverInfoCard(ctx);
	const { guild } = ctx;
	let title = "";
	let body = "";

	if (screen === "roles") {
		title = "Cargos";
		const roles = [...guild.roles.cache.values()]
			.filter((role) => role.id !== guild.id)
			.sort((a, b) => b.position - a.position);
		body = list(
			roles.map((role) => `<@&${role.id}>`),
			"Nenhum cargo.",
		);
	} else if (screen === "channels") {
		title = "Canais e categorias";
		const channels = [...guild.channels.cache.values()]
			.filter((channel) => !channel.isThread())
			.sort((a, b) => a.rawPosition - b.rawPosition);
		body = list(
			channels.map((channel) =>
				channel.type === ChannelType.GuildCategory ? `**${escapeMarkdown(channel.name)}**` : `<#${channel.id}>`,
			),
			"Nenhum canal.",
		);
	} else if (screen === "roleMembers") {
		title = "Membros em cargos";
		const roles = [...guild.roles.cache.values()]
			.filter((role) => role.id !== guild.id)
			.sort((a, b) => b.members.size - a.members.size || b.position - a.position)
			.slice(0, 10);
		body = list(
			roles.map((role) => `<@&${role.id}> — ${formatNumber(role.members.size)}`),
			"Nenhum cargo.",
		);
	} else if (screen === "emojis") {
		title = "Emojis";
		body = list(
			[...guild.emojis.cache.values()].slice(0, 1_000).map((emoji) => `${emoji.toString()} \`:${emoji.name}:\``),
			"Nenhum emoji.",
		);
	} else if (screen === "stickers") {
		title = "Stickers";
		body = list(
			[...guild.stickers.cache.values()].slice(0, 1_000).map((sticker) => escapeMarkdown(sticker.name)),
			"Nenhum sticker.",
		);
	} else if (screen === "boosters") {
		title = "Impulsionadores";
		const boosters = [...guild.members.cache.values()]
			.filter((member) => member.premiumSince !== null)
			.sort((a, b) => (a.premiumSince?.getTime() ?? 0) - (b.premiumSince?.getTime() ?? 0));
		body = list(
			boosters.map((member) => `<@${member.id}> — ${dateLine(member.premiumSince as Date)}`),
			"Nenhum impulsionador.",
		);
	} else {
		title = "Permissões de @everyone";
		const names = permissionNamesIn("pt", guild.roles.everyone.permissions.toArray());
		body = names.length === 0 ? "Nenhuma permissão." : names.map((name) => `\`${name}\``).join(", ");
	}

	return shell(ctx, screen, `## ${title}\n\n${body}`);
}
