import {
	type Guild,
	type GuildMember,
	type Message,
	type MessageCreateOptions,
	type ModalBuilder,
	PermissionFlagsBits,
} from "discord.js";
import { HOUR_MS } from "@config/constants";
import { UserFacingError } from "@core/errors";
import { canPostInChannel } from "@lib/discord/channels.util";
import { linkButton, modalForm, row } from "@lib/discord/components.util";
import { containerPayload } from "@lib/discord/containers.util";
import { embed } from "@lib/discord/embeds.util";
import { shownIn } from "@lib/discord/forwards.util";
import { personText } from "@lib/discord/people.util";
import { channelUrl, discordTime, profileLink, truncate } from "@lib/format/format.util";
import { REPORT_FORM_ID, REPORT_LIMITS } from "@lib/modmail/modmail.constants";
import { readModmailSettings } from "@lib/modmail/modmailActions.util";

/** Right-click Report message: a member tells the server's staff about a message, in its mod mail channel. */

/** When each person last reported, by server, and which messages; nothing here outlives a restart. */
const sent = new Map<string, { at: number; messageId: string }[]>();

const keyOf = (guildId: string, userId: string): string => `${guildId}:${userId}`;

function recent(guildId: string, userId: string, now: number): { at: number; messageId: string }[] {
	return (sent.get(keyOf(guildId, userId)) ?? []).filter((report) => now - report.at < HOUR_MS);
}

export function reportLimitProblem(
	guildId: string,
	userId: string,
	messageId: string,
	now = Date.now(),
): string | null {
	const reports = recent(guildId, userId, now);
	if (reports.some((report) => report.messageId === messageId)) return "Você já denunciou essa mensagem.";
	if (reports.length >= REPORT_LIMITS.perHour) {
		return `Você enviou ${String(REPORT_LIMITS.perHour)} denúncias na última hora. Tente mais tarde ou fale com um moderador.`;
	}
	return null;
}

function noteReport(guildId: string, userId: string, messageId: string, now: number): void {
	if (sent.size > REPORT_LIMITS.remembered) sent.clear();
	sent.set(keyOf(guildId, userId), [...recent(guildId, userId, now), { at: now, messageId }]);
}

function forgetReport(guildId: string, userId: string, messageId: string): void {
	const kept = (sent.get(keyOf(guildId, userId)) ?? []).filter((report) => report.messageId !== messageId);
	sent.set(keyOf(guildId, userId), kept);
}

export function clearReports(): void {
	sent.clear();
}

export function reportForm(message: Pick<Message, "channelId" | "id">, ownerId: string): ModalBuilder {
	return modalForm({
		id: REPORT_FORM_ID,
		action: "send",
		args: [message.channelId, message.id, ownerId],
		title: "Denunciar uma mensagem",
		fields: [
			{
				id: "reason",
				label: "O que há de errado",
				paragraph: true,
				maxLength: REPORT_LIMITS.reasonLength,
			},
		],
	});
}

/** Where the report would go, or why it cannot be made; asked before the form opens and again when it is sent. */
export async function reportDestination(
	guild: Guild,
	reporterId: string,
	message: Message<true>,
): Promise<{ channelId: string; pingRoleId: string | null }> {
	if (message.system) throw new UserFacingError("Mensagens do próprio Discord não podem ser denunciadas aqui.");
	if (message.author.id === reporterId) throw new UserFacingError("Você não pode denunciar sua própria mensagem.");

	const settings = await readModmailSettings(guild);
	if (!settings.enabled || settings.channelId === null || !settings.canUse) {
		throw new UserFacingError(
			"Este servidor não configurou o mod mail, então uma denúncia não tem para onde ir. Avise um moderador.",
		);
	}

	const problem = reportLimitProblem(guild.id, reporterId, message.id);
	if (problem !== null) throw new UserFacingError(problem);
	return { channelId: settings.channelId, pingRoleId: settings.pingRoleId };
}

export function reportPost(report: {
	reporter: { id: string; username: string };
	message: Message<true>;
	reason: string;
	pingRoleId: string | null;
}): MessageCreateOptions {
	const { reporter, message } = report;
	const link = channelUrl(message.guildId, message.channelId, message.id);
	const { content, attachments } = shownIn(message);
	const files = attachments.size;
	const quote = content === "" ? "*Sem texto*" : truncate(content, REPORT_LIMITS.quoteLength);

	return {
		...(report.pingRoleId === null ? {} : { content: `<@&${report.pingRoleId}>` }),
		embeds: [
			embed({
				category: "moderation",
				title: "🚩 Mensagem denunciada",
				description: quote,
				fields: [
					{
						name: "Escrita por",
						value: personText(message.author),
						inline: true,
					},
					{ name: "Denunciada por", value: profileLink(reporter.id, reporter.username), inline: true },
					{ name: "Canal", value: `<#${message.channelId}>`, inline: true },
					{ name: "Enviada", value: discordTime(message.createdTimestamp, "f"), inline: true },
					...(files > 0 ? [{ name: "Anexos", value: String(files), inline: true }] : []),
					{ name: "O que há de errado", value: report.reason },
				],
				footer: `Autor ${message.author.id} · Mensagem ${message.id}`,
			}),
		],
		components: [row(linkButton("Ir para a mensagem", link))],
		// The quote is somebody's own words, so only the role a manager chose is pinged.
		allowedMentions: { parse: [], roles: report.pingRoleId === null ? [] : [report.pingRoleId] },
	};
}

/** Sends a report from the form, reading the message again so what staff see is what is there now. */
export async function sendReport(
	reporter: GuildMember,
	channelId: string,
	messageId: string,
	reason: string,
): Promise<void> {
	const guild = reporter.guild;
	const channel = await guild.channels.fetch(channelId).catch(() => null);
	if (channel?.isTextBased() !== true || !channel.permissionsFor(reporter).has(PermissionFlagsBits.ViewChannel)) {
		throw new UserFacingError("Esse canal sumiu, então não há mais nada para denunciar.");
	}
	const message = await channel.messages.fetch(messageId).catch(() => null);
	if (message === null) throw new UserFacingError("Essa mensagem foi apagada, então não há mais nada para denunciar.");
	if (reason === "") throw new UserFacingError("Diga o que há de errado, para os moderadores saberem o que procurar.");

	const { channelId: destinationId, pingRoleId } = await reportDestination(guild, reporter.id, message);
	const destination = guild.channels.cache.get(destinationId);
	if (destination?.isSendable() !== true || !canPostInChannel(guild, destination)) {
		throw new UserFacingError("Não consigo postar no canal de mod mail deste servidor. Avise um moderador.");
	}

	// Counted before it is sent, so two forms open at once cannot both be posted.
	const problem = reportLimitProblem(guild.id, reporter.id, message.id);
	if (problem !== null) throw new UserFacingError(problem);
	noteReport(guild.id, reporter.id, message.id, Date.now());

	try {
		await destination.send(containerPayload(reportPost({ reporter: reporter.user, message, reason, pingRoleId })));
	} catch (error) {
		forgetReport(guild.id, reporter.id, message.id);
		throw error;
	}
}
