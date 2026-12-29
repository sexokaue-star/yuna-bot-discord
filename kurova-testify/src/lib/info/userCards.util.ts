import { type Collection, type EmbedBuilder, type GuildMember, type Role, type User } from "discord.js";
import { customId } from "@core/button";
import { KV_EMOJIS } from "@config/emojis";
import { option, row, select } from "@lib/discord/components.util";
import { type RenderedScreen } from "@lib/discord/discord.types";
import { embed } from "@lib/discord/embeds.util";
import { discordMoment, discordTime, escapeMarkdown, inlineCode } from "@lib/format/format.util";
import { timedOutUntil } from "@lib/moderation/moderationActions.util";

/** Discord caps a field at 1,024 characters, which twenty role mentions stay well inside. */
const ROLES_SHOWN = 20;

/** Every role but @everyone, which shares the server's id: the highest first, and how many did not fit. */
export function listRoles(held: Collection<string, Role>, guildId: string): { count: number; text: string } {
	const roles = [...held.filter((role) => role.id !== guildId).values()].sort((a, b) => b.position - a.position);
	const shown = roles.slice(0, ROLES_SHOWN).join(" ");
	const left = roles.length - ROLES_SHOWN;

	return {
		count: roles.length,
		text: roles.length === 0 ? "Nenhum" : left > 0 ? `${shown} e mais ${String(left)}` : shown,
	};
}

const SCREENS = {
	info: { label: "Informações", description: "Perfil, datas e cargos", emoji: KV_EMOJIS.perfil },
	avatar: { label: "Avatar", description: "Foto de perfil em tamanho grande", emoji: KV_EMOJIS.camera },
	banner: { label: "Banner", description: "Banner do perfil", emoji: KV_EMOJIS.camera },
	history: { label: "Histórico", description: "Nomes, fotos, boost e visualizações", emoji: KV_EMOJIS.log },
} as const;

export type UserScreen = keyof typeof SCREENS;

/** Zany-style navigation: one select menu under the card instead of a row of buttons. */
export function userScreensRow(
	userId: string,
	current: UserScreen,
	viewerId: string,
): RenderedScreen["components"][number] {
	return row(
		select({
			id: customId("userinfo", "pick", userId, viewerId),
			placeholder: "Escolha o que quer ver",
			options: Object.entries(SCREENS).map(([screen, meta]) =>
				option({
					label: meta.label,
					value: screen,
					description: meta.description,
					emoji: meta.emoji,
					selected: screen === current,
				}),
			),
		}),
	);
}

export function avatarEmbed(user: User): EmbedBuilder {
	const url = user.displayAvatarURL({ size: 1024 });
	return embed({
		category: "info",
		author: { name: `Avatar de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		url,
		image: url,
	});
}

export async function bannerEmbed(user: User): Promise<EmbedBuilder> {
	const fetched = await user.fetch(true);
	const url = fetched.bannerURL({ size: 1024 });

	if (url === null || url === undefined) {
		return embed({
			category: "info",
			author: { name: `Banner de @${user.username}` },
			title: escapeMarkdown(user.displayName),
			description: "Esse usuário não tem banner.",
		});
	}

	return embed({
		category: "info",
		author: { name: `Banner de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		url,
		image: url,
	});
}

const when = (at: Date): string => `${discordTime(at, "D")} (${discordTime(at, "R")})`;

/** Lines rather than fields, which a phone stacks one under another. */
export function userInfoEmbed(user: User, member: GuildMember | null): EmbedBuilder {
	const facts: [label: string, value: string | null][] = [
		["Conta criada em", when(user.createdAt)],
		...(member === null ? [] : memberFacts(member)),
	];
	const roles = member === null ? null : listRoles(member.roles.cache, member.guild.id);

	return embed({
		category: "info",
		author: { name: `Perfil de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		description: [
			`**Tag**\n\`@${user.username}\``,
			`**ID**\n\`${user.id}\`${user.bot ? " · Bot" : ""}`,
			...facts.flatMap(([label, value]) => (value === null ? [] : [`**${label}**\n${value}`])),
		].join("\n\n"),
		...(roles === null
			? {}
			: { fields: [{ name: `${KV_EMOJIS.cargo} Cargos (${String(roles.count)})`, value: roles.text }] }),
		thumbnail: user.displayAvatarURL({ size: 512 }),
		footer: "Use o menu abaixo para ver avatar, banner e histórico",
	});
}

function memberFacts(member: GuildMember): [label: string, value: string | null][] {
	const until = timedOutUntil(member);
	return [
		["Entrou no servidor em", member.joinedAt === null ? "Desconhecido" : when(member.joinedAt)],
		["Apelido", member.nickname === null ? null : inlineCode(member.nickname)],
		["Impulsionando desde", member.premiumSince === null ? null : when(member.premiumSince)],
		["Silenciado até", until === null ? null : discordMoment(new Date(until))],
	];
}

export function userInfoCard(user: User, member: GuildMember | null, viewerId: string): RenderedScreen {
	return {
		embeds: [userInfoEmbed(user, member)],
		components: [userScreensRow(user.id, "info", viewerId)],
	};
}
