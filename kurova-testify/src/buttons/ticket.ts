import { ChannelType, MessageFlags } from "discord.js";
import { strings } from "@config/strings";
import { customId, defineButton } from "@core/button";
import { checkOpenControl, refusalText } from "@core/checks";
import { UserFacingError } from "@core/errors";
import { readerLanguage } from "@core/language";
import { getTicketByChannel, getTicketSetup } from "@database/repositories/ticketRepository";
import { containerPayload, embed, modalForm, option, row, select, successEmbed, userSelect } from "@lib/discord";
import {
	applyTicketRating,
	claimTicketFor,
	closeTicket,
	ticketClosing,
	lockTicket,
	canJoinTicket,
	openTicket,
	requireTranscriptPostable,
	TICKET_COMMAND,
	TICKET_ID,
	toggleTicketMember,
} from "@lib/tickets";

export default defineButton({
	id: TICKET_ID,

	async run(interaction, context) {
		// Rating arrives in DM, where there is no guild; the ids ride in the custom ID.
		if (context.action === "rate") {
			const [guildId = "", ticketId = "", starsRaw = "", ownerId = ""] = context.args;
			if (interaction.user.id !== ownerId) throw new UserFacingError(strings.ticket.noPermissions);
			const stars = Number(starsRaw);
			const rated = await applyTicketRating(guildId, ticketId, ownerId, stars);
			if (interaction.isButton()) {
				await interaction.update(
					containerPayload({
						embeds: [
							successEmbed(
								rated
									? `Obrigado! Você avaliou o atendimento com ${String(stars)} de 5.`
									: "Esse ticket já foi avaliado. Obrigado!",
							),
						],
						components: [],
					}),
				);
			}
			return;
		}

		const guild = interaction.guild;
		if (!guild) throw new UserFacingError(strings.generic.guildOnly);

		const opening = ["open", "pick-type", "open-submit"].includes(context.action);
		const setup = await getTicketSetup(guild.id, { evenIfOff: !opening });
		if (!setup) throw new UserFacingError("O sistema de tickets não está configurado neste servidor.");

		if (opening) {
			const refused = await checkOpenControl(
				context.client,
				{ userId: interaction.user.id, guildId: guild.id, locale: interaction.locale },
				TICKET_COMMAND,
			);
			if (refused !== null) throw new UserFacingError(refusalText(refused));

			const types = setup.types ?? [];
			const typeOf = (id: string) => types.find((type) => type.id === id) ?? null;

			if (context.action === "open" && types.length > 0 && interaction.isButton()) {
				await interaction.reply(
					containerPayload({
						embeds: [embed({ category: "tickets", description: "Escolha o tipo de atendimento:" })],
						components: [
							row(
								select({
									id: customId(TICKET_ID, "pick-type"),
									placeholder: "Escolha o tipo de atendimento",
									options: types.map((type) =>
										option({
											label: type.name,
											value: type.id,
											...(type.description === "" ? {} : { description: type.description }),
											...(type.emoji === "" ? {} : { emoji: type.emoji }),
										}),
									),
								}),
							),
						],
						flags: MessageFlags.Ephemeral,
					}),
				);
				return;
			}

			if (context.action === "pick-type") {
				if (!interaction.isStringSelectMenu()) return;
				const type = typeOf(interaction.values[0] ?? "");
				if (type === null)
					throw new UserFacingError("Esse tipo de atendimento não existe mais. Abra o painel de novo.");
				const questions = type.questions.slice(0, 3);
				if (questions.length > 0) {
					await interaction.showModal(
						modalForm({
							id: TICKET_ID,
							action: "open-submit",
							args: [type.id],
							title: type.name.slice(0, 45),
							fields: questions.map((question, index) => ({
								id: `q${String(index)}`,
								label: question.label,
								required: question.required !== false,
								paragraph: question.paragraph === true,
								maxLength: 1000,
							})),
						}),
					);
					return;
				}
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				const channel = await openTicket(guild, setup, interaction.user, { type });
				await interaction.editReply(
					containerPayload({ embeds: [successEmbed(`${strings.ticket.created} ${channel.toString()}`)] }),
				);
				return;
			}

			if (context.action === "open-submit") {
				if (!interaction.isModalSubmit()) return;
				const type = typeOf(context.args[0] ?? "");
				if (type === null)
					throw new UserFacingError("Esse tipo de atendimento não existe mais. Abra o painel de novo.");
				const answers = type.questions.slice(0, 3).map((question, index) => ({
					question: question.label,
					answer: interaction.fields.getTextInputValue(`q${String(index)}`),
				}));
				await interaction.deferReply({ flags: MessageFlags.Ephemeral });
				const channel = await openTicket(guild, setup, interaction.user, { type, answers });
				await interaction.editReply(
					containerPayload({ embeds: [successEmbed(`${strings.ticket.created} ${channel.toString()}`)] }),
				);
				return;
			}

			if (!interaction.isButton()) return;
			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			const channel = await openTicket(guild, setup, interaction.user);
			await interaction.editReply(
				containerPayload({ embeds: [successEmbed(`${strings.ticket.created} ${channel.toString()}`)] }),
			);
			return;
		}

		const ticket = await getTicketByChannel(interaction.channelId ?? "");
		if (!ticket) throw new UserFacingError("Este não é um canal de ticket.");

		const channel = interaction.channel;
		if (channel?.type !== ChannelType.GuildText) throw new UserFacingError(strings.ticket.error);

		const member = await guild.members.fetch(interaction.user.id).catch(() => null);
		const typeStaffRoleId = (setup.types ?? []).find((type) => type.id === ticket.typeId)?.staffRoleId ?? null;
		const isHandler =
			member?.roles.cache.has(setup.handlerRoleId) === true ||
			(typeStaffRoleId !== null && member?.roles.cache.has(typeStaffRoleId) === true);

		if (!isHandler && ticket.ownerId !== interaction.user.id) {
			throw new UserFacingError(strings.ticket.noPermissions);
		}

		// Only the handler role may act on somebody else's ticket; the owner gets close and nothing more.
		const requireHandler = (): void => {
			if (!isHandler) throw new UserFacingError(strings.ticket.noPermissions);
		};

		switch (context.action) {
			case "lock":
			case "unlock": {
				requireHandler();
				const locking = context.action === "lock";
				await lockTicket(channel, ticket, locking);
				await interaction.reply(
					containerPayload({ embeds: [successEmbed(locking ? strings.ticket.locked : strings.ticket.unlocked)] }),
				);
				return;
			}

			case "claim":
				requireHandler();
				await claimTicketFor(ticket, interaction.user.id);
				await interaction.reply(
					containerPayload({
						embeds: [successEmbed(`${strings.ticket.claimed} ${interaction.user.toString()}.`)],
					}),
				);
				return;

			case "members": {
				requireHandler();
				await interaction.reply(
					containerPayload({
						embeds: [embed({ category: "tickets", description: strings.ticket.manageMenuTitle })],
						components: [
							row(
								userSelect({
									id: customId(TICKET_ID, "toggle-member"),
									placeholder: strings.ticket.manageMenuTitle,
								}),
							),
						],
						flags: MessageFlags.Ephemeral,
					}),
				);
				return;
			}

			case "toggle-member": {
				if (!interaction.isUserSelectMenu()) return;
				requireHandler();

				const userId = interaction.values[0];
				if (userId === undefined) return;
				if (!canJoinTicket(ticket, interaction.users.get(userId), interaction.members.has(userId))) {
					throw new UserFacingError(strings.ticket.cannotAdd);
				}

				const change = await toggleTicketMember(channel, ticket, userId);
				await interaction.update(
					containerPayload({
						embeds: [
							successEmbed(
								`<@${userId}> ${change === "removed" ? strings.ticket.memberRemoved : strings.ticket.memberAdded}`,
							),
						],
						components: [],
					}),
				);
				return;
			}

			case "close":
				if (ticketClosing(channel.id)) throw new UserFacingError(strings.ticket.alreadyClosing);
				await requireTranscriptPostable(context.client, setup, readerLanguage(interaction));
				await interaction.reply(
					containerPayload({
						embeds: [
							embed({
								category: "tickets",
								title: strings.ticket.closingTitle,
								description: strings.ticket.closingDescription,
							}),
						],
					}),
				);
				await closeTicket(context.client, setup, ticket, channel, interaction.user);
				return;

			default:
				return;
		}
	},
});
