import { type EmbedBuilder, type GuildMember, type ModalBuilder, type User } from "discord.js";
import { strings } from "@config/strings";
import { UserFacingError } from "@core/errors";
import { modalForm } from "@lib/discord/components.util";
import { AUDIT_POST_ID, DEFAULT_REASON, MODERATION_FORM_ID } from "@lib/moderation/moderation.constants";
import { memberIn, moderationProblem } from "@lib/moderation/moderationActions.util";
import { timeoutAndSay } from "@lib/moderation/sanctions.util";
import { issueWarning, warnedEmbed } from "@lib/moderation/warnActions.util";

/** The right-click Warn and Time out: a form first, then exactly what `/warn create` and `/mute` do. */

const REASON_LENGTH = 500;

export function warnForm(target: User, ownerId: string): ModalBuilder {
	return modalForm({
		id: MODERATION_FORM_ID,
		action: "warn",
		args: [target.id, ownerId],
		title: `Avisar ${target.username}`,
		fields: [{ id: "reason", label: "Por que a pessoa está sendo avisada", paragraph: true, maxLength: REASON_LENGTH }],
	});
}

export function timeoutForm(target: User, ownerId: string): ModalBuilder {
	return modalForm({
		id: MODERATION_FORM_ID,
		action: "timeout",
		args: [target.id, ownerId],
		title: `Silenciar ${target.username}`,
		fields: [
			{ id: "duration", label: "Por quanto tempo", placeholder: "10m, 2h ou 3d", maxLength: 20 },
			{ id: "reason", label: "Por quê", paragraph: true, required: false, maxLength: REASON_LENGTH },
		],
	});
}

export function unbanForm(target: User): ModalBuilder {
	return modalForm({
		id: AUDIT_POST_ID,
		action: "unban",
		args: [target.id],
		title: `Desbanir ${target.username}`,
		fields: [{ id: "reason", label: "Por quê", paragraph: true, required: false, maxLength: REASON_LENGTH }],
	});
}

/** Refuses before the form opens what the submit would refuse anyway: a bot, or somebody the moderator cannot act on. */
export function assertMenuTarget(
	moderator: GuildMember,
	target: User,
	member: GuildMember | null,
	botId: string,
	needsMember: boolean,
): void {
	if (target.bot) throw new UserFacingError("Bots não podem ser avisados nem silenciados.");
	if (member === null) {
		if (needsMember) throw new UserFacingError(strings.moderation.memberNotFound);
		return;
	}

	const problem = moderationProblem(moderator, member, botId);
	if (problem !== null) throw new UserFacingError(problem);
}

export async function warnFromMenu(moderator: GuildMember, target: User, reason: string): Promise<EmbedBuilder> {
	if (reason === "") throw new UserFacingError("Um aviso precisa de um motivo, que é enviado para a pessoa.");
	const guild = moderator.guild;
	const member = await memberIn(guild, target.id);
	assertMenuTarget(moderator, target, member, guild.client.user.id, false);

	const issued = await issueWarning({
		guild,
		user: target,
		member,
		moderator: { id: moderator.id, tag: moderator.user.username },
		reason,
	});
	return warnedEmbed(target, reason, issued);
}

export async function timeoutFromMenu(
	moderator: GuildMember,
	target: User,
	duration: string,
	reason: string,
): Promise<EmbedBuilder> {
	const member = await memberIn(moderator.guild, target.id);
	assertMenuTarget(moderator, target, member, moderator.guild.client.user.id, true);
	if (member === null) throw new UserFacingError(strings.moderation.memberNotFound);

	return timeoutAndSay(member, moderator.user, duration, reason === "" ? DEFAULT_REASON : reason);
}
