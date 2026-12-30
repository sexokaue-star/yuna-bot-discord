import { MessageFlags } from "discord.js";
import { defineButton } from "@core/button";
import { UserFacingError } from "@core/errors";
import { modalForm, pickedChannelId, redrawPanel, requireManageServer } from "@lib/discord";
import { recordsSettings } from "@lib/settings";
import { applyGoodbye, farewellFor, GOODBYE_PANEL_ID, goodbyePanel, readGoodbye } from "@lib/welcome";
import { GOODBYE_STYLES, type GoodbyeStyle, sanitiseText, WELCOME_LIMITS } from "@testify/shared";

const isStyle = (value: string | undefined): value is GoodbyeStyle =>
	(GOODBYE_STYLES as readonly string[]).includes(value ?? "");

export default recordsSettings(
	["goodbye.update"],
	defineButton({
		id: GOODBYE_PANEL_ID,
		ownerOnly: true,

		async run(interaction, context) {
			const guild = interaction.guild;
			if (guild === null) return;

			requireManageServer(interaction, "alterar a mensagem de despedida");

			const ownerId = interaction.user.id;
			const current = await readGoodbye(guild);

			if (interaction.isButton() && context.action === "edit") {
				await interaction.showModal(
					modalForm({
						id: GOODBYE_PANEL_ID,
						action: "save-message",
						args: [ownerId],
						title: "Mensagem de despedida",
						fields: [
							{
								id: "message",
								label: "A mensagem",
								value: current.message,
								paragraph: true,
								maxLength: WELCOME_LIMITS.maxMessage,
							},
						],
					}),
				);
				return;
			}

			if (interaction.isButton() && context.action === "preview") {
				const member = await guild.members.fetch(interaction.user.id).catch(() => null);
				if (member === null) throw new UserFacingError("Não consegui ler o seu perfil de membro.");

				const farewell = farewellFor(member, current);
				await interaction.reply({
					...farewell,
					flags:
						farewell.flags === undefined
							? MessageFlags.Ephemeral
							: [MessageFlags.Ephemeral, MessageFlags.IsComponentsV2],
				});
				return;
			}

			let settings;
			let note: string;

			if (interaction.isModalSubmit() && context.action === "save-message") {
				const message = sanitiseText(interaction.fields.getTextInputValue("message"));
				if (message === "") throw new UserFacingError("Escreva algo para a despedida dizer.");
				settings = await applyGoodbye(guild, { message }, ownerId);
				note = "A mensagem de despedida foi salva.";
			} else if (interaction.isChannelSelectMenu() && context.action === "channel") {
				const channelId = await pickedChannelId(interaction, guild);
				if (channelId === null) return;
				settings = await applyGoodbye(guild, { channelId }, ownerId);
				note = `As despedidas serão postadas em <#${channelId}>.`;
			} else if (interaction.isButton() && context.action === "style") {
				const style = context.args[0];
				if (!isStyle(style)) return;
				settings = await applyGoodbye(guild, { style }, ownerId);
				note =
					style === "embed"
						? "A despedida é enviada como embed."
						: style === "container"
							? "A despedida é enviada como container."
							: "A despedida é enviada como mensagem simples.";
			} else if (interaction.isButton() && context.action === "toggle") {
				settings = await applyGoodbye(guild, { enabled: !current.enabled }, ownerId);
				note = settings.enabled
					? "As mensagens de despedida estão ativadas."
					: "As mensagens de despedida estão desativadas.";
			} else {
				return;
			}

			await redrawPanel(interaction, goodbyePanel(settings, ownerId, note));
		},
	}),
);
