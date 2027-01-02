import { ChannelType, type Guild } from "discord.js";
import { dateLine } from "./userCards.util";
import { KV_EMOJIS } from "@config/emojis";
import { customId } from "@core/button";
import { permissionNamesIn } from "@core/language";
import { option, row, select } from "@lib/discord/components.util";
import {
	container,
	containerMessage,
	divider,
	gallery,
	sectionWithThumbnail,
	text,
} from "@lib/discord/containers.util";
import { type ContainerPart } from "@lib/discord/discord.types";
import { escapeMarkdown, formatNumber, truncate } from "@lib/format/format.util";

export type ServerInfoScreen =
	"info" | "roles" | "channels" | "roleMembers" | "emojis" | "stickers" | "boosters" | "permissions";

export interface ServerInfoContext {
	guild: Guild;
	ownerName: string;
	viewerId: string;
	viewerName: string;
	viewerAvatar: string;
}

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

function shell(ctx: ServerInfoContext, screen: ServerInfoScreen, body: string) {
	const { guild } = ctx;
	const icon = guild.iconURL({ size: 1024 }) ?? undefined;
	const banner = guild.bannerURL({ size: 1024 }) ?? undefined;
	const head = [
		`-# ${KV_EMOJIS.servidor} servidor  •  informações`,
		`## ${escapeMarkdown(guild.name)}`,
		`${KV_EMOJIS.info} **ID:** \`${guild.id}\``,
	].join("\n");
	const parts: ContainerPart[] = [
		icon === undefined ? text(head) : sectionWithThumbnail(head, icon, guild.name),
		divider(),
		text(body),
	];
	if (screen === "info" && banner !== undefined) parts.push(gallery(banner, guild.name));
	parts.push(divider(), text(`-# Comando executado por: ${escapeMarkdown(ctx.viewerName)}`), menu(ctx, screen));
	return { ...containerMessage(container({ parts })), allowedMentions: { parse: [] as never[] } };
}

export function serverInfoCard(ctx: ServerInfoContext) {
	const { guild } = ctx;
	const lines = [
		`${KV_EMOJIS.perfil} **Posse** — ${escapeMarkdown(ctx.ownerName)} (${guild.ownerId})  •  ${KV_EMOJIS.clan} **Membros** — ${formatNumber(guild.memberCount)}  •  ${KV_EMOJIS.diamante} **Impulsos** — ${formatNumber(guild.premiumSubscriptionCount ?? 0)} (Nível ${String(guild.premiumTier)})`,
		`${KV_EMOJIS.calendario} **Criado em** — ${dateLine(guild.createdAt)}`,
	].join("\n");
	return shell(ctx, "info", lines);
}

function list(values: string[], empty: string): string {
	return values.length === 0 ? empty : truncate(values.join("\n"), 3_200);
}

export function serverInfoScreenCard(ctx: ServerInfoContext, screen: ServerInfoScreen) {
	if (screen === "info") return serverInfoCard(ctx);
	const { guild } = ctx;
	let title: string;
	let body: string;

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
			boosters.map((member) => `<@${member.id}> — ${dateLine(member.premiumSince!)}`),
			"Nenhum impulsionador.",
		);
	} else {
		title = "Permissões de @everyone";
		const names = permissionNamesIn("pt", guild.roles.everyone.permissions.toArray());
		body = names.length === 0 ? "Nenhuma permissão." : names.map((name) => `\`${name}\``).join(", ");
	}

	return shell(ctx, screen, `## ${title}\n\n${body}`);
}
