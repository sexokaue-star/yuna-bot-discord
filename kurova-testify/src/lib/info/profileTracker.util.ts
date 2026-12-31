import { ButtonStyle, type EmbedBuilder, type GuildMember, type User } from "discord.js";
import { customId } from "@core/button";
import { type ProfileHistoryRecord } from "@database/models/profileHistory.schema";
import { trackProfile } from "@database/repositories/profileHistoryRepository";
import { button, row } from "@lib/discord/components.util";
import { type RenderedScreen } from "@lib/discord/discord.types";
import { embed } from "@lib/discord/embeds.util";
import { discordTime, escapeMarkdown } from "@lib/format/format.util";
import { userScreensRow } from "./userCards.util";

const DAY_MS = 24 * 60 * 60 * 1000;

export function hasNitroSign(user: User): boolean {
	// A server tag needs Nitro too; without it a tag-only profile never starts the observed tenure.
	return user.avatar?.startsWith("a_") === true || user.banner != null || Boolean(user.primaryGuild?.tag);
}

export async function snapshotProfile(user: User, member: GuildMember | null): Promise<void> {
	if (user.bot) return;
	const guildId = member?.guild.id ?? null;
	await Promise.all([
		trackProfile({ userId: user.id, kind: "username", value: user.username }),
		trackProfile({ userId: user.id, kind: "displayName", value: user.displayName }),
		trackProfile({ userId: user.id, kind: "avatar", value: user.avatar ?? "sem-foto" }),
		trackProfile({ userId: user.id, kind: "banner", value: user.banner ?? "sem-banner" }),
		...(hasNitroSign(user) ? [trackProfile({ userId: user.id, kind: "nitroSeen" as const, value: "sim" })] : []),
		...(member === null
			? []
			: [
					trackProfile({ userId: user.id, guildId, kind: "serverSeen" as const, value: member.guild.name }),
					trackProfile({
						userId: user.id,
						guildId,
						kind: "nickname" as const,
						value: member.nickname ?? "sem-apelido",
					}),
					trackProfile({
						userId: user.id,
						guildId,
						kind: "guildAvatar" as const,
						value: member.avatar ?? "sem-foto-servidor",
					}),
					...(member.premiumSince === null
						? []
						: [
								trackProfile({
									userId: user.id,
									guildId,
									kind: "boostStart" as const,
									value: member.premiumSince.toISOString(),
									at: member.premiumSince,
								}),
							]),
				]),
	]);
}

export async function recordProfileView(target: User, viewerId: string, guildId: string | null): Promise<void> {
	if (target.bot || target.id === viewerId) return;
	await trackProfile({ userId: target.id, guildId, kind: "view", value: viewerId, viewerId, always: true });
}

function values(rows: ProfileHistoryRecord[], kind: ProfileHistoryRecord["kind"]): ProfileHistoryRecord[] {
	return rows.filter((row) => row.kind === kind);
}

function list(rows: ProfileHistoryRecord[], format: (row: ProfileHistoryRecord) => string, max = 8): string {
	if (rows.length === 0) return "Nada registrado ainda.";
	return rows.slice(0, max).map(format).join("\n");
}

export function boostDays(rows: ProfileHistoryRecord[], member: GuildMember | null, now = new Date()): number {
	let total = 0;
	const starts = values(rows, "boostStart");
	const ends = values(rows, "boostEnd");
	for (const start of starts) {
		const end = ends.find((row) => row.guildId === start.guildId && row.at > start.at);
		const until = end?.at ?? (member?.premiumSince === null || member === null ? start.at : now);
		total += Math.max(0, Math.floor((until.getTime() - start.at.getTime()) / DAY_MS));
	}
	if (total === 0 && member?.premiumSince != null) {
		total = Math.max(0, Math.floor((now.getTime() - member.premiumSince.getTime()) / DAY_MS));
	}
	return total;
}

