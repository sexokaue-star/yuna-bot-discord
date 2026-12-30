import { MessageFlags, PermissionFlagsBits } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { openConversationOf } from "@database/repositories/modmailRepository";
import { containerPayload, modalForm } from "@lib/discord";
import { escapeMarkdown } from "@lib/format";
import { closedNotice, closeModmail, MODMAIL_ID, requireModmailAccess, startConversation } from "@lib/modmail";
import { MODMAIL_LIMITS, plainText } from "@testify/shared";

const MESSAGE_FIELD = "message";

const firstMessage = plainText(1, MODMAIL_LIMITS.maxText);

/** Write and the server picker belong to the member, Close in the thread to staff; there is no single owner to check. */
export default defineButton({
	id: MODMAIL_ID,

	async run(interaction, context) {
		const { client } = context;
		const presser = interaction.user;

		if (context.action === "close") {
			const guild = interaction.guild;
			if (guild === null || !interaction.isButton()) return;
			if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages) !== true) {
				throw new UserFacingError(
					"Só a equipe com a permissão Gerenciar Mensagens pode fechar o correio da moderação.",
				);
			}

			const [conversationId = ""] = context.args;
			await interaction.deferUpdate();
			await closeModmail(client, guild.id, conversationId, { id: presser.id, name: presser.username }, "staff");
			return;
		}

		// Every other control was made for one member, whose id rides last.
		if (context.args.at(-1) !== presser.id) {
			throw new UserFacingError("Esse botão não é seu para apertar.");
		}

		if (context.action === "close-own" && interaction.isButton()) {
			const [conversationId = ""] = context.args;
			const open = await openConversationOf(presser.id);
			if (open?.id !== conversationId) throw new UserFacingError("Essa conversa já está fechada.");

			await interaction.deferUpdate();
			await closeModmail(client, open.guildId, open.id, { id: presser.id, name: presser.username }, "member");
			await interaction.editReply(closedNotice());
			return;
		}

		const guildId =
			context.action === "pick" && interaction.isStringSelectMenu() ? interaction.values[0] : context.args[0];
		if (guildId === undefined) return;

		if ((context.action === "write" || context.action === "pick") && !interaction.isModalSubmit()) {
			const guild = client.guilds.cache.get(guildId);
			if (guild === undefined) throw new UserFacingError("Não estou mais nesse servidor.");
			await requireModmailAccess(client, presser.id, guild.id);

			await interaction.showModal(
				modalForm({
					id: MODMAIL_ID,
					action: "start",
					args: [guildId, presser.id],
					title: `Escrever para a equipe de ${guild.name}`,
					fields: [
						{
							id: MESSAGE_FIELD,
							label: "Sua mensagem",
							paragraph: true,
							maxLength: MODMAIL_LIMITS.maxText,
						},
					],
				}),
			);
			return;
		}

		if (context.action === "start" && interaction.isModalSubmit()) {
			const guild = client.guilds.cache.get(guildId);
			if (guild === undefined) throw new UserFacingError("Não estou mais nesse servidor.");

			const parsed = firstMessage.safeParse(interaction.fields.getTextInputValue(MESSAGE_FIELD));
			if (!parsed.success) throw new UserFacingError("Escreva uma mensagem, sem HTML.");

			await interaction.deferReply({ flags: MessageFlags.Ephemeral });
			const { told } = await startConversation(client, guild, presser, parsed.data);
			await interaction.editReply(
				containerPayload({
					content: told
						? `📬 Enviado para a equipe de **${escapeMarkdown(guild.name)}**. As respostas chegarão por mensagem direta.`
						: `📬 Enviado para a equipe de **${escapeMarkdown(guild.name)}**, mas não consegui te mandar mensagem, então você não verá as respostas. Permita mensagens diretas dos membros deste servidor e depois me escreva.`,
				}),
			);
			return;
		}
	},
});
