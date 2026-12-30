import { MessageFlags } from "discord.js";
import { LIMITS } from "@config/constants";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { findDirectMessage } from "@database/repositories/profileRepository";
import { DM_LOG_ID, dmLogMessage, dmLogRow, loggedUser, replyToDirectMessage } from "@lib/bot";
import { containerPayload, modalForm } from "@lib/discord";
import { escapeMarkdown, truncate } from "@lib/format";
import { userInfoEmbed } from "@lib/info";

export default defineButton({
	id: DM_LOG_ID,

	async run(interaction, context) {
		const { client } = context;
		// Reply speaks as the bot, so only the people who own it may use any of these.
		if (!client.isOwner(interaction.user.id)) throw new UserFacingError("Só os donos do bot podem usar isto.");

		const [authorId] = context.args;
		if (authorId === undefined) throw new UserFacingError("Esse botão não é mais válido.");
		const author = await client.users.fetch(authorId).catch(() => null);
		if (author === null) throw new UserFacingError("Não consegui encontrar esse usuário.");

		switch (context.action) {
			case "info":
				if (!interaction.isButton()) return;
				await interaction.update(
					containerPayload({ embeds: [userInfoEmbed(author, null)], components: dmLogRow(authorId, "user") }),
				);
				return;

			case "back": {
				if (!interaction.isButton()) return;
				const dm = await findDirectMessage(interaction.message.id);
				if (dm === null) throw new UserFacingError("Não tenho mais essa mensagem registrada.");
				await interaction.update(
					containerPayload(
						dmLogMessage(loggedUser(author), {
							content: dm.content,
							sentAt: dm.createdAt,
							attachmentUrls: dm.attachmentUrls,
						}),
					),
				);
				return;
			}

			case "reply":
				if (!interaction.isButton()) return;
				await interaction.showModal(
					modalForm({
						id: DM_LOG_ID,
						action: "send",
						args: [authorId],
						title: `Responder para ${author.globalName ?? author.username}`,
						fields: [{ id: "text", label: "Sua resposta, enviada como o bot", paragraph: true, maxLength: 2_000 }],
					}),
				);
				return;

			case "send": {
				if (!interaction.isModalSubmit()) return;
				const text = interaction.fields.getTextInputValue("text").trim();
				if (text === "") throw new UserFacingError("Não havia nada para enviar.");

				if (!(await replyToDirectMessage(client, author.id, text))) {
					throw new UserFacingError(
						`**@${escapeMarkdown(author.username)}** não aceita mensagens diretas do bot, então nada foi enviado.`,
					);
				}

				client.logger.info(
					{ userId: author.id, by: interaction.user.id },
					"[DM_LOG] Resposta enviada a uma mensagem direta",
				);
				await interaction.reply(
					containerPayload({
						content: truncate(
							`Enviado para **@${escapeMarkdown(author.username)}**:\n>>> ${text}`,
							LIMITS.messageContent,
						),
						flags: MessageFlags.Ephemeral,
						allowedMentions: { parse: [] },
					}),
				);
				return;
			}

			default:
				return;
		}
	},
});