export function profileHistoryEmbed(
	user: User,
	member: GuildMember | null,
	rows: ProfileHistoryRecord[],
	viewerId: string,
	optedOut: boolean,
): EmbedBuilder {
	const own = viewerId === user.id;
	const views = values(rows, "view");
	const nitro = values(rows, "nitroSeen").at(-1);
	const lastMessage = values(rows, "lastMessage")[0];
	const lastVoice = values(rows, "lastVoice")[0];
	const fields = [
		{
			name: "Nomes",
			value: list(
				[...values(rows, "username"), ...values(rows, "displayName"), ...values(rows, "nickname")].sort(
					(a, b) => b.at.getTime() - a.at.getTime(),
				),
				(row) => `\`${escapeMarkdown(row.value)}\` · ${discordTime(row.at, "R")}`,
			),
		},
		{
			name: "Fotos e banners",
			value: list(
				[...values(rows, "avatar"), ...values(rows, "banner"), ...values(rows, "guildAvatar")].sort(
					(a, b) => b.at.getTime() - a.at.getTime(),
				),
				(row) =>
					`${row.kind === "banner" ? "Banner" : "Foto"} \`${escapeMarkdown(row.value.slice(0, 24))}\` · ${discordTime(row.at, "R")}`,
			),
		},
		{
			name: "Boost e Nitro",
			value: [
				member?.premiumSince == null
					? "Sem boost neste servidor agora."
					: `Boostando desde ${discordTime(member.premiumSince, "D")} (${String(boostDays(rows, member))} dias observados).`,
				nitro === undefined
					? "Nitro: sem registro observado. O Discord não informa para bot quando o Nitro começou."
					: `Nitro: visto com avatar animado ou banner desde ${discordTime(nitro.at, "D")} (data observada pela Kurova, não o início real).`,
			].join("\n"),
		},
		{
			name: "Servidores onde a Kurova viu",
			value: list(values(rows, "serverSeen"), (row) => escapeMarkdown(row.value)),
		},
		{
			name: "Visualizações do /userinfo",
			value:
				views.length === 0
					? "Nenhuma ainda."
					: own
						? `${String(views.length)} no total.\n${list(views, (row) => `<@${row.viewerId ?? row.value}> · ${discordTime(row.at, "R")}`, 5)}`
						: `${String(views.length)} no total. Quem viu só aparece para a própria pessoa.`,
		},
	];
	if (own) {
		fields.push({
			name: "Última atividade observada",
			value: [
				lastMessage === undefined
					? "Mensagem: nada registrado."
					: `Mensagem em <#${lastMessage.value}> · ${discordTime(lastMessage.at, "R")} (conteúdo nunca é guardado)`,
				lastVoice === undefined
					? "Call: nada registrado."
					: `Call em <#${lastVoice.value}> · ${discordTime(lastVoice.at, "R")}`,
			].join("\n"),
		});
	}
	return embed({
		category: "info",
		author: { name: `Histórico de @${user.username}` },
		title: escapeMarkdown(user.displayName),
		description: optedOut
			? "O registro está desligado para esta pessoa. Nada novo é guardado."
			: "Só o que a Kurova observou daqui para frente, por até 1 ano. Nada de antes dela ver, sem conteúdo de mensagem.",
		fields,
		thumbnail: user.displayAvatarURL({ size: 512 }),
		footer: "Use o menu abaixo para voltar às informações, avatar ou banner",
	});
}

export function profileHistoryCard(
	user: User,
	member: GuildMember | null,
	rows: ProfileHistoryRecord[],
	viewerId: string,
	optedOut: boolean,
): RenderedScreen {
	const components: RenderedScreen["components"] = [userScreensRow(user.id, "history", viewerId)];
	if (viewerId === user.id) {
		components.push(
			row(
				button({
					id: customId("userinfo", optedOut ? "tracker-on" : "tracker-off", user.id, viewerId),
					label: optedOut ? "Voltar a registrar" : "Parar de registrar",
					style: ButtonStyle.Secondary,
				}),
				button({
					id: customId("userinfo", "tracker-erase", user.id, viewerId),
					label: "Apagar histórico",
					style: ButtonStyle.Danger,
				}),
			),
		);
	}
	return { embeds: [profileHistoryEmbed(user, member, rows, viewerId, optedOut)], components };
}
